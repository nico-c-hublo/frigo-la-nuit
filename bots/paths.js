// Ways through the fridge, around walls and furniture. The floor is a grid of small squares.
import { ROOMS, WORLD } from '../shared/map.js';
import { isWalkable } from '../shared/movement.js';

const CELL = 10;
const COLUMNS = Math.ceil(WORLD.w / CELL) + 1;
const ROWS = Math.ceil(WORLD.h / CELL) + 1;
const COUNT = COLUMNS * ROWS;
const NEAREST = 6; // cells: how far to look for floor around a point that is not on it
const WALL_COST = 1.5; // people do not brush against the walls
const PATCH = 6; // cells: size of the patches of floor that someone likes more or less
const MAX_FIELDS = 300; // 60 kB each
const CLOSE_ENOUGH = 0.05; // how far a walk may be from the length it was meant to have

const centre = (cell) => ({ x: WORLD.x + (cell % COLUMNS) * CELL, y: WORLD.y + Math.floor(cell / COLUMNS) * CELL });
const isFree = Array.from({ length: COUNT }, (_, cell) => {
  const { x, y } = centre(cell);
  return isWalkable(x, y);
});

const AROUND = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => [dx, dy])).filter(([dx, dy]) => dx || dy);
/** For each cell, the next ones, each followed by how far it is. Corners are not cut. */
const exits = isFree.map((free, cell) => {
  const x = cell % COLUMNS;
  const y = Math.floor(cell / COLUMNS);
  const open = (u, v) => u >= 0 && v >= 0 && u < COLUMNS && v < ROWS && isFree[v * COLUMNS + u];
  if (!free) return [];
  return AROUND.filter(([dx, dy]) => open(x + dx, y + dy) && open(x + dx, y) && open(x, y + dy)).flatMap(([dx, dy]) => [
    (y + dy) * COLUMNS + x + dx,
    CELL * Math.hypot(dx, dy),
  ]);
});
const besideWall = exits.map((list) => list.length < 2 * AROUND.length);
const inRooms = isFree.flatMap((free, cell) => {
  const { x, y } = centre(cell);
  return free && Object.values(ROOMS).some((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) ? [cell] : [];
});

/** The closest cell one can stand on: objects are not, and one can still want to go there. */
function cellOf({ x, y }) {
  const column = Math.max(0, Math.min(COLUMNS - 1, Math.round((x - WORLD.x) / CELL)));
  const row = Math.max(0, Math.min(ROWS - 1, Math.round((y - WORLD.y) / CELL)));
  if (isFree[row * COLUMNS + column]) return row * COLUMNS + column;
  let best = -1;
  let least = Infinity;
  for (let v = Math.max(0, row - NEAREST); v <= Math.min(ROWS - 1, row + NEAREST); v++) {
    for (let u = Math.max(0, column - NEAREST); u <= Math.min(COLUMNS - 1, column + NEAREST); u++) {
      const cell = v * COLUMNS + u;
      const { x: cx, y: cy } = centre(cell);
      const gap = Math.hypot(cx - x, cy - y);
      if (isFree[cell] && gap < least) [best, least] = [cell, gap];
    }
  }
  return best;
}

/**
 * Dijkstra from one cell: how far the others are, and the way back from each. `cost` multiplies the
 * length of a step; with an `until`, stops once that cell is reached.
 */
function spread(from, cost = null, until = -1) {
  const distance = new Float32Array(COUNT).fill(Infinity);
  const back = new Int32Array(COUNT).fill(-1);
  const buckets = []; // cells to look at, by distance
  const reach = (cell, d) => {
    distance[cell] = d;
    (buckets[Math.floor(d / CELL)] ??= []).push(cell);
  };
  if (from >= 0) reach(from, 0);
  for (let b = 0; b < buckets.length; b++) {
    if (until >= 0 && b > distance[until] / CELL) break;
    for (const cell of buckets[b] ?? []) {
      if (Math.floor(distance[cell] / CELL) !== b) continue; // reached by a shorter way since
      const list = exits[cell];
      for (let i = 0; i < list.length; i += 2) {
        const next = list[i];
        const d = distance[cell] + list[i + 1] * (cost ? cost[next] : 1);
        if (d > distance[next] - 1e-3) continue;
        back[next] = cell;
        reach(next, d);
      }
    }
  }
  return { distance, back };
}

const fields = new Map(); // cell -> distance of all the others
/** How far one has to walk, both ways alike. */
export function walkingDistance(a, b) {
  const cell = cellOf(b);
  if (!fields.has(cell)) {
    if (fields.size >= MAX_FIELDS) fields.clear();
    fields.set(cell, spread(cell).distance);
  }
  return fields.get(cell)[cellOf(a)];
}

/**
 * Somewhere to pass by on the way, so that the walk is `stretch` times as long as it has to be; or null. People know
 * which corridor to take: it is in the rooms that they go round and about.
 */
export function findByway(from, to, dice, stretch) {
  const { distance: before } = spread(cellOf(from));
  const wanted = stretch * walkingDistance(from, to);
  const after = fields.get(cellOf(to));
  const places = inRooms.filter((cell) => Math.abs(before[cell] + after[cell] - wanted) < CLOSE_ENOUGH * wanted);
  return places.length ? centre(dice.pick(places)) : null;
}

/** Can one walk straight from a to b? */
export function isClear(a, b) {
  const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 5);
  for (let i = 1; i <= steps; i++) {
    if (!isWalkable(a.x + ((b.x - a.x) * i) / steps, a.y + ((b.y - a.y) * i) / steps)) return false;
  }
  return true;
}

/**
 * Points to walk through. Nobody takes the same way twice: each time, some patches of floor please more
 * than others. The higher the `whim`, the more it matters; at 0, the shortest way that keeps off the walls.
 */
export function findPath(from, to, dice, whim = 0.9) {
  const width = Math.ceil(COLUMNS / PATCH) + 2;
  const patches = Float32Array.from({ length: width * (Math.ceil(ROWS / PATCH) + 2) }, () => dice.between(0, whim));
  const cost = new Float32Array(COUNT);
  for (let cell = 0; cell < COUNT; cell++) {
    if (!isFree[cell]) continue;
    const u = (cell % COLUMNS) / PATCH;
    const v = Math.floor(cell / COLUMNS) / PATCH;
    const corner = Math.floor(v) * width + Math.floor(u);
    const [s, t] = [u % 1, v % 1];
    const top = patches[corner] * (1 - s) + patches[corner + 1] * s;
    const bottom = patches[corner + width] * (1 - s) + patches[corner + width + 1] * s;
    cost[cell] = (besideWall[cell] ? WALL_COST : 1) * (1 + top * (1 - t) + bottom * t);
  }
  const start = cellOf(from);
  const { back } = spread(cellOf(to), cost, start);
  const points = [];
  for (let cell = start; cell >= 0; cell = back[cell]) points.push(centre(cell));
  points.push({ x: to.x, y: to.y });
  return points;
}
