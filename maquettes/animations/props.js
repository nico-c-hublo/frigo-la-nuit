// What the contamination mode adds to the fridge: a freezer, ice, a small mould on legs, a paper fish.
import { INK, MOULD } from './characters/puppet.js';
import { TAU, clamp, mix, noise } from './characters/shapes.js';

export function paint(ctx, fill, stroke, width) {
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { Object.assign(ctx, { strokeStyle: stroke, lineWidth: width, lineJoin: 'round', lineCap: 'round' }); ctx.stroke(); }
}
const at = (ctx, x, y, draw, { rot = 0, sx = 1, sy = 1 } = {}) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(sx, sy);
  draw();
  ctx.restore();
};
const box = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };

/** Words of a comic strip, always readable whichever way the character faces. */
export function say(ctx, text, x, y, size, rot = 0, k = 1) {
  if (k <= 0.02) return;
  const mirrored = ctx.getTransform().a < 0 ? -1 : 1;
  at(ctx, x, y, () => {
    Object.assign(ctx, { font: `${size}px "Caveat Brush", cursive`, textAlign: 'center', textBaseline: 'middle', lineJoin: 'round', strokeStyle: INK, lineWidth: size * 0.24, fillStyle: '#FFFFFF' });
    ctx.strokeText(text, 0, 0);
    ctx.fillText(text, 0, 0);
  }, { rot: rot * mirrored, sx: k * mirrored, sy: k });
}

export function flake(ctx, x, y, r, rot = 0, colour = '#FFFFFF', width = r * 0.2) {
  at(ctx, x, y, () => {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const [c, s] = [Math.cos((i * TAU) / 6), Math.sin((i * TAU) / 6)];
      const p = (u, v) => [u * c - v * s, u * s + v * c];
      ctx.moveTo(0, 0);
      ctx.lineTo(...p(r, 0));
      ctx.moveTo(...p(r * 0.9, r * 0.28));
      ctx.lineTo(...p(r * 0.58, 0));
      ctx.lineTo(...p(r * 0.9, -r * 0.28));
    }
    paint(ctx, null, colour, width);
  }, { rot });
}

// --- The freezer: `x` is its middle, its base is on the ground

export const FREEZER = { w: 268, h: 332, floor: 24 };
const EDGE = 26;
export function freezerBack(ctx, x, { sx = 1, sy = 1, rot = 0, shell = '#E6F3F8' } = {}) {
  const { w, h } = FREEZER;
  at(ctx, x, 226, () => {
    for (const side of [-1, 1]) { box(ctx, side * (w / 2 - 34) - 14, -6, 28, 14, 5); paint(ctx, INK); }
    box(ctx, -w / 2, -h, w, h, 26);
    paint(ctx, shell, INK, 8);
    box(ctx, -w / 2 + EDGE, -h + EDGE + 8, w - 2 * EDGE, h - 2 * EDGE - 6, 14);
    paint(ctx, '#2E6A88', INK, 6);
    ctx.save();
    ctx.clip();
    box(ctx, -w / 2, -36, w, 40, 0);
    paint(ctx, '#D8EFF8');
    ctx.beginPath(); // frost hanging from the top
    ctx.moveTo(-w / 2, -h);
    for (let i = 0; i <= 8; i++) ctx.quadraticCurveTo(-w / 2 + (i - 0.5) * (w / 8), -h + 74 + 30 * noise(i + 2), -w / 2 + i * (w / 8), -h + 46);
    ctx.lineTo(w / 2, -h);
    paint(ctx, '#F4FBFE');
    ctx.restore();
  }, { sx, sy, rot });
}

/** `open` from 0 to 1. The hinge is on the right: whoever comes in or out does it from the left. */
export function freezerDoor(ctx, x, open, { sx = 1, sy = 1, rot = 0, frost = 0, panel = '#A9D8EA' } = {}) {
  const { w, h } = FREEZER;
  const angle = open * 1.95;
  at(ctx, x, 226, () => {
    ctx.translate(w / 2 - 6, 0);
    ctx.transform(Math.cos(angle) || 0.01, 0.16 * Math.sin(angle), 0, 1, 0, 0);
    const [W, H] = [w - 14, h - 14];
    ctx.beginPath();
    ctx.roundRect(-W, -H - 6, W, H, 20);
    ctx.roundRect(-W + 34, -H + 36, W - 68, H - 92, 16);
    ctx.fillStyle = panel;
    ctx.fill('evenodd');
    paint(ctx, null, INK, 7);
    // A frosted pane: one can guess who is behind.
    box(ctx, -W + 34, -H + 36, W - 68, H - 92, 16);
    paint(ctx, `rgb(226 245 252 / ${0.16 + 0.34 * frost})`);
    ctx.save();
    ctx.clip();
    ctx.beginPath();
    ctx.moveTo(-W + 60, -40); ctx.lineTo(-W + 120, -H); ctx.lineTo(-W + 150, -H); ctx.lineTo(-W + 90, -40);
    paint(ctx, 'rgb(255 255 255 / 0.28)');
    ctx.restore();
    flake(ctx, -W / 2, -30, 15, 0, '#FFFFFF', 5);
    box(ctx, -W + 9, -H / 2 - 40, 14, 80, 7);
    paint(ctx, '#FFFFFF', INK, 5);
  }, { sx, sy, rot });
}

/** Ice around someone standing at `x`. `k`: how much has set, `cracks` from 0 to 3. */
export function ice(ctx, x, y, k, cracks = 0, rot = 0) {
  if (k <= 0.02) return;
  at(ctx, x, 222 + y, () => {
    box(ctx, -98, -214, 196, 214, 22);
    paint(ctx, 'rgb(190 232 247 / 0.5)', INK, 7);
    box(ctx, -88, -204, 176, 194, 15);
    paint(ctx, null, 'rgb(255 255 255 / 0.85)', 6);
    ctx.beginPath();
    ctx.moveTo(-66, -120); ctx.lineTo(-66, -182); ctx.lineTo(-30, -182);
    ctx.moveTo(60, -30); ctx.lineTo(66, -30); ctx.lineTo(66, -52);
    paint(ctx, null, '#FFFFFF', 11);
    const lines = [[[98, -150], [52, -138], [30, -160], [-6, -128]], [[-98, -70], [-50, -88], [-34, -58], [6, -74], [30, -40]], [[20, -214], [8, -170], [34, -120], [-10, -74], [12, 0]]];
    ctx.beginPath();
    for (const crack of lines.slice(0, cracks)) crack.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](...p));
    paint(ctx, null, '#FFFFFF', 11);
    paint(ctx, null, INK, 4);
  }, { rot, sx: mix(0.7, 1, k), sy: k });
}

/** Pieces of ice thrown around, `t` seconds after it breaks. */
export function shards(ctx, x, t) {
  if (t < 0 || t > 1.1) return;
  for (let i = 0; i < 12; i++) {
    const [a, v] = [-Math.PI * (0.04 + 0.92 * noise(i + 7)), 260 + 260 * noise(i + 31)];
    const Y = Math.min(214, 120 + Math.sin(a) * v * t + 900 * t * t);
    const r = (12 + 14 * noise(i + 60)) * clamp(3.4 - 3.1 * t);
    if (r < 1) continue;
    at(ctx, x + Math.cos(a) * v * t, Y, () => {
      ctx.beginPath();
      ctx.moveTo(-r, r * 0.5); ctx.lineTo(-r * 0.2, -r); ctx.lineTo(r, -r * 0.1); ctx.lineTo(r * 0.3, r * 0.8);
      ctx.closePath();
      paint(ctx, '#D8F2FB', INK, 4);
    }, { rot: Y >= 214 ? i : i + t * 9 });
  }
}

// --- What travels from the source to its victim

/** A very small mould, with legs. (x, y): its feet. */
export function critter(ctx, x, y, { r = 25, walk = null, look = [0, 0], sleep = false, squash = 0, rot = 0 } = {}) {
  at(ctx, x, y, () => {
    const lift = (i) => (walk === null ? 0 : Math.max(0, Math.sin(walk * TAU + i * Math.PI)) * 8);
    ctx.beginPath();
    for (const i of [0, 1]) {
      const X = (i ? 9 : -9) + (walk === null ? 0 : 8 * Math.cos(walk * TAU + i * Math.PI));
      ctx.moveTo(i ? 7 : -7, -14);
      ctx.lineTo(X, -2 - lift(i));
      ctx.lineTo(X + 5, -2 - lift(i));
    }
    paint(ctx, null, INK, 6);
    const [w, h] = [r * (1 + 0.5 * squash), r * (1 - 0.45 * squash)];
    const cy = -12 - h + 4;
    ctx.beginPath();
    const n = 11;
    for (let i = 0; i <= n; i++) {
      const p = (k, q) => [q * w * Math.cos((k / n) * TAU), cy + q * h * Math.sin((k / n) * TAU)];
      if (!i) ctx.moveTo(...p(0, 0.95));
      else ctx.quadraticCurveTo(...p(i - 0.5, 1.4 + 0.12 * noise(i)), ...p(i, 0.95));
    }
    paint(ctx, MOULD.edge, INK, 5);
    ctx.beginPath();
    ctx.ellipse(0, cy + 2, w * 0.78, h * 0.72, 0, 0, TAU);
    paint(ctx, MOULD.skin);
    if (sleep) {
      ctx.beginPath();
      for (const s of [-1, 1]) { ctx.moveTo(s * 9 - 5, cy); ctx.quadraticCurveTo(s * 9, cy + 6, s * 9 + 5, cy); }
      paint(ctx, null, INK, 4);
      return;
    }
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(s * 9, cy - 1, 8, 0, TAU);
      paint(ctx, '#FFFFFF', INK, 3.5);
      ctx.beginPath();
      ctx.arc(s * 9 + look[0] * 3, cy - 1 + look[1] * 3, 3.6, 0, TAU);
      paint(ctx, INK);
    }
  }, { rot });
}

export function spore(ctx, x, y, r, t) {
  if (r < 1) return;
  at(ctx, x, y, () => {
    ctx.beginPath();
    ctx.ellipse(0, 0, r * (1 + 0.1 * Math.sin(t * 9)), r * (1 - 0.1 * Math.sin(t * 9)), 0, 0, TAU);
    paint(ctx, 'rgb(150 222 178 / 0.62)', INK, 5);
    for (const i of [0, 1, 2]) {
      ctx.beginPath();
      ctx.arc(r * 0.42 * Math.cos(t * 1.6 + i * 2.1), r * 0.42 * Math.sin(t * 1.6 + i * 2.1), r * 0.17, 0, TAU);
      paint(ctx, MOULD.spot);
    }
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.7, -2.5, -1.7);
    paint(ctx, null, '#FFFFFF', r * 0.16);
  });
}

/** A paper fish, the kind one pins on people's backs on the first of April. (x, y): its middle. */
export function fish(ctx, x, y, { rot = 0, flap = 0, flip = 1, tape = 0, size = 1 } = {}) {
  at(ctx, x, y, () => {
    const shape = () => {
      ctx.beginPath();
      ctx.moveTo(44, 0);
      ctx.bezierCurveTo(26, -32, -12, -30, -26, -5);
      ctx.lineTo(-50, -24 - 7 * flap);
      ctx.lineTo(-43, 0);
      ctx.lineTo(-50, 24 + 7 * flap);
      ctx.lineTo(-26, 5);
      ctx.bezierCurveTo(-12, 30, 26, 32, 44, 0);
      ctx.closePath();
    };
    shape();
    paint(ctx, '#FFFFFF', '#FFFFFF', 18);
    shape();
    paint(ctx, MOULD.skin, INK, 5);
    ctx.beginPath();
    for (const [a, b, r] of [[-8, -8, 5], [4, 9, 6], [-14, 6, 3.5]]) { ctx.moveTo(a + r, b); ctx.arc(a, b, r, 0, TAU); }
    paint(ctx, MOULD.edge);
    ctx.beginPath();
    ctx.arc(24, -5, 7, 0, TAU);
    paint(ctx, '#FFFFFF', INK, 4);
    ctx.beginPath();
    ctx.arc(26, -5, 2.6, 0, TAU);
    paint(ctx, INK);
    if (tape) at(ctx, -2, -24, () => { box(ctx, -26 * tape, -9, 52 * tape, 18, 2); paint(ctx, 'rgb(255 246 205 / 0.92)', INK, 3); }, { rot: -0.35 });
  }, { rot, sx: flip * size, sy: size });
}

export function scissors(ctx, x, y, open, rot = 0) {
  at(ctx, x, y, () => {
    for (const side of [-1, 1]) {
      at(ctx, 0, 0, () => {
        ctx.beginPath();
        ctx.moveTo(-6, 0); ctx.lineTo(82, -3 * side); ctx.lineTo(-4, 11 * side);
        ctx.closePath();
        paint(ctx, '#E6EEF2', INK, 5);
        ctx.beginPath();
        ctx.ellipse(-40, 17 * side, 25, 15, side * 0.35, 0, TAU);
        paint(ctx, null, INK, 17);
        paint(ctx, null, '#E63B30', 8);
      }, { rot: side * open * -0.42 });
    }
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, TAU);
    paint(ctx, '#FFD25E', INK, 3);
  }, { rot });
}
