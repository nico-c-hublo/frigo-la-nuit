// The fridge itself, empty: shared by the game and by the dashboard.
import { CORRIDORS, ROOMS, TILE, WALL } from '/shared/map.js';

const INK = '#10242E';
const LIGHT = '#C4DCE5';
const BACK = '#29424E';
export const TITLE_FONT = 'Fredoka, ui-rounded, "Trebuchet MS", system-ui, sans-serif';

// Fridge shell, from the plan: [x, y, w, h, colour]
const SHELL = [
  [64, 200, 860, 240, LIGHT],
  [64, 470, 440, 900, BACK],
  [444, 200, 480, 1170, LIGHT],
  [1004, 200, 310, 1170, LIGHT],
];

// Wire shelf pattern: without it, a plain floor hides the movement.
const FLOOR_LINES = 'rgb(16 36 46 / 0.09)';
const GRID = 2 * TILE;
const floorLines = new Path2D();
for (const { x, y, w, h, dir } of [...Object.values(ROOMS), ...CORRIDORS]) {
  const [ix, iy] = [dir === 'h' ? -WALL : WALL, dir === 'v' ? -WALL : WALL]; // corridors run into the rooms
  const [x1, y1, x2, y2] = [x + ix, y + iy, x + w - ix, y + h - iy];
  for (let gx = Math.ceil(x1 / GRID) * GRID; gx < x2; gx += GRID) floorLines.rect(gx - 0.75, y1, 1.5, y2 - y1);
  for (let gy = Math.ceil(y1 / GRID) * GRID; gy < y2; gy += GRID) floorLines.rect(x1, gy - 0.75, x2 - x1, 1.5);
}

export function box(ctx, x, y, w, h, radius, fill, stroke) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

/** `titleSize` is in map units. */
export function drawFloor(ctx, titleSize) {
  for (const [x, y, w, h, colour] of SHELL) box(ctx, x, y, w, h, 28, colour);
  ctx.lineWidth = WALL;
  for (const r of Object.values(ROOMS)) {
    box(ctx, r.x + WALL / 2, r.y + WALL / 2, r.w - WALL, r.h - WALL, 16, r.color, INK);
  }
  for (const c of CORRIDORS) {
    const [ox, oy] = c.dir === 'h' ? [WALL, 0] : [0, WALL];
    ctx.fillStyle = INK;
    ctx.fillRect(c.x - ox, c.y - oy, c.w + 2 * ox, c.h + 2 * oy);
    // Overlaps both rooms by a hair, or a seam shows between the two floors.
    const [fx, fy] = c.dir === 'h' ? [WALL + 0.5, -WALL] : [-WALL, WALL + 0.5];
    ctx.fillStyle = '#F1F7F9';
    ctx.fillRect(c.x - fx, c.y - fy, c.w + 2 * fx, c.h + 2 * fy);
  }
  ctx.fillStyle = FLOOR_LINES;
  ctx.fill(floorLines);
  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  for (const r of Object.values(ROOMS)) {
    ctx.font = `600 ${titleSize}px ${TITLE_FONT}`;
    const fit = Math.min(1, (r.w - 32) / ctx.measureText(r.name).width);
    if (fit < 1) ctx.font = `600 ${titleSize * fit}px ${TITLE_FONT}`;
    ctx.fillText(r.name, r.x + 18, r.y + 18);
  }
}
