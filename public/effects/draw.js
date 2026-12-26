// What the effects are made of, in the style of the game: thick ink, flat colours. Everything is drawn around (0, 0).
import { INK, MOULD } from '../characters/puppet.js';
import { TAU, clamp, elastic, mix, noise, smooth } from '../characters/shapes.js';

export { INK };
export const YOLK = '#FFB703';
export const FROST = '#EAF7FB';
export const ICE = '#A9DCF2';
export const RED = '#E63B30';
export const GREEN = '#2F9E6B';
export const NIGHT = '#0C1C25';
export const CONFETTI = [YOLK, '#5CC3EE', '#FFFFFF', RED, '#7BE3A6'];

export const at = (ctx, x, y, { rot = 0, size = 1, alpha } = {}, paint) => {
  ctx.save();
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  if (size !== 1) ctx.scale(size, size);
  if (alpha !== undefined) ctx.globalAlpha *= clamp(alpha);
  paint(ctx);
  ctx.restore();
};
export const ink = (ctx, { fill, stroke = INK, width = 6 } = {}) => {
  Object.assign(ctx, { lineJoin: 'round', lineCap: 'round' });
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (!stroke || !width) return;
  Object.assign(ctx, { strokeStyle: stroke, lineWidth: width });
  ctx.stroke();
};
export const disc = (ctx, x, y, r, look) => {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, TAU);
  ink(ctx, look);
};

export function flake(ctx, r, colour = '#FFFFFF', edge = INK) {
  const branches = () => {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const [c, s] = [Math.cos((i * TAU) / 6), Math.sin((i * TAU) / 6)];
      ctx.moveTo(0, 0);
      ctx.lineTo(r * c, r * s);
      for (const side of [-1, 1]) {
        const a = (i * TAU) / 6 + side * 0.75;
        ctx.moveTo(0.55 * r * c, 0.55 * r * s);
        ctx.lineTo(0.55 * r * c + 0.34 * r * Math.cos(a), 0.55 * r * s + 0.34 * r * Math.sin(a));
      }
    }
  };
  branches();
  if (edge) ink(ctx, { stroke: edge, width: r * 0.42 });
  ink(ctx, { stroke: colour, width: r * 0.19 });
}

/** A comic burst: `n` points, one out of two shorter. */
export function burst(ctx, r, { n = 11, deep = 0.55, seed = 0, fill = '#FFFFFF', stroke = INK, width = 7 } = {}) {
  ctx.beginPath();
  for (let i = 0; i < 2 * n; i++) {
    const far = i % 2 ? deep : 0.82 + 0.3 * noise(seed + i);
    const a = (i / (2 * n)) * TAU;
    ctx.lineTo(r * far * Math.cos(a), r * far * Math.sin(a));
  }
  ctx.closePath();
  ink(ctx, { fill, stroke, width });
}

/** Rays from the middle to beyond the edges, turning slowly. */
export function rays(ctx, reach, { colour, n = 14, rot = 0 }) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * TAU;
    ctx.moveTo(0, 0);
    ctx.lineTo(reach * Math.cos(a), reach * Math.sin(a));
    ctx.lineTo(reach * Math.cos(a + Math.PI / n), reach * Math.sin(a + Math.PI / n));
  }
  ctx.fill();
}

/** A round cloud of smoke, snow or cold air. */
export function cloud(ctx, r, { fill = FROST, stroke = INK, width = 5, seed = 0, flat = 1 } = {}) {
  ctx.beginPath();
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + noise(seed) * 2;
    const [x, y] = [0.55 * r * Math.cos(a), 0.55 * r * flat * Math.sin(a)];
    const size = r * (0.42 + 0.16 * noise(seed + i));
    ctx.moveTo(x + size, y);
    ctx.arc(x, y, size, 0, TAU);
  }
  if (stroke) {
    Object.assign(ctx, { strokeStyle: stroke, lineWidth: 2 * width });
    ctx.stroke();
  }
  ctx.fillStyle = fill;
  ctx.fill();
}

/** The size of a puff of smoke along its life: it swells, then shrinks away. A see-through one would show its folds. */
export const puffed = (k) => out(clamp(k * 2.6)) * (1 - smooth((k - 0.35) / 0.65));

/** A pointed piece of glass or ice. */
export function shard(ctx, r, { fill = '#FFF6D6', seed = 0, width = 4 } = {}) {
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.8 * noise(seed + i);
    const far = r * (i % 2 ? 0.45 : 1) * (0.7 + 0.5 * noise(seed + i + 9));
    ctx.lineTo(far * Math.cos(a), far * Math.sin(a));
  }
  ctx.closePath();
  ink(ctx, { fill, width });
}

export function star(ctx, r, { fill = YOLK, width = 4 } = {}) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const far = i % 2 ? r * 0.36 : r;
    ctx.lineTo(far * Math.cos((i / 8) * TAU), far * Math.sin((i / 8) * TAU));
  }
  ctx.closePath();
  ink(ctx, { fill, width });
}

/** `look` in units, `open` from 0 to 1. */
export function eyes(ctx, r, { look = [0, 0], open = 1, fill = '#FFFFFF', gap = 1.25 } = {}) {
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * r * gap, 0, r, r * 1.15 * Math.max(0.06, open), 0, 0, TAU);
    ink(ctx, { fill, width: r * 0.3 });
    if (open > 0.35) disc(ctx, side * r * gap + look[0] * r * 0.45, look[1] * r * 0.4, r * 0.42, { fill: INK, stroke: null });
  }
}

/** A tuft of mould. `grown` from 0 to 1; one that has a face looks around. */
export function tuft(ctx, r, { seed = 0, grown = 1, t = 0, face = false, look = [0, 0] } = {}) {
  const k = elastic(grown);
  if (k <= 0) return;
  const breath = 1 + 0.03 * Math.sin(t * 2.2 + seed * 5);
  ctx.save();
  ctx.scale(k * breath, k * (2 - breath));
  const n = Math.max(9, Math.round(r / 5));
  const edge = (extra) => {
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const far = r * (0.86 + 0.12 * noise(seed + i));
      const size = r * (0.2 + 0.1 * noise(seed + i + 40)) + extra;
      ctx.moveTo(far * Math.cos(a) + size, far * Math.sin(a));
      ctx.arc(far * Math.cos(a), far * Math.sin(a), size, 0, TAU);
    }
    ctx.moveTo(r * 0.9, 0);
    ctx.arc(0, 0, r * 0.9 + extra, 0, TAU);
  };
  edge(Math.min(7, r * 0.09));
  ctx.fillStyle = INK;
  ctx.fill();
  edge(0);
  ctx.fillStyle = MOULD.edge;
  ctx.fill();
  disc(ctx, 0, 0, r * 0.84, { fill: MOULD.skin, stroke: null });
  for (let i = 0; i < 5; i++) {
    const a = noise(seed + i + 70) * TAU;
    const far = r * (face ? 0.62 : 0.5) * (0.6 + 0.5 * noise(seed + i + 80));
    disc(ctx, far * Math.cos(a), far * Math.sin(a), r * (0.07 + 0.09 * noise(seed + i + 90)), { fill: MOULD.spot, stroke: null });
  }
  if (face) {
    at(ctx, 0, -r * 0.12, {}, () => eyes(ctx, r * 0.2, { look, fill: '#FFE34D', open: (t + seed * 3) % 3.1 < 0.14 ? 0 : 1 }));
    ctx.beginPath();
    ctx.moveTo(-r * 0.34, r * 0.22);
    ctx.quadraticCurveTo(0, r * 0.62, r * 0.34, r * 0.22);
    ctx.closePath();
    ink(ctx, { fill: '#5A1424', width: Math.min(6, r * 0.09) });
  }
  ctx.restore();
}

/** Something thrown: where it is after `t` seconds. */
export const thrown = (seed, i, t, { speed = 420, pull = 1100, from = 0, to = TAU } = {}) => {
  const a = mix(from, to, noise(seed + i));
  const v = speed * (0.45 + 0.75 * noise(seed + i + 50));
  return { x: Math.cos(a) * v * t, y: Math.sin(a) * v * t + (pull * t * t) / 2, rot: (noise(seed + i + 90) - 0.5) * 18 * t };
};

/** Bits of paper falling over the whole view: `share` of them, from `t` = 0. */
export function confetti(ctx, t, { left, top, w, h }, { n = 70, colours = CONFETTI, seed = 1, lasts = 5, unit = 1, ends = true } = {}) {
  for (let i = 0; i < n; i++) {
    const late = noise(seed + i) * lasts * 0.35;
    const u = t - late;
    if (u < 0) continue;
    const speed = h * (0.24 + 0.2 * noise(seed + i + 20));
    const y = top - 30 * unit + speed * u;
    if (y > top + h + 40 * unit) continue;
    const x = left + w * noise(seed + i + 40) + 30 * unit * Math.sin(u * 2.2 + i);
    const alpha = ends ? clamp((lasts - t) / 0.6) : 1;
    at(ctx, x, y, { rot: u * 3 * (noise(seed + i + 60) - 0.5) + i, alpha }, () => {
      if (i % 4 === 0) return flake(ctx, 13 * unit, '#FFFFFF');
      ctx.scale(1, 0.25 + 0.75 * Math.abs(Math.cos(u * 5 + i)));
      ctx.beginPath();
      ctx.roundRect(-9 * unit, -6 * unit, 18 * unit, 12 * unit, 3 * unit);
      ink(ctx, { fill: colours[i % colours.length], width: 3 * unit });
    });
  }
}

/** The glass of the bulb below: where it starts, then its curves. Cut into pieces in glass.js. */
export const GLASS = [[-26, 22], [-30, 62, -74, 74, -74, 126], [-74, 170, -40, 200, 0, 200], [40, 200, 74, 170, 74, 126], [74, 74, 30, 62, 26, 22]];

/**
 * The bulb, seen from the side, its cap at (0, 0) and its glass below: 200 high. `glow` from 0 to 1, more when it is about
 * to burst; `isBroken` leaves the cap, the teeth of the glass, and the wires that cool down with `heat`.
 */
export function bulb(ctx, { glow = 1, isBroken = false, heat = 0 } = {}) {
  if (!isBroken) {
    ctx.beginPath();
    ctx.moveTo(...GLASS[0]);
    for (const curve of GLASS.slice(1)) ctx.bezierCurveTo(...curve);
    ctx.closePath();
    const lit = clamp(glow);
    ink(ctx, { fill: glow > 1.05 ? '#FFFFFF' : `rgb(${mix(92, 255, lit)} ${mix(112, 226, lit)} ${mix(122, 128, lit)})`, width: 9 });
    ctx.beginPath();
    ctx.moveTo(-14, 26);
    ctx.lineTo(-22, 104);
    ctx.lineTo(-10, 122);
    ctx.lineTo(0, 102);
    ctx.lineTo(10, 122);
    ctx.lineTo(22, 104);
    ctx.lineTo(14, 26);
    ink(ctx, { stroke: glow > 0.5 ? '#E8590C' : '#3A4C55', width: 6 });
    ctx.beginPath();
    ctx.arc(-6, 128, 50, Math.PI * 0.86, Math.PI * 1.2);
    ink(ctx, { stroke: '#FFFFFF', width: 9 });
  } else {
    // The two wires that held the filament, bent by the blast.
    const wires = [[[-12, 20], [-22, 84], [-10, 104]], [[12, 20], [20, 66], [40, 82]]];
    ctx.beginPath();
    for (const [from, by, to] of wires) {
      ctx.moveTo(...from);
      ctx.lineTo(...by);
      ctx.lineTo(...to);
    }
    ink(ctx, { width: 9 });
    ink(ctx, { stroke: '#8FA3AD', width: 4 });
    for (const [, , [x, y]] of wires) disc(ctx, x, y, 5 + 4 * heat, { fill: heat > 0.05 ? `rgb(255 ${mix(90, 210, heat)} ${mix(20, 120, heat)})` : '#5A6B74', width: 3 });
    ctx.beginPath();
    ctx.moveTo(-27, 20);
    for (const [x, y] of [[-35, 60], [-23, 44], [-15, 72], [-4, 44], [8, 80], [15, 46], [31, 64], [27, 20]]) ctx.lineTo(x, y);
    ctx.closePath();
    ink(ctx, { fill: '#C8E4EE', width: 6 });
    ctx.beginPath();
    for (const [x, y] of [[-28, 48], [-13, 58], [9, 64], [25, 52]]) {
      ctx.moveTo(x * 0.9, 28);
      ctx.lineTo(x, y);
    }
    ink(ctx, { stroke: '#FFFFFF', width: 4 });
  }
  ctx.beginPath();
  ctx.roundRect(-30, -24, 60, 48, 9);
  ink(ctx, { fill: '#B9C7CE', width: 8 });
  ctx.beginPath();
  for (const y of [-10, 4]) {
    ctx.moveTo(-28, y);
    ctx.lineTo(28, y + 6);
  }
  ink(ctx, { width: 5 });
}

/** A bite taken out of the edge of a screen: teeth marks around (0, 0), the mouth coming from the right. */
export function bite(ctx, r, colour = NIGHT) {
  const marks = [[0.92, -0.95, 0.5], [0.34, -0.72, 0.42], [-0.02, -0.26, 0.4], [-0.02, 0.28, 0.4], [0.34, 0.74, 0.42], [0.92, 0.95, 0.5]];
  const path = (extra) => {
    ctx.beginPath();
    for (const [x, y, size] of marks) {
      ctx.moveTo((x + size) * r + extra, y * r);
      ctx.arc(x * r, y * r, size * r + extra, 0, TAU);
    }
    ctx.rect(0.12 * r - extra, -0.8 * r, 3 * r, 1.6 * r);
    ctx.rect(0.5 * r - extra, -1.25 * r - extra, 3 * r, 2.5 * r + 2 * extra);
  };
  path(r * 0.07);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  path(0);
  ctx.fillStyle = colour;
  ctx.fill();
}

/** Covers the view but for a round hole: what a splash opens and closes with. */
export function iris(ctx, { left, top, w, h }, x, y, r, paint) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(left - 20, top - 20, w + 40, h + 40);
  ctx.arc(x, y, Math.max(0, r), 0, TAU, true);
  ctx.clip();
  paint();
  ctx.restore();
}

export const out = (k) => 1 - (1 - clamp(k)) ** 3;
export { clamp, elastic, mix, noise, smooth, TAU };
