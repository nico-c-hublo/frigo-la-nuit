// What a character sees: a disc around it, cut by the walls.
import { CORRIDORS, CORRIDOR_WIDTH, ROOMS, WALL } from './map.js';

const HALF = CORRIDOR_WIDTH / 2 - WALL;

/** Walls are axis-aligned: {vertical, at, from, to}. Room sides are split around corridor openings. */
function buildWalls() {
  const walls = [];
  const addSide = (vertical, at, from, to, openings) => {
    let start = from;
    for (const centre of openings.sort((a, b) => a - b)) {
      walls.push({ vertical, at, from: start, to: centre - HALF });
      start = centre + HALF;
    }
    walls.push({ vertical, at, from: start, to });
  };
  for (const [id, r] of Object.entries(ROOMS)) {
    const [x1, y1, x2, y2] = [r.x + WALL, r.y + WALL, r.x + r.w - WALL, r.y + r.h - WALL];
    const openings = (side, dir) => CORRIDORS.filter((c) => c[side] === id && c.dir === dir).map((c) => c.line);
    addSide(true, x1, y1, y2, openings('b', 'h'));
    addSide(true, x2, y1, y2, openings('a', 'h'));
    addSide(false, y1, x1, x2, openings('b', 'v'));
    addSide(false, y2, x1, x2, openings('a', 'v'));
  }
  for (const c of CORRIDORS) {
    const vertical = c.dir === 'v';
    const [from, to] = vertical ? [c.y - WALL, c.y + c.h + WALL] : [c.x - WALL, c.x + c.w + WALL];
    for (const at of [c.line - HALF, c.line + HALF]) walls.push({ vertical, at, from, to });
  }
  return walls;
}
export const WALLS = buildWalls();

/** Share of the way from (x, y) along (dx, dy) at which the wall is hit, or Infinity. */
function hit(wall, x, y, dx, dy) {
  const [p, q, dp, dq] = wall.vertical ? [x, y, dx, dy] : [y, x, dy, dx];
  if (!dp) return Infinity;
  const t = (wall.at - p) / dp;
  if (t <= 0) return Infinity;
  const along = q + dq * t;
  return along >= wall.from && along <= wall.to ? t : Infinity;
}

export function canSee(from, to, radius = Infinity) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (dx * dx + dy * dy > radius * radius) return false;
  return !WALLS.some((wall) => hit(wall, from.x, from.y, dx, dy) < 1);
}

/** A character is seen as soon as one of its sides is, not only its middle. */
export function canSeeCharacter(from, to, radius) {
  return [0, -9, 9].some((side) => canSee(from, { x: to.x + side, y: to.y }, radius));
}

/** Outline of the lit area, as a list of points sorted by angle. */
export function litArea({ x, y }, radius) {
  const near = WALLS.filter((w) => {
    const [p, q] = w.vertical ? [x, y] : [y, x];
    return Math.abs(w.at - p) <= radius && w.from <= q + radius && w.to >= q - radius;
  });
  const angles = [];
  for (let i = 0; i < 64; i++) angles.push((i / 64) * 2 * Math.PI - Math.PI);
  for (const w of near) {
    for (const end of [w.from, w.to]) {
      const angle = w.vertical ? Math.atan2(end - y, w.at - x) : Math.atan2(w.at - y, end - x);
      angles.push(angle - 1e-4, angle, angle + 1e-4);
    }
  }
  return angles
    .sort((a, b) => a - b)
    .map((angle) => {
      const dx = Math.cos(angle) * radius;
      const dy = Math.sin(angle) * radius;
      let t = 1;
      for (const wall of near) t = Math.min(t, hit(wall, x, y, dx, dy));
      return { x: x + dx * t, y: y + dy * t };
    });
}
