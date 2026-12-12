// Run state and rules for The Brass Atlas: smooth cell-to-cell movement,
// the clock and step counter, charting (explored cells), the brass key,
// star charts, chalk marks, golden-thread hints and the clockwork wardens
// whose touch sends the surveyor back to the entrance with time added.

import { generateMaze, placeWing, findPath, distanceMap, makeRng, DIRS } from './maze-generator.js';
import { WINGS, RULES } from './levels.js';

export function createRun(seed) {
  return {
    seed,
    wingIndex: 0,
    phase: 'title', // title | playing | wing-clear | won
    totalTime: 0,
    totalSteps: 0,
    score: 0,
    chartsFound: 0,
    wingResults: [],
    muted: false,
    message: '',
    messageUntil: 0,
    wing: null,
  };
}

export function startWing(run, wingIndex) {
  const def = WINGS[wingIndex];
  const maze = generateMaze(def.cols, def.rows, run.seed + wingIndex * 7919, def.braid);
  const placed = placeWing(maze, def.wardens, makeRng(run.seed * 31 + wingIndex * 104729));
  const wing = {
    def,
    maze,
    start: placed.start,
    exit: placed.exit,
    keyCell: placed.key,
    chartCells: placed.charts,
    parSteps: placed.solutionSteps,
    parTime: Math.max(16, Math.round(placed.solutionSteps / 4.4)),
    player: { cell: placed.start, x: placed.start.x, y: placed.start.y, facing: 'east', moving: null },
    wardens: placed.wardens.map((cell) => ({
      cell, x: cell.x, y: cell.y, home: cell, path: [], repath: 0, chasing: false, stepPhase: 0,
    })),
    explored: new Set(),
    trail: [placed.start],
    chalk: new Set(),
    hasKey: false,
    chartsTaken: new Set(),
    time: 0,
    steps: 0,
    stamina: RULES.staminaMax,
    hintsLeft: RULES.hintsPerWing,
    hintPath: null,
    hintUntil: 0,
    graceUntil: 0,
    caughtFlash: 0,
    clickPath: [],
    rng: makeRng(run.seed * 17 + wingIndex * 31337),
  };
  run.wing = wing;
  run.wingIndex = wingIndex;
  chartAround(wing, wing.player.cell);
  return wing;
}

export function chartAround(wing, centre) {
  const r = RULES.sightRadius;
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      if (Math.abs(dx) + Math.abs(dy) > r + 1) continue;
      const cell = wing.maze.at(centre.x + dx, centre.y + dy);
      if (cell) wing.explored.add(cell);
    }
  }
}

function say(run, text, now, seconds = 2.6) {
  run.message = text;
  run.messageUntil = now + seconds;
}

// Advance the whole run by dt seconds. `intent` is the held direction name
// or null; `sprinting` whether Shift is held. Returns event names for sound.
export function tick(run, dt, intent, sprinting, now) {
  const events = [];
  if (run.phase !== 'playing' || !run.wing) return events;
  const wing = run.wing;
  wing.time += dt;
  run.totalTime += dt;
  if (wing.caughtFlash > 0) wing.caughtFlash = Math.max(0, wing.caughtFlash - dt * 1.6);

  movePlayer(run, dt, intent, sprinting, now, events);
  for (const warden of wing.wardens) moveWarden(run, warden, dt, now, events);
  checkCatch(run, now, events);
  return events;
}

function movePlayer(run, dt, intent, sprinting, now, events) {
  const wing = run.wing;
  const p = wing.player;
  const canSprint = sprinting && wing.stamina > 1;
  const speed = canSprint ? RULES.sprintSpeed : RULES.playerSpeed;
  if (canSprint && p.moving) wing.stamina = Math.max(0, wing.stamina - RULES.staminaDrain * dt);
  else wing.stamina = Math.min(RULES.staminaMax, wing.stamina + RULES.staminaRegen * dt);

  let budget = speed * dt;
  while (budget > 0) {
    if (!p.moving) {
      const next = nextStepCell(wing, intent);
      if (!next) break;
      p.moving = next;
      p.facing = directionName(p.cell, next);
    }
    const dx = p.moving.x - p.x;
    const dy = p.moving.y - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= budget) {
      p.x = p.moving.x; p.y = p.moving.y;
      p.cell = p.moving; p.moving = null;
      budget -= dist;
      onEnterCell(run, p.cell, now, events);
      if (run.phase !== 'playing') return;
    } else {
      p.x += (dx / dist) * budget;
      p.y += (dy / dist) * budget;
      budget = 0;
    }
  }
}

function nextStepCell(wing, intent) {
  const p = wing.player;
  if (intent) {
    wing.clickPath = [];
    const d = DIRS.find((dir) => dir.name === intent);
    if (d && !p.cell.walls[d.wall]) return wing.maze.at(p.cell.x + d.dx, p.cell.y + d.dy);
    return null;
  }
  if (wing.clickPath.length > 0) {
    const next = wing.clickPath[0];
    if (Math.abs(next.x - p.cell.x) + Math.abs(next.y - p.cell.y) === 1) {
      wing.clickPath.shift();
      return next;
    }
    wing.clickPath = [];
  }
  return null;
}

function directionName(from, to) {
  if (to.x > from.x) return 'east';
  if (to.x < from.x) return 'west';
  return to.y > from.y ? 'south' : 'north';
}

function onEnterCell(run, cell, now, events) {
  const wing = run.wing;
  wing.steps += 1;
  run.totalSteps += 1;
  wing.trail.push(cell);
  if (wing.trail.length > 400) wing.trail.shift();
  chartAround(wing, cell);
  events.push('step');

  if (!wing.hasKey && cell === wing.keyCell) {
    wing.hasKey = true;
    say(run, 'Brass key in hand — the exit gate will open now.', now, 3.2);
    events.push('key');
  }
  if (wing.chartCells.includes(cell) && !wing.chartsTaken.has(cell)) {
    wing.chartsTaken.add(cell);
    run.chartsFound += 1;
    run.score += RULES.chartScore;
    say(run, `Star chart recovered (+${RULES.chartScore}). ${wing.chartsTaken.size} of 3 in this wing.`, now);
    events.push('chart');
  }
  if (cell === wing.exit) {
    if (wing.hasKey) clearWing(run, now, events);
    else {
      say(run, 'The exit gate is locked. Find the brass key first.', now, 3);
      events.push('locked');
    }
  }
}

function clearWing(run, now, events) {
  const wing = run.wing;
  const timeBonus = Math.max(0, Math.round((wing.parTime - wing.time) * 10));
  const stepBonus = Math.max(0, (wing.parSteps + 12 - wing.steps) * 4);
  const gained = RULES.wingScore + timeBonus + stepBonus;
  run.score += gained;
  const stars = wing.time <= wing.parTime && wing.steps <= wing.parSteps + 8 ? 3
    : wing.time <= wing.parTime * 1.6 ? 2 : 1;
  run.wingResults.push({
    name: wing.def.name, time: wing.time, steps: wing.steps,
    parTime: wing.parTime, parSteps: wing.parSteps, stars, gained,
    charts: wing.chartsTaken.size,
  });
  events.push('wing-clear');
  if (run.wingIndex >= WINGS.length - 1) {
    run.phase = 'won';
    events.push('won');
  } else {
    run.phase = 'wing-clear';
    say(run, `${wing.def.short} charted.`, now, 4);
  }
}

function moveWarden(run, warden, dt, now, events) {
  const wing = run.wing;
  warden.repath -= dt;
  if (warden.repath <= 0) {
    warden.repath = 0.45;
    const dist = distanceMap(wing.maze, warden.cell).get(wing.player.cell);
    warden.chasing = dist !== undefined && dist <= 7 && now > wing.graceUntil;
    if (warden.chasing) {
      const path = findPath(wing.maze, warden.cell, wing.player.cell);
      warden.path = path ? path.slice(1) : [];
    } else if (warden.path.length === 0) {
      const cells = wing.maze.cells;
      const target = cells[Math.floor(wing.rng() * cells.length)];
      const path = findPath(wing.maze, warden.cell, target);
      warden.path = path ? path.slice(1, 14) : [];
    }
  }
  let budget = wing.def.wardenSpeed * dt * (warden.chasing ? 1.05 : 0.72);
  while (budget > 0 && warden.path.length > 0) {
    const next = warden.path[0];
    const dx = next.x - warden.x;
    const dy = next.y - warden.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= budget) {
      warden.x = next.x; warden.y = next.y; warden.cell = next;
      warden.path.shift();
      budget -= dist;
    } else {
      warden.x += (dx / dist) * budget;
      warden.y += (dy / dist) * budget;
      budget = 0;
    }
    warden.stepPhase += dt * 9;
  }
}

function checkCatch(run, now, events) {
  const wing = run.wing;
  if (now < wing.graceUntil) return;
  for (const warden of wing.wardens) {
    const dist = Math.hypot(warden.x - wing.player.x, warden.y - wing.player.y);
    if (dist >= 0.38) continue;
    wing.time += RULES.catchPenaltySeconds;
    run.totalTime += RULES.catchPenaltySeconds;
    wing.caughtFlash = 1;
    wing.graceUntil = now + 2.5;
    wing.player.cell = wing.start;
    wing.player.x = wing.start.x;
    wing.player.y = wing.start.y;
    wing.player.moving = null;
    wing.clickPath = [];
    warden.cell = warden.home;
    warden.x = warden.home.x;
    warden.y = warden.home.y;
    warden.path = [];
    say(run, `Caught by the warden! Back to the entrance, +${RULES.catchPenaltySeconds}s on the clock.`, now, 3.4);
    events.push('caught');
    return;
  }
}

// Mouse/touch: walk the shortest open route to the clicked cell.
export function walkTo(run, cell) {
  const wing = run.wing;
  if (!wing || run.phase !== 'playing' || !cell) return false;
  const path = findPath(wing.maze, wing.player.cell, cell);
  if (!path || path.length < 2) return false;
  wing.clickPath = path.slice(1);
  return true;
}

export function toggleChalk(run, cell) {
  const wing = run.wing;
  if (!wing || !cell) return;
  if (wing.chalk.has(cell)) wing.chalk.delete(cell);
  else if (wing.chalk.size < RULES.chalkMarks) wing.chalk.add(cell);
}

// Golden thread: briefly draw the true route to the key, or to the exit
// once the key is held. Costs time, so it is a tool, not a crutch.
export function useHint(run, now) {
  const wing = run.wing;
  if (!wing || run.phase !== 'playing' || wing.hintsLeft <= 0) return false;
  const target = wing.hasKey ? wing.exit : wing.keyCell;
  const path = findPath(wing.maze, wing.player.cell, target);
  if (!path) return false;
  wing.hintsLeft -= 1;
  wing.time += RULES.hintCostSeconds;
  run.totalTime += RULES.hintCostSeconds;
  wing.hintPath = path;
  wing.hintUntil = now + 3.5;
  say(run, `Golden thread: follow it to the ${wing.hasKey ? 'exit gate' : 'brass key'} (+${RULES.hintCostSeconds}s).`, now);
  return true;
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export function exploredPercent(wing) {
  return Math.round((wing.explored.size / wing.maze.cells.length) * 100);
}
