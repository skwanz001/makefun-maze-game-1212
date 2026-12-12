// Canvas rendering for The Brass Atlas: a verdigris-and-brass glasshouse
// seen from above. Charted corridors glow parchment-bright, uncharted ones
// sit in blue-green gloom, the exit gate burns gold so it is always worth
// finding, and the right-hand panel carries the filling ATLAS map, the
// clock, the step counter and the surveyor's tools.

import { drawAtlas, roundRect } from './minimap.js';
import { formatTime, exploredPercent } from './game-state.js';
import { RULES } from './levels.js';

export const VIEW = { width: 1280, height: 720 };
const BOARD = { x: 22, y: 74, w: 928, h: 624 };
const PANEL = { x: 966, y: 74, w: 292, h: 624 };

const INK = '#0c1d21';
const PARCHMENT = '#efe3c2';
const GOLD = '#e3b34e';
const RUST = '#d96b43';

export function layoutFor(wing) {
  const cell = Math.floor(Math.min(BOARD.w / wing.maze.cols, BOARD.h / wing.maze.rows));
  const w = cell * wing.maze.cols;
  const h = cell * wing.maze.rows;
  return { cell, x: BOARD.x + (BOARD.w - w) / 2, y: BOARD.y + (BOARD.h - h) / 2, w, h };
}

export function cellAtPoint(wing, point) {
  const layout = layoutFor(wing);
  const cx = Math.floor((point.x - layout.x) / layout.cell);
  const cy = Math.floor((point.y - layout.y) / layout.cell);
  return wing.maze.at(cx, cy);
}

function hash2(x, y) {
  let h = (x * 73856093) ^ (y * 19349663) ^ 0x9e3779b9;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

export function drawGame(ctx, run, now, paused) {
  drawBackdrop(ctx, now);
  drawTopBar(ctx, run);
  if (run.wing) {
    drawBoard(ctx, run, now);
    drawPanel(ctx, run, now);
  }
  if (run.wing && run.wing.caughtFlash > 0) {
    ctx.fillStyle = `rgba(190,40,25,${run.wing.caughtFlash * 0.28})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  if (run.message && now < run.messageUntil && run.phase === 'playing') drawToast(ctx, run.message);
  if (run.phase === 'title') drawTitle(ctx, run, now);
  if (run.phase === 'wing-clear') drawWingClear(ctx, run, now);
  if (run.phase === 'won') drawWon(ctx, run, now);
  if (paused && run.phase === 'playing') drawPaused(ctx);
}

function drawBackdrop(ctx, now) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#10282e');
  grad.addColorStop(0.55, INK);
  grad.addColorStop(1, '#081417');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Glasshouse arches and drifting spores behind everything.
  ctx.strokeStyle = 'rgba(120,190,175,0.10)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 7; i++) {
    const x = 60 + i * 190;
    ctx.beginPath();
    ctx.moveTo(x, VIEW.height);
    ctx.lineTo(x, 240);
    ctx.quadraticCurveTo(x + 70, 60, x + 140, 240);
    ctx.lineTo(x + 140, VIEW.height);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(227,179,78,0.5)';
  for (let i = 0; i < 46; i++) {
    const x = hash2(i, 7) * VIEW.width;
    const y = (hash2(i, 13) * VIEW.height + now * (4 + hash2(i, 3) * 7)) % VIEW.height;
    ctx.globalAlpha = 0.16 + hash2(i, 5) * 0.3;
    ctx.beginPath();
    ctx.arc(x, y, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawTopBar(ctx, run) {
  ctx.fillStyle = 'rgba(8,20,23,0.72)';
  ctx.fillRect(0, 0, VIEW.width, 62);
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, 62, VIEW.width, 2);
  ctx.textAlign = 'left';
  ctx.fillStyle = PARCHMENT;
  ctx.font = '700 25px Georgia, serif';
  ctx.fillText('THE BRASS ATLAS', 24, 40);
  ctx.font = 'italic 15px Georgia, serif';
  ctx.fillStyle = '#b9c9bd';
  const wingName = run.wing ? run.wing.def.name : 'The Orrery Glasshouse';
  ctx.fillText(wingName, 300, 40);

  if (!run.wing) return;
  const wing = run.wing;
  const stats = [
    ['TIME', formatTime(wing.time), wing.time > wing.parTime ? RUST : PARCHMENT],
    ['STEPS', String(wing.steps), PARCHMENT],
    ['PAR', `${formatTime(wing.parTime)} · ${wing.parSteps}`, '#b9c9bd'],
    ['SCORE', String(run.score), GOLD],
  ];
  let x = 700;
  for (const [label, value, colour] of stats) {
    ctx.font = '700 11px Verdana, sans-serif';
    ctx.fillStyle = '#8fa89b';
    ctx.fillText(label, x, 22);
    ctx.font = '700 23px Verdana, sans-serif';
    ctx.fillStyle = colour;
    ctx.fillText(value, x, 49);
    x += label === 'PAR' ? 168 : 118;
  }
}

function drawBoard(ctx, run, now) {
  const wing = run.wing;
  const layout = layoutFor(wing);
  const { cell } = layout;
  // Brass-framed board.
  ctx.fillStyle = '#5d4517';
  roundRect(ctx, layout.x - 10, layout.y - 10, layout.w + 20, layout.h + 20, 12);
  ctx.fill();
  ctx.fillStyle = '#8a6a2f';
  roundRect(ctx, layout.x - 6, layout.y - 6, layout.w + 12, layout.h + 12, 9);
  ctx.fill();

  // Stone floor: chequered parchment, bright where charted, gloom where not.
  for (const c of wing.maze.cells) {
    const px = layout.x + c.x * cell;
    const py = layout.y + c.y * cell;
    const charted = wing.explored.has(c);
    ctx.fillStyle = (c.x + c.y) % 2 === 0 ? '#e7d8b4' : '#dcc79c';
    ctx.fillRect(px, py, cell, cell);
    // Fern speckle, fixed per cell so the floor never shimmers.
    ctx.fillStyle = 'rgba(70,110,70,0.35)';
    for (let i = 0; i < 3; i++) {
      const sx = px + 4 + hash2(c.x * 3 + i, c.y) * (cell - 8);
      const sy = py + 4 + hash2(c.x, c.y * 3 + i) * (cell - 8);
      ctx.beginPath();
      ctx.ellipse(sx, sy, 2.6, 1.3, hash2(i, c.x + c.y) * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    if (!charted) {
      ctx.fillStyle = 'rgba(13,38,44,0.62)';
      ctx.fillRect(px, py, cell, cell);
    }
  }

  drawTrailAndHint(ctx, wing, layout, now);
  drawWalls(ctx, wing, layout);
  drawPickups(ctx, wing, layout, now);
  drawExitGate(ctx, wing, layout, now);
  for (const warden of wing.wardens) drawWarden(ctx, warden, layout, now);
  drawSurveyor(ctx, wing, layout, now);
}

function centre(layout, x, y) {
  return { x: layout.x + (x + 0.5) * layout.cell, y: layout.y + (y + 0.5) * layout.cell };
}

function drawTrailAndHint(ctx, wing, layout, now) {
  // Ink trail: the route actually walked, fading with age.
  const trail = wing.trail.slice(-90);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 1; i < trail.length; i++) {
    const a = centre(layout, trail[i - 1].x, trail[i - 1].y);
    const b = centre(layout, trail[i].x, trail[i].y);
    ctx.strokeStyle = `rgba(166,72,40,${0.10 + 0.5 * (i / trail.length)})`;
    ctx.lineWidth = Math.max(2, layout.cell * 0.1);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  // Golden thread hint.
  if (wing.hintPath && now < wing.hintUntil) {
    ctx.strokeStyle = 'rgba(255,205,80,0.95)';
    ctx.lineWidth = Math.max(2.5, layout.cell * 0.09);
    ctx.setLineDash([2, layout.cell * 0.28]);
    ctx.lineDashOffset = -now * 46;
    ctx.beginPath();
    wing.hintPath.forEach((c, i) => {
      const p = centre(layout, c.x, c.y);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Chalk marks.
  ctx.strokeStyle = 'rgba(255,252,240,0.9)';
  ctx.lineWidth = Math.max(2, layout.cell * 0.07);
  for (const c of wing.chalk) {
    const p = centre(layout, c.x, c.y);
    const r = layout.cell * 0.2;
    ctx.beginPath();
    ctx.moveTo(p.x - r, p.y - r); ctx.lineTo(p.x + r, p.y + r);
    ctx.moveTo(p.x + r, p.y - r); ctx.lineTo(p.x - r, p.y + r);
    ctx.stroke();
  }
}

function drawPickups(ctx, wing, layout, now) {
  const cell = layout.cell;
  // Star charts: rolled scrolls with a gold star.
  for (const c of wing.chartCells) {
    if (wing.chartsTaken.has(c)) continue;
    const p = centre(layout, c.x, c.y);
    const bob = Math.sin(now * 2.4 + c.x) * cell * 0.04;
    ctx.save();
    ctx.translate(p.x, p.y + bob);
    ctx.rotate(-0.5);
    ctx.fillStyle = 'rgba(255,214,110,0.35)';
    ctx.beginPath();
    ctx.arc(0, 0, cell * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f4e7c3';
    roundRect(ctx, -cell * 0.26, -cell * 0.13, cell * 0.52, cell * 0.26, cell * 0.1);
    ctx.fill();
    ctx.strokeStyle = '#a37c2c';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#c98f1d';
    drawStar(ctx, 0, 0, cell * 0.11);
    ctx.restore();
  }
  // The brass key.
  if (!wing.hasKey) {
    const p = centre(layout, wing.keyCell.x, wing.keyCell.y);
    const bob = Math.sin(now * 3) * cell * 0.05;
    ctx.save();
    ctx.translate(p.x, p.y + bob);
    ctx.rotate(0.7);
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, cell * 0.55);
    glow.addColorStop(0, 'rgba(255,215,110,0.75)');
    glow.addColorStop(1, 'rgba(255,215,110,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, cell * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e8b73c';
    ctx.lineWidth = Math.max(3, cell * 0.1);
    ctx.beginPath();
    ctx.arc(-cell * 0.14, 0, cell * 0.15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(cell * 0.3, 0);
    ctx.moveTo(cell * 0.2, 0);
    ctx.lineTo(cell * 0.2, cell * 0.14);
    ctx.moveTo(cell * 0.3, 0);
    ctx.lineTo(cell * 0.3, cell * 0.18);
    ctx.stroke();
    ctx.restore();
    label(ctx, 'KEY', p.x, Math.max(p.y - cell * 0.42, layout.y + 14), '#ffe9a8');
  }
}

function drawStar(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function label(ctx, text, x, y, colour) {
  ctx.font = '700 11px Verdana, sans-serif';
  ctx.textAlign = 'center';
  const w = ctx.measureText(text).width + 12;
  ctx.fillStyle = 'rgba(8,20,23,0.78)';
  roundRect(ctx, x - w / 2, y - 11, w, 17, 8);
  ctx.fill();
  ctx.fillStyle = colour;
  ctx.fillText(text, x, y + 2);
}

function drawWalls(ctx, wing, layout) {
  const { cell } = layout;
  const thick = Math.max(5, cell * 0.17);
  // Hedge walls: deep verdigris body, lit top edge, brass rivets at joints.
  const segments = [];
  for (const c of wing.maze.cells) {
    const px = layout.x + c.x * cell;
    const py = layout.y + c.y * cell;
    if (c.walls.n) segments.push([px, py, px + cell, py]);
    if (c.walls.w) segments.push([px, py, px, py + cell]);
    if (c.y === wing.maze.rows - 1 && c.walls.s) segments.push([px, py + cell, px + cell, py + cell]);
    if (c.x === wing.maze.cols - 1 && c.walls.e) segments.push([px + cell, py, px + cell, py + cell]);
  }
  ctx.lineCap = 'round';
  for (const pass of [
    { style: 'rgba(6,26,22,0.55)', width: thick + 4, dy: 3 },
    { style: '#1e5a45', width: thick, dy: 0 },
    { style: '#2f7d5c', width: thick * 0.55, dy: -thick * 0.16 },
  ]) {
    ctx.strokeStyle = pass.style;
    ctx.lineWidth = pass.width;
    ctx.beginPath();
    for (const [x1, y1, x2, y2] of segments) {
      ctx.moveTo(x1, y1 + pass.dy);
      ctx.lineTo(x2, y2 + pass.dy);
    }
    ctx.stroke();
  }
  // Leaf speckle along the hedges.
  ctx.fillStyle = 'rgba(126,196,140,0.55)';
  for (const [x1, y1, x2, y2] of segments) {
    const n = 3;
    for (let i = 0; i < n; i++) {
      const t = (i + hash2(x1, y1 + i)) / n;
      ctx.beginPath();
      ctx.arc(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t - thick * 0.14, Math.max(1.3, cell * 0.035), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawExitGate(ctx, wing, layout, now) {
  const cell = layout.cell;
  const p = centre(layout, wing.exit.x, wing.exit.y);
  const pulse = 0.5 + Math.sin(now * 3.2) * 0.5;
  const glow = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, cell * (0.9 + pulse * 0.25));
  glow.addColorStop(0, wing.hasKey ? 'rgba(140,255,190,0.8)' : 'rgba(255,205,90,0.65)');
  glow.addColorStop(1, 'rgba(255,205,90,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, cell * 1.15, 0, Math.PI * 2);
  ctx.fill();
  // Arched gate.
  const w = cell * 0.62;
  const h = cell * 0.78;
  ctx.fillStyle = wing.hasKey ? '#1d7a4f' : '#31565e';
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = Math.max(2.5, cell * 0.07);
  ctx.beginPath();
  ctx.moveTo(p.x - w / 2, p.y + h / 2);
  ctx.lineTo(p.x - w / 2, p.y - h * 0.08);
  ctx.quadraticCurveTo(p.x, p.y - h * 0.72, p.x + w / 2, p.y - h * 0.08);
  ctx.lineTo(p.x + w / 2, p.y + h / 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(239,227,194,0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - h * 0.42);
  ctx.lineTo(p.x, p.y + h / 2);
  ctx.stroke();
  if (!wing.hasKey) {
    // Padlock.
    ctx.fillStyle = GOLD;
    roundRect(ctx, p.x - cell * 0.11, p.y - cell * 0.02, cell * 0.22, cell * 0.2, 3);
    ctx.fill();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = Math.max(2, cell * 0.05);
    ctx.beginPath();
    ctx.arc(p.x, p.y - cell * 0.02, cell * 0.09, Math.PI, 0);
    ctx.stroke();
  }
  label(ctx, wing.hasKey ? 'EXIT — OPEN' : 'EXIT', Math.min(Math.max(p.x, layout.x + 52), layout.x + layout.w - 52), Math.max(p.y - cell * 0.58, layout.y + 14), wing.hasKey ? '#a9ffc9' : '#ffe9a8');
}

function drawWarden(ctx, warden, layout, now) {
  const cell = layout.cell;
  const p = centre(layout, warden.x, warden.y);
  const bob = Math.sin(warden.stepPhase) * cell * 0.03;
  ctx.save();
  ctx.translate(p.x, p.y + bob);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, cell * 0.3, cell * 0.26, cell * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  // Iron body with brass bands and a winding key.
  ctx.fillStyle = '#2c3438';
  roundRect(ctx, -cell * 0.24, -cell * 0.2, cell * 0.48, cell * 0.5, cell * 0.12);
  ctx.fill();
  ctx.fillStyle = GOLD;
  ctx.fillRect(-cell * 0.24, -cell * 0.02, cell * 0.48, cell * 0.07);
  ctx.fillRect(-cell * 0.24, cell * 0.18, cell * 0.48, cell * 0.07);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = Math.max(2, cell * 0.05);
  const spin = now * (warden.chasing ? 9 : 3);
  ctx.beginPath();
  ctx.moveTo(cell * 0.24, -cell * 0.05);
  ctx.lineTo(cell * 0.36, -cell * 0.05);
  ctx.moveTo(cell * 0.36 + Math.cos(spin) * cell * 0.09, -cell * 0.05 + Math.sin(spin) * cell * 0.09);
  ctx.lineTo(cell * 0.36 - Math.cos(spin) * cell * 0.09, -cell * 0.05 - Math.sin(spin) * cell * 0.09);
  ctx.stroke();
  // Dome head and the watching eye.
  ctx.fillStyle = '#3d4a4f';
  ctx.beginPath();
  ctx.arc(0, -cell * 0.2, cell * 0.21, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = warden.chasing ? '#ff4b33' : '#ffb347';
  ctx.beginPath();
  ctx.arc(0, -cell * 0.24, cell * (warden.chasing ? 0.085 : 0.065), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(cell * 0.025, -cell * 0.27, cell * 0.025, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (warden.chasing) label(ctx, 'WARDEN!', p.x, p.y - cell * 0.62, '#ffb3a3');
}

function drawSurveyor(ctx, wing, layout, now) {
  const cell = layout.cell;
  const p = centre(layout, wing.player.x, wing.player.y);
  const moving = Boolean(wing.player.moving);
  const bob = moving ? Math.abs(Math.sin(now * 13)) * cell * 0.05 : Math.sin(now * 2.2) * cell * 0.015;
  // Compass ring pointing at the current goal.
  const goal = wing.hasKey ? wing.exit : wing.keyCell;
  const angle = Math.atan2(goal.y - wing.player.y, goal.x - wing.player.x);
  ctx.strokeStyle = 'rgba(227,179,78,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, cell * 0.4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.save();
  ctx.translate(p.x + Math.cos(angle) * cell * 0.4, p.y + Math.sin(angle) * cell * 0.4);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(cell * 0.11, 0);
  ctx.lineTo(-cell * 0.05, -cell * 0.07);
  ctx.lineTo(-cell * 0.05, cell * 0.07);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(p.x, p.y - bob);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, cell * 0.32 + bob, cell * 0.24, cell * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();
  // Rust-red surveyor's coat, cream scarf, wide-brim hat, atlas satchel.
  ctx.fillStyle = '#b5502f';
  ctx.beginPath();
  ctx.moveTo(-cell * 0.2, cell * 0.3);
  ctx.quadraticCurveTo(-cell * 0.24, -cell * 0.08, 0, -cell * 0.14);
  ctx.quadraticCurveTo(cell * 0.24, -cell * 0.08, cell * 0.2, cell * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8a6a2f';
  roundRect(ctx, cell * 0.1, cell * 0.05, cell * 0.2, cell * 0.18, 3);
  ctx.fill();
  ctx.fillStyle = '#f2d7b6';
  ctx.beginPath();
  ctx.arc(0, -cell * 0.2, cell * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#efe3c2';
  ctx.beginPath();
  ctx.ellipse(0, -cell * 0.1, cell * 0.17, cell * 0.07, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6d4c1e';
  ctx.beginPath();
  ctx.ellipse(0, -cell * 0.3, cell * 0.27, cell * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#86602a';
  roundRect(ctx, -cell * 0.15, -cell * 0.46, cell * 0.3, cell * 0.18, cell * 0.06);
  ctx.fill();
  ctx.fillStyle = GOLD;
  ctx.fillRect(-cell * 0.15, -cell * 0.32, cell * 0.3, cell * 0.045);
  ctx.restore();
}

function drawPanel(ctx, run, now) {
  const wing = run.wing;
  ctx.fillStyle = 'rgba(10,28,32,0.88)';
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(227,179,78,0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  drawAtlas(ctx, wing, PANEL.x + 14, PANEL.y + 14, PANEL.w - 28, 224, now);

  let y = PANEL.y + 262;
  ctx.textAlign = 'left';
  const rows = [
    ['Brass key', wing.hasKey ? 'IN HAND — gate open' : 'still hidden in the wing', wing.hasKey ? '#a9ffc9' : GOLD],
    ['Star charts', `${wing.chartsTaken.size} / 3 this wing · ${run.chartsFound} total`, PARCHMENT],
    ['Golden thread', `${wing.hintsLeft} hints left  (H, +${RULES.hintCostSeconds}s)`, PARCHMENT],
    ['Chalk marks', `${wing.chalk.size} / ${RULES.chalkMarks}  (C or right-click)`, PARCHMENT],
    ['Charted', `${exploredPercent(wing)}% of ${wing.def.short}`, PARCHMENT],
  ];
  for (const [name, value, colour] of rows) {
    ctx.font = '700 12px Verdana, sans-serif';
    ctx.fillStyle = '#8fa89b';
    ctx.fillText(name.toUpperCase(), PANEL.x + 18, y);
    ctx.font = '600 15px Verdana, sans-serif';
    ctx.fillStyle = colour;
    ctx.fillText(value, PANEL.x + 18, y + 20);
    y += 42;
  }

  // Sprint stamina.
  ctx.font = '700 12px Verdana, sans-serif';
  ctx.fillStyle = '#8fa89b';
  ctx.fillText('SPRINT (SHIFT)', PANEL.x + 18, y);
  ctx.fillStyle = 'rgba(239,227,194,0.18)';
  roundRect(ctx, PANEL.x + 18, y + 8, PANEL.w - 36, 10, 5);
  ctx.fill();
  ctx.fillStyle = wing.stamina > 25 ? GOLD : RUST;
  roundRect(ctx, PANEL.x + 18, y + 8, (PANEL.w - 36) * (wing.stamina / RULES.staminaMax), 10, 5);
  ctx.fill();
  y += 40;

  ctx.font = '13px Verdana, sans-serif';
  ctx.fillStyle = '#b9c9bd';
  const lines = [
    'WASD / arrows — walk',
    'Click a corridor — walk there',
    'H hint · C chalk · P pause',
    'M sound · R restart wing',
    wing.wardens.length > 0 ? 'Wardens: caught = entrance +10s' : 'No warden in this wing. Yet.',
  ];
  for (const line of lines) {
    ctx.fillText(line, PANEL.x + 18, y);
    y += 19;
  }
}

function drawToast(ctx, text) {
  ctx.font = '600 17px Georgia, serif';
  const w = Math.min(880, ctx.measureText(text).width + 44);
  const x = BOARD.x + (BOARD.w - w) / 2;
  const y = BOARD.y + 12;
  ctx.fillStyle = 'rgba(8,20,23,0.88)';
  roundRect(ctx, x, y, w, 38, 19);
  ctx.fill();
  ctx.strokeStyle = 'rgba(227,179,78,0.7)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = PARCHMENT;
  ctx.textAlign = 'center';
  ctx.fillText(text, BOARD.x + BOARD.w / 2, y + 25);
}

function overlayCard(ctx, w, h) {
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2;
  ctx.fillStyle = 'rgba(5,14,16,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#10262b';
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(227,179,78,0.4)';
  ctx.lineWidth = 1;
  roundRect(ctx, x + 8, y + 8, w - 16, h - 16, 11);
  ctx.stroke();
  return { x, y, w, h };
}

function centred(ctx, text, x, y, font, colour) {
  ctx.font = font;
  ctx.fillStyle = colour;
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y);
}

function drawTitle(ctx, run, now) {
  const card = overlayCard(ctx, 760, 520);
  const cx = VIEW.width / 2;
  let y = card.y + 78;
  centred(ctx, 'THE BRASS ATLAS', cx, y, '700 54px Georgia, serif', PARCHMENT);
  y += 38;
  centred(ctx, 'Chart the three wings of the Orrery Glasshouse', cx, y, 'italic 21px Georgia, serif', GOLD);
  y += 52;
  const lines = [
    'You are the surveyor. Every corridor you walk is inked into the atlas',
    'on the right — the map fills as you go, and the clock and your step',
    'count judge every route you choose.',
    '',
    'Find the brass key, recover the star charts, and reach the EXIT gate.',
    'From Wing II the clockwork wardens walk the halls: if one touches you,',
    'you wake at the entrance with 10 seconds added to your time.',
  ];
  for (const line of lines) {
    centred(ctx, line, cx, y, '17px Georgia, serif', '#d8e2d2');
    y += 26;
  }
  y += 14;
  centred(ctx, 'WASD / arrows or click to walk · Shift sprint · H golden-thread hint · C chalk', cx, y, '600 15px Verdana, sans-serif', '#b9c9bd');
  y += 58;
  const pulse = 0.75 + Math.sin(now * 3.4) * 0.25;
  ctx.globalAlpha = pulse;
  centred(ctx, 'Press ENTER or click to begin the survey', cx, y, '700 22px Georgia, serif', '#ffe9a8');
  ctx.globalAlpha = 1;
}

function starsText(stars) {
  return '★'.repeat(stars) + '☆'.repeat(3 - stars);
}

function drawWingClear(ctx, run) {
  const result = run.wingResults[run.wingResults.length - 1];
  const card = overlayCard(ctx, 640, 430);
  const cx = VIEW.width / 2;
  let y = card.y + 72;
  centred(ctx, 'WING CHARTED', cx, y, '700 42px Georgia, serif', PARCHMENT);
  y += 40;
  centred(ctx, result.name, cx, y, 'italic 20px Georgia, serif', GOLD);
  y += 56;
  centred(ctx, starsText(result.stars), cx, y, '40px Georgia, serif', GOLD);
  y += 54;
  const rows = [
    `Time  ${formatTime(result.time)}   (par ${formatTime(result.parTime)})`,
    `Steps  ${result.steps}   (par ${result.parSteps})`,
    `Star charts  ${result.charts} / 3`,
    `Wing score  +${result.gained}      Total  ${run.score}`,
  ];
  for (const row of rows) {
    centred(ctx, row, cx, y, '600 19px Verdana, sans-serif', '#d8e2d2');
    y += 34;
  }
  y += 26;
  centred(ctx, 'Press ENTER for the next wing', cx, y, '700 21px Georgia, serif', '#ffe9a8');
}

function drawWon(ctx, run) {
  const card = overlayCard(ctx, 700, 500);
  const cx = VIEW.width / 2;
  let y = card.y + 70;
  centred(ctx, 'THE ATLAS IS COMPLETE', cx, y, '700 40px Georgia, serif', PARCHMENT);
  y += 38;
  centred(ctx, 'All three wings charted. The glasshouse keeps no secrets now.', cx, y, 'italic 18px Georgia, serif', GOLD);
  y += 52;
  for (const result of run.wingResults) {
    centred(ctx, `${result.name}   ${starsText(result.stars)}   ${formatTime(result.time)} · ${result.steps} steps`, cx, y, '600 17px Verdana, sans-serif', '#d8e2d2');
    y += 32;
  }
  y += 16;
  centred(ctx, `Total time  ${formatTime(run.totalTime)}      Total steps  ${run.totalSteps}`, cx, y, '700 20px Verdana, sans-serif', PARCHMENT);
  y += 36;
  centred(ctx, `Star charts  ${run.chartsFound} / 9      Final score  ${run.score}`, cx, y, '700 20px Verdana, sans-serif', GOLD);
  y += 58;
  centred(ctx, 'Press ENTER to survey a fresh glasshouse', cx, y, '700 21px Georgia, serif', '#ffe9a8');
}

function drawPaused(ctx) {
  const card = overlayCard(ctx, 420, 200);
  centred(ctx, 'PAUSED', VIEW.width / 2, card.y + 88, '700 38px Georgia, serif', PARCHMENT);
  centred(ctx, 'Press P to resume the survey', VIEW.width / 2, card.y + 132, '17px Georgia, serif', '#b9c9bd');
}
