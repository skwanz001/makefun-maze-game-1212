// The ATLAS panel: a parchment map that fills in as the surveyor charts
// each corridor. Unexplored cells stay blank vellum with a faint survey
// grid; charted cells show their walls, the ink trail, the key, the exit
// gate and the surveyor's dot, so progress is readable at a glance.

import { exploredPercent } from './game-state.js';

export function drawAtlas(ctx, wing, x, y, w, h, now) {
  ctx.save();
  ctx.fillStyle = '#e9dcba';
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = '#8a6a2f';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(138,106,47,0.45)';
  ctx.lineWidth = 1;
  roundRect(ctx, x + 5, y + 5, w - 10, h - 10, 5);
  ctx.stroke();

  ctx.fillStyle = '#4a3a17';
  ctx.font = '700 15px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('A T L A S', x + 14, y + 24);
  ctx.textAlign = 'right';
  ctx.font = '700 14px Georgia, serif';
  ctx.fillText(`${exploredPercent(wing)}% charted`, x + w - 14, y + 24);

  const mapX = x + 14;
  const mapY = y + 36;
  const mapW = w - 28;
  const mapH = h - 52;
  const cw = mapW / wing.maze.cols;
  const ch = mapH / wing.maze.rows;
  const cell = Math.min(cw, ch);
  const ox = mapX + (mapW - cell * wing.maze.cols) / 2;
  const oy = mapY + (mapH - cell * wing.maze.rows) / 2;

  // Faint survey grid over the whole wing, charted or not.
  ctx.strokeStyle = 'rgba(122,96,48,0.20)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= wing.maze.cols; i++) {
    ctx.moveTo(ox + i * cell, oy);
    ctx.lineTo(ox + i * cell, oy + wing.maze.rows * cell);
  }
  for (let i = 0; i <= wing.maze.rows; i++) {
    ctx.moveTo(ox, oy + i * cell);
    ctx.lineTo(ox + wing.maze.cols * cell, oy + i * cell);
  }
  ctx.stroke();

  // Charted corridors: parchment-bright floor, ink walls.
  for (const c of wing.explored) {
    ctx.fillStyle = '#f7efD2';
    ctx.fillRect(ox + c.x * cell, oy + c.y * cell, cell, cell);
  }
  ctx.strokeStyle = '#33544a';
  ctx.lineWidth = Math.max(1.6, cell * 0.16);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const c of wing.explored) {
    const px = ox + c.x * cell;
    const py = oy + c.y * cell;
    if (c.walls.n) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
    if (c.walls.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
    if (c.walls.e && !wing.explored.has(wing.maze.at(c.x + 1, c.y))) {
      ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell);
    }
    if (c.walls.s && !wing.explored.has(wing.maze.at(c.x, c.y + 1))) {
      ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell);
    }
  }
  ctx.stroke();

  // Ink trail of where the surveyor has actually walked.
  ctx.strokeStyle = 'rgba(181,80,47,0.75)';
  ctx.lineWidth = Math.max(1.4, cell * 0.14);
  ctx.beginPath();
  wing.trail.forEach((c, i) => {
    const px = ox + (c.x + 0.5) * cell;
    const py = oy + (c.y + 0.5) * cell;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.stroke();

  // Chalk marks.
  ctx.strokeStyle = '#7a5c1e';
  ctx.lineWidth = 1.6;
  for (const c of wing.chalk) {
    const px = ox + (c.x + 0.5) * cell;
    const py = oy + (c.y + 0.5) * cell;
    const r = cell * 0.26;
    ctx.beginPath();
    ctx.moveTo(px - r, py - r); ctx.lineTo(px + r, py + r);
    ctx.moveTo(px + r, py - r); ctx.lineTo(px - r, py + r);
    ctx.stroke();
  }

  // Key (until taken) and the exit gate, always marked: worth finding.
  if (!wing.hasKey) {
    const px = ox + (wing.keyCell.x + 0.5) * cell;
    const py = oy + (wing.keyCell.y + 0.5) * cell;
    ctx.fillStyle = '#b8860b';
    ctx.beginPath();
    ctx.arc(px, py, Math.max(3, cell * 0.24), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3cf';
    ctx.font = `700 ${Math.max(8, cell * 0.4)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText('K', px, py + cell * 0.15);
  }
  const ex = ox + (wing.exit.x + 0.5) * cell;
  const ey = oy + (wing.exit.y + 0.5) * cell;
  const pulse = 1 + Math.sin(now * 4) * 0.18;
  ctx.strokeStyle = '#1d7a4f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ex, ey, Math.max(4, cell * 0.34) * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#1d7a4f';
  ctx.beginPath();
  ctx.arc(ex, ey, Math.max(2.4, cell * 0.17), 0, Math.PI * 2);
  ctx.fill();

  // Wardens show only once charted; the surveyor always shows.
  for (const warden of wing.wardens) {
    if (!wing.explored.has(warden.cell)) continue;
    ctx.fillStyle = '#c0392b';
    ctx.beginPath();
    ctx.arc(ox + (warden.x + 0.5) * cell, oy + (warden.y + 0.5) * cell, Math.max(2.6, cell * 0.2), 0, Math.PI * 2);
    ctx.fill();
  }
  const sx = ox + (wing.player.x + 0.5) * cell;
  const sy = oy + (wing.player.y + 0.5) * cell;
  ctx.fillStyle = '#b5502f';
  ctx.strokeStyle = '#fff8e6';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(sx, sy, Math.max(3.2, cell * 0.26), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
