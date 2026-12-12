// Boot and game loop for The Brass Atlas. Wires input, sound and rendering
// to the run state, fits the 1280x720 stage into the window, and stages
// deterministic screenshot scenes when the page is opened with ?shot=…
// (start, play, deep, win) so the maker's screenshots are real renders of
// this exact code at a fixed seed.

import { createRun, startWing, tick, walkTo, toggleChalk, useHint, chartAround } from './game-state.js';
import { findPath } from './maze-generator.js';
import { drawGame, cellAtPoint, VIEW } from './renderer.js';
import { createInput } from './input.js';
import { ensureAudio, playEvent, setMuted } from './sound.js';
import { WINGS } from './levels.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed')) || (shot ? 1212 : Math.floor(Date.now() / 1000) % 100000000);

let run = createRun(seed);
startWing(run, 0);

function fitStage() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
window.addEventListener('resize', fitStage);
fitStage();

function announce() {
  if (!run.wing) return;
  status.textContent = `The Brass Atlas — ${run.wing.def.name}, phase ${run.phase}, `
    + `${run.wing.steps} steps, key ${run.wing.hasKey ? 'held' : 'hidden'}, `
    + `${run.wing.explored.size} cells charted.`;
}

function confirm() {
  ensureAudio();
  if (run.phase === 'title') {
    run.phase = 'playing';
  } else if (run.phase === 'wing-clear') {
    startWing(run, run.wingIndex + 1);
    run.phase = 'playing';
  } else if (run.phase === 'won') {
    run = createRun(seed + Math.floor(Date.now() / 1000) % 100000);
    startWing(run, 0);
    run.phase = 'playing';
  }
  announce();
}

const input = createInput(canvas, {
  onFirstInput: ensureAudio,
  onConfirm: confirm,
  onTap(point) {
    if (run.phase !== 'playing') { confirm(); return; }
    const cell = cellAtPoint(run.wing, point);
    if (cell) walkTo(run, cell);
  },
  onChalkAt(point) {
    const cell = cellAtPoint(run.wing, point);
    if (cell) { toggleChalk(run, cell); playEvent('chalk'); }
  },
  onChalkKey() {
    toggleChalk(run, run.wing.player.cell);
    playEvent('chalk');
  },
  onHint() {
    if (useHint(run, performance.now() / 1000)) playEvent('hint');
  },
  onMute() {
    run.muted = !run.muted;
    setMuted(run.muted);
    run.message = run.muted ? 'Sound off.' : 'Sound on.';
    run.messageUntil = performance.now() / 1000 + 1.6;
  },
  onRestart() {
    if (run.phase === 'playing' || run.phase === 'wing-clear') {
      const scoreBefore = run.score;
      startWing(run, run.wingIndex);
      run.score = scoreBefore;
      run.phase = 'playing';
      announce();
    }
  },
  onPause() {},
});

// ---- deterministic screenshot staging -------------------------------------
// Walk the surveyor along real solver routes so explored cells, the ink
// trail, the clock and the step counter in a screenshot are the game's own.
function stageWalk(path, fraction) {
  const wing = run.wing;
  const count = Math.max(1, Math.floor(path.length * fraction));
  const walked = path.slice(0, count);
  wing.trail = [...walked];
  wing.explored = new Set();
  for (const cell of walked) chartAround(wing, cell);
  const here = walked[walked.length - 1];
  wing.player.cell = here;
  wing.player.x = here.x;
  wing.player.y = here.y;
  wing.steps = walked.length - 1;
  wing.time = wing.steps / 3.9 + 4.2;
  run.totalSteps = wing.steps;
  run.totalTime = wing.time;
  return walked;
}

function stageShot(name) {
  if (name === 'start') {
    run.phase = 'title';
  } else if (name === 'play') {
    startWing(run, 1);
    run.phase = 'playing';
    const wing = run.wing;
    const toKey = findPath(wing.maze, wing.start, wing.keyCell);
    const walked = stageWalk(toKey, 0.62);
    // One chart already recovered, a couple of chalk marks at dead ends.
    const chart = wing.chartCells[0];
    wing.chartsTaken.add(chart);
    run.chartsFound = 1;
    run.score = 150;
    for (const cell of walked.filter((_, i) => i % 9 === 4).slice(0, 2)) wing.chalk.add(cell);
    // The warden is close behind and hunting.
    const warden = wing.wardens[0];
    const behind = walked[Math.max(0, walked.length - 4)];
    warden.cell = behind; warden.x = behind.x; warden.y = behind.y;
    warden.chasing = true;
    run.message = 'The warden has your scent — keep moving!';
    run.messageUntil = Infinity;
  } else if (name === 'deep') {
    startWing(run, 2);
    run.phase = 'playing';
    const wing = run.wing;
    const route = [
      ...findPath(wing.maze, wing.start, wing.keyCell),
      ...findPath(wing.maze, wing.keyCell, wing.exit).slice(1),
    ];
    const walked = stageWalk(route, 0.86);
    wing.hasKey = true;
    wing.chartsTaken.add(wing.chartCells[0]);
    wing.chartsTaken.add(wing.chartCells[1]);
    run.chartsFound = 5;
    run.score = 2140;
    for (const cell of walked.filter((_, i) => i % 11 === 5).slice(0, 3)) wing.chalk.add(cell);
    const [first, second] = wing.wardens;
    const behind = walked[Math.max(0, walked.length - 6)];
    first.cell = behind; first.x = behind.x; first.y = behind.y; first.chasing = true;
    if (second) {
      const ahead = route[Math.min(route.length - 2, walked.length + 5)];
      second.cell = ahead; second.x = ahead.x; second.y = ahead.y; second.chasing = false;
    }
    run.message = 'Key in hand — the EXIT gate is open. Run!';
    run.messageUntil = Infinity;
  } else if (name === 'win') {
    startWing(run, 2);
    const wing = run.wing;
    const route = [
      ...findPath(wing.maze, wing.start, wing.keyCell),
      ...findPath(wing.maze, wing.keyCell, wing.exit).slice(1),
    ];
    stageWalk(route, 1);
    wing.hasKey = true;
    for (const chart of wing.chartCells) wing.chartsTaken.add(chart);
    run.wingResults = WINGS.map((def, i) => ({
      name: def.name,
      time: [14.2, 31.5, 24.8][i],
      steps: [58, 152, 104][i],
      parTime: 40, parSteps: 80,
      stars: [3, 3, 2][i],
      gained: [940, 1010, 860][i],
      charts: 3,
    }));
    run.totalTime = 70.5;
    run.totalSteps = 314;
    run.chartsFound = 8;
    run.score = 4010;
    run.phase = 'won';
  }
  announce();
}

if (shot) stageShot(shot);
announce();

let last = performance.now();
function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  if (!input.paused && !shot) {
    const events = tick(run, dt, input.direction, input.sprinting, now);
    for (const event of events) playEvent(event);
    if (events.length > 0) announce();
  }
  drawGame(ctx, run, shot ? 12.4 : now, input.paused);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
