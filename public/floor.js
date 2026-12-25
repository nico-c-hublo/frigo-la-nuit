// The fridge as a plan, empty: the map of the game and the one of the dashboard.
// Plainer than what the players walk in, which is in scenery.js.
import { CORRIDORS, ROOMS, WALL, shortName } from '/shared/map.js';
import { Brush, INK, el, fade, mix, rr } from './scenery/brush.js';

const BACK = '#16303C';
const INSIDE = '#1D3B49';
export const TITLE_FONT = 'Fredoka, ui-rounded, "Trebuchet MS", system-ui, sans-serif';

// Fridge shell, from the plan: [x, y, w, h, colour]
const SHELL = [
  [64, 470, 440, 900, BACK],
  [64, 200, 860, 240, INSIDE],
  [444, 200, 480, 1170, INSIDE],
  [1004, 200, 310, 1170, INSIDE],
];
const TITLE_RIGHT = new Set(['bac']); // an object stands where the name would be

// One quiet motif each, to recall what the players see
const MOTIF = {
  congelateur: (b, w, h) => b.line(`M0 ${h * 0.55} L60 ${h * 0.45} L120 ${h * 0.56} L190 ${h * 0.4} M120 ${h * 0.56} L140 ${h * 0.85} M60 ${h * 0.45} L48 ${h * 0.2}`, fade('#ffffff', 0.8), 3),
  plafonnier(b, w, h) {
    for (let y = 0; y < h; y += 40) for (let x = (y / 40) % 2 ? 0 : -24; x < w; x += 48) b.fill(`M${x} ${y + 40} l24 -40 l24 40 Z`, fade('#ffffff', 0.24));
  },
  condiments(b, w, h) {
    for (let x = 0; x < w; x += 48) b.fill(rr(x, 0, 24, h), fade('#D8503D', 0.14));
    for (let y = 0; y < h; y += 48) b.fill(rr(0, y, w, 24), fade('#D8503D', 0.14));
  },
  ventilateur(b, w, h) {
    for (let x = 16; x < w; x += 24) for (let y = 16; y < h; y += 24) b.fill(el(x, y, 3), fade(INK, 0.16));
  },
  etagere(b, w, h) {
    b.fill(`M150 0 h60 L110 ${h} h-60 Z M330 0 h28 L258 ${h} h-28 Z`, fade('#ffffff', 0.34));
    b.line(el(220, 122, 104, 64), fade('#D8503D', 0.4), 3, { dash: [9, 7] });
  },
  oeufs(b, w, h) {
    for (let y = 40; y < h; y += 46) for (let x = (y / 46) % 2 > 1 ? 52 : 28; x < w; x += 56) b.fill(el(x, y, 17, 12), fade('#8C6B41', 0.15));
  },
  moteur(b, w, h) {
    for (let x = 94; x < w; x += 94) b.line(`M${x} 0 V${h}`, fade(INK, 0.24), 3);
    b.line(`M0 ${h / 2} H${w}`, fade(INK, 0.24), 3);
  },
  restes: (b, w, h) => b.line(rr(18, 18, w - 36, h - 36, 14), fade('#ffffff', 0.7), 4),
  bouteilles(b, w, h) {
    for (let y = 30; y < h; y += 30) b.line(`M0 ${y} H${w}`, fade('#ffffff', 0.5), 3);
  },
  bac(b, w, h) {
    for (let x = 44; x < w; x += 44) b.line(`M${x} 0 V${h}`, fade('#3F6B2E', 0.16), 5);
  },
};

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
  const b = new Brush(ctx);
  for (const [x, y, w, h, colour] of SHELL) box(ctx, x, y, w, h, 28, colour);
  for (const [id, r] of Object.entries(ROOMS)) {
    box(ctx, r.x, r.y, r.w, r.h, 14, INK);
    b.within(rr(r.x + WALL, r.y + WALL, r.w - 2 * WALL, r.h - 2 * WALL, 10), () => {
      b.fill(rr(r.x, r.y, r.w, r.h), r.color);
      b.at(r.x, r.y, () => MOTIF[id]?.(b, r.w, r.h));
    });
  }
  for (const c of CORRIDORS) {
    const [from, to] = [ROOMS[c.a].color, ROOMS[c.b].color];
    // Overlaps both rooms by a hair, or a seam shows between the two floors.
    const over = WALL + 0.5;
    if (c.dir === 'h') {
      box(ctx, c.x - WALL, c.y, c.w + 2 * WALL, c.h, 0, INK);
      box(ctx, c.x - over, c.y + WALL, c.w + 2 * over, c.h - 2 * WALL, 0, b.sweep(c.x, 0, c.x + c.w, 0, [[0, from], [1, to]]));
    } else {
      box(ctx, c.x, c.y - WALL, c.w, c.h + 2 * WALL, 0, INK);
      box(ctx, c.x + WALL, c.y - over, c.w - 2 * WALL, c.h + 2 * over, 0, b.sweep(0, c.y, 0, c.y + c.h, [[0, from], [1, to]]));
    }
  }
  for (const [id, r] of Object.entries(ROOMS)) {
    const right = TITLE_RIGHT.has(id);
    b.text(shortName(id), right ? r.x + r.w - 16 : r.x + 16, r.y + 14 + titleSize / 2, titleSize, mix(INK, r.color, 0.12), { align: right ? 'right' : 'left', max: r.w - 32 });
  }
}
