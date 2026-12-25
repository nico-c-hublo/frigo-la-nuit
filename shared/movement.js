// Runs unchanged in the browser (prediction) and on the server (authority).
// Only + - * / and Math.sqrt are used, so both sides get the same result.
import { CORRIDORS, DECOR, ROOMS, TILE, WALL, WORLD } from './map.js';

export const TICK_RATE = 30;
export const SPEED = 6 * TILE; // units per second
export const RADIUS = 8;
export const INPUT_MAX = 100; // a full push of the stick or of a key

const MARGIN = WALL + RADIUS;

const FLOORS = [
  ...Object.values(ROOMS).map((r) => ({
    x1: r.x + MARGIN,
    y1: r.y + MARGIN,
    x2: r.x + r.w - MARGIN,
    y2: r.y + r.h - MARGIN,
  })),
  ...CORRIDORS.map((c) =>
    c.dir === 'h'
      ? { x1: c.x - MARGIN, y1: c.y + MARGIN, x2: c.x + c.w + MARGIN, y2: c.y + c.h - MARGIN }
      : { x1: c.x + MARGIN, y1: c.y - MARGIN, x2: c.x + c.w - MARGIN, y2: c.y + c.h + MARGIN },
  ),
];

const OBSTACLES = DECOR.filter((d) => !d.flat).map((d) => ({
  x1: d.x - RADIUS / 2,
  y1: d.y + d.h - d.solid - RADIUS / 2,
  x2: d.x + d.w + RADIUS / 2,
  y2: d.y + d.h + RADIUS / 2,
}));

export function isWalkable(x, y) {
  return (
    FLOORS.some((f) => x >= f.x1 && x <= f.x2 && y >= f.y1 && y <= f.y2) &&
    !OBSTACLES.some((o) => x > o.x1 && x < o.x2 && y > o.y1 && y < o.y2)
  );
}

/** Longest part of (dx, dy) that stays walkable. Steps are shorter than any wall. */
function advance(x, y, dx, dy) {
  if (isWalkable(x + dx, y + dy)) return 1;
  let low = 0;
  let high = 1;
  for (let i = 0; i < 6; i++) {
    const middle = (low + high) / 2;
    if (isWalkable(x + dx * middle, y + dy * middle)) low = middle;
    else high = middle;
  }
  return low;
}

/** Anything the network sends becomes an integer in [-INPUT_MAX, INPUT_MAX]. */
export function cleanAxis(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(-INPUT_MAX, Math.min(INPUT_MAX, Math.round(value)));
}

const within = (value, low, high) => Math.max(low, Math.min(high, value));

/** One tick of movement. Slides along walls because each axis is tried alone; ghosts ignore walls. */
export function step(position, inputX, inputY, ghost = false) {
  let ix = cleanAxis(inputX) / INPUT_MAX;
  let iy = cleanAxis(inputY) / INPUT_MAX;
  const length = Math.sqrt(ix * ix + iy * iy);
  if (length > 1) {
    ix /= length;
    iy /= length;
  }
  let { x, y } = position;
  const dx = (ix * SPEED) / TICK_RATE;
  const dy = (iy * SPEED) / TICK_RATE;
  if (ghost) {
    return { x: within(x + dx, WORLD.x, WORLD.x + WORLD.w), y: within(y + dy, WORLD.y, WORLD.y + WORLD.h) };
  }
  if (dx) x += dx * advance(x, y, dx, 0);
  if (dy) y += dy * advance(x, y, 0, dy);
  return { x, y };
}
