// Seeded maze generation for The Brass Atlas: a recursive-backtracker maze,
// lightly braided so wrong turns loop back instead of always dead-ending,
// plus the breadth-first solver the warden, the hint thread and the par
// numbers all share. Pure functions, no DOM, so Node can test them too.

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const DIRS = [
  { name: 'north', dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { name: 'east', dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { name: 'south', dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { name: 'west', dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

export function generateMaze(cols, rows, seed, braidChance) {
  const rng = makeRng(seed);
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, visited: false });
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows ? null : cells[y * cols + x]);

  // Recursive backtracker, iterative so big wings cannot blow the stack.
  const stack = [at(0, rows - 1)];
  stack[0].visited = true;
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ d, cell: at(cur.x + d.dx, cur.y + d.dy) }))
      .filter((o) => o.cell && !o.cell.visited);
    if (options.length === 0) { stack.pop(); continue; }
    const { d, cell } = options[Math.floor(rng() * options.length)];
    cur.walls[d.wall] = false;
    cell.walls[d.opposite] = false;
    cell.visited = true;
    stack.push(cell);
  }

  // Braid: knock through some dead-end walls to make loops worth routing.
  for (const cell of cells) {
    const open = DIRS.filter((d) => !cell.walls[d.wall]);
    if (open.length !== 1 || rng() > braidChance) continue;
    const closed = DIRS.filter((d) => cell.walls[d.wall] && at(cell.x + d.dx, cell.y + d.dy));
    if (closed.length === 0) continue;
    const d = closed[Math.floor(rng() * closed.length)];
    cell.walls[d.wall] = false;
    at(cell.x + d.dx, cell.y + d.dy).walls[d.opposite] = false;
  }

  for (const cell of cells) delete cell.visited;
  return { cols, rows, cells, at };
}

export function openNeighbours(maze, cell) {
  const out = [];
  for (const d of DIRS) {
    if (cell.walls[d.wall]) continue;
    const n = maze.at(cell.x + d.dx, cell.y + d.dy);
    if (n) out.push(n);
  }
  return out;
}

// Breadth-first distances from one cell to every reachable cell.
export function distanceMap(maze, from) {
  const dist = new Map([[from, 0]]);
  const queue = [from];
  for (let i = 0; i < queue.length; i++) {
    const cur = queue[i];
    for (const n of openNeighbours(maze, cur)) {
      if (!dist.has(n)) { dist.set(n, dist.get(cur) + 1); queue.push(n); }
    }
  }
  return dist;
}

// Shortest open path between two cells, both ends included, or null.
export function findPath(maze, from, to) {
  if (from === to) return [from];
  const prev = new Map([[from, null]]);
  const queue = [from];
  for (let i = 0; i < queue.length; i++) {
    const cur = queue[i];
    for (const n of openNeighbours(maze, cur)) {
      if (prev.has(n)) continue;
      prev.set(n, cur);
      if (n === to) {
        const path = [n];
        let step = cur;
        while (step) { path.unshift(step); step = prev.get(step); }
        return path;
      }
      queue.push(n);
    }
  }
  return null;
}

export function deadEnds(maze) {
  return maze.cells.filter((c) => openNeighbours(maze, c).length === 1);
}

// Lay out one wing: entrance bottom-left, exit gate at the farthest cell,
// the brass key at the farthest dead end that is not the exit, star charts
// spread over other dead ends, warden posts away from the entrance.
export function placeWing(maze, wardenCount, rng) {
  const start = maze.at(0, maze.rows - 1);
  const fromStart = distanceMap(maze, start);
  const byDistance = [...maze.cells].sort((a, b) => (fromStart.get(b) || 0) - (fromStart.get(a) || 0));
  const exit = byDistance[0];
  const ends = deadEnds(maze)
    .filter((c) => c !== start && c !== exit)
    .sort((a, b) => (fromStart.get(b) || 0) - (fromStart.get(a) || 0));

  const key = ends.length > 0 ? ends[0] : byDistance[Math.floor(byDistance.length / 3)];
  const charts = [];
  for (const end of ends.slice(1)) {
    if (charts.length >= 3) break;
    if (charts.every((c) => Math.abs(c.x - end.x) + Math.abs(c.y - end.y) >= 5)) charts.push(end);
  }
  for (const cell of byDistance) {
    if (charts.length >= 3) break;
    if (cell !== key && cell !== exit && !charts.includes(cell)) charts.push(cell);
  }

  const wardens = [];
  const posts = byDistance.filter((c) => (fromStart.get(c) || 0) >= 8 && c !== exit && c !== key);
  for (let i = 0; i < wardenCount && posts.length > 0; i++) {
    const pick = posts.splice(Math.floor(rng() * Math.min(posts.length, 12)), 1)[0];
    wardens.push(pick);
  }

  const solution = findPath(maze, start, key).length - 1 + (findPath(maze, key, exit).length - 1);
  return { start, exit, key, charts, wardens, solutionSteps: solution };
}
