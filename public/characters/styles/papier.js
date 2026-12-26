// Kept for later: a paper theatre. Stiff cards, brass fasteners, twelve positions a second.
import { INK, drawDead, drawPuppet } from '../puppet.js';
import { TAU, clamp, elastic, fract, key, mix, noise, rad, smooth } from '../shapes.js';

export const name = 'Papier découpé';
const STEP = 1 / 12;
const hold = (t) => Math.floor(t / STEP + 1e-6) * STEP;
/** The hand of whoever moves the cards is never quite still. */
const tremble = (n, i) => noise(n * 3.7 + i * 11) - 0.5;
const stick = (hip, angle, length = 27) => ({ x: hip + Math.sin(angle) * length, y: length * (Math.cos(angle) - 1), rot: -angle * 0.7 });

export function live(s) {
  const h = s.held;
  const { go } = h;
  const { food } = s;
  const n = Math.floor(h.n / 2);
  // Four positions per step, as if someone rocked the card from one foot to the other.
  const beat = Math.floor((h.dist / 62) * 4) / 4;
  const rock = [1, 0.25, -1, -0.25][((beat * 4) % 4 + 4) % 4];
  const up = Math.abs(rock) < 0.5 ? 1 : 0;
  const nod = h.moving ? 0 : 0.2 * Math.exp(-4 * h.since) * Math.cos(h.since * 15);
  const [al, ar, ay] = food.arms;
  const [ll, lr] = food.legs;
  const arm = (x, a) => ({ x: x - 100 + Math.sin(a) * 40, y: ay + (food.lower ?? 0) + Math.cos(a) * 36, bend: 0 });
  return {
    paper: true, flip: s.turn, back: Math.abs(s.turn) < 0.1,
    x: tremble(n, 1) * 2.4, y: -9 - go * 15 * up + tremble(n, 2) * 2, rot: go * (rock * 0.2 + 0.03) + nod + tremble(n, 3) * 0.035 + (1 - go) * 0.045 * Math.sin(h.t * 1.3),
    legs: [{ ...stick(ll - 100, go * rock * 0.85), side: 0 }, { ...stick(lr - 100, -go * rock * 0.85), side: 1 }].map((f) => ({ ...f, y: f.y - go * 8 * up })),
    arms: [arm(al, -0.5 - go * rock * 0.95 + tremble(n, 4) * 0.1), arm(ar, 0.5 - go * rock * 0.95 + tremble(n, 5) * 0.1)], armWidth: 9,
    top: { rot: go * -rock * 0.13 + tremble(n, 6) * 0.05 }, roe: [0, 0, 0], lid: go * 0.16 * up,
    blink: 0, eyes: s.blink > 0.2 ? 'shut' : null,
  };
}

/** Turns over: the mould was on the back of the card. */
export function strike(food, t) {
  const turns = key(t, [[0, 0], [0.3, 5], [0.62, 5], [0.9, 8]]);
  const flip = Math.cos(turns * Math.PI) || 0.02;
  const hidden = Math.round(turns) % 2 === 1;
  const slap = key(hold(t), [[0.29, 0], [0.33, -0.35], [0.42, 1], [0.54, 1], [0.66, 0]]);
  return {
    // The flip only shows the thickness and the other face: they always end up facing their victim.
    paper: true, flip: Math.abs(flip), back: Math.abs(flip) < 0.12, reach: key(t, [[0.28, 0], [0.42, 0.52], [0.56, 0.52], [0.72, 0]]),
    y: -34 * Math.sin(clamp(turns / 5) * Math.PI) * (t < 0.3 ? 1 : 0) - 40 * Math.max(0, -slap), rot: rad(62) * slap, py: 212,
    mould: hidden ? 1 : 0, armWidth: 9, noLegs: false,
    arms: hidden ? [{ x: -70, y: food.arms[2] - 34, bend: 0 }, { x: 76, y: food.arms[2] - 40, bend: 0 }] : null,
  };
}

/** Drawn over the two of them, where the victim stands. */
export function over(ctx, at) {
  const t = at - 0.4;
  const k = 0.92 * elastic(t / 0.14, 1.2) * (1 - smooth((t - 0.26) / 0.1));
  if (k <= 0.02) return;
  ctx.save();
  ctx.translate(118, 34);
  ctx.rotate(-0.14 + 0.05 * Math.round(Math.sin(t * 40)));
  ctx.scale(k, k);
  for (const [r, colour] of [[112, '#FFFFFF'], [98, '#E63B30'], [80, '#FFC928']]) {
    ctx.beginPath();
    for (let i = 0; i < 22; i++) {
      const [a, q] = [(i / 22) * TAU, i % 2 ? r * 0.7 : r * mix(0.95, 1.12, noise(i))];
      ctx[i ? 'lineTo' : 'moveTo'](q * 1.2 * Math.cos(a), q * Math.sin(a));
    }
    ctx.closePath();
    ctx.fillStyle = colour;
    ctx.fill();
  }
  Object.assign(ctx, { font: '66px "Caveat Brush", cursive', textAlign: 'center', textBaseline: 'middle', fillStyle: INK });
  ctx.fillText('Crrrac !', 0, 4, 168);
  ctx.restore();
}

export function fall(ctx, food, t, { side = -1 } = {}) {
  const q = hold(t);
  if (t < 0.42) {
    drawPuppet(ctx, food, { paper: true, armWidth: 9, x: t > 0.12 ? 4 * (Math.round(q / STEP) % 2 ? 1 : -1) : 0, eyes: t > 0.12 ? 'wide' : null, mouth: t > 0.12 ? 'scream' : null, look: [side * 5, 0], brows: 0,
      arms: t > 0.12 ? [{ x: -74, y: food.arms[2] - 44, bend: 0 }, { x: 74, y: food.arms[2] - 44, bend: 0 }] : null });
    return;
  }
  // Torn from top to bottom, each half falls on its side…
  const k = clamp((q - 0.42) / 0.5);
  if (k < 1) {
    for (const half of [-1, 1]) {
      ctx.save();
      ctx.globalAlpha *= 1 - smooth((k - 0.75) / 0.25);
      ctx.translate(100 + half * (6 + 26 * k), 216);
      ctx.rotate(half * rad(84) * k * k);
      ctx.translate(-100, -216);
      ctx.beginPath();
      for (let i = 0; i <= 14; i++) ctx.lineTo(100 + (i % 2 ? 9 : -9) + 6 * tremble(i, 8), -90 + i * 25);
      ctx.lineTo(100 + half * 260, 260);
      ctx.lineTo(100 + half * 260, -90);
      ctx.closePath();
      ctx.clip();
      drawPuppet(ctx, food, { paper: true, armWidth: 9, eyes: 'wide', mouth: 'scream', brows: 0, shadow: 0 });
      ctx.restore();
    }
  }
  // …and the recipe stands up, as in a pop-up book.
  if (t > 0.86) drawDead(ctx, food, { paper: true, sy: Math.max(0.02, elastic((hold(t) - 0.82) / 0.6, 2)) });
}

/** Tracing paper, hung on two strings. */
export function ghost(food, t) {
  const h = hold(t);
  const swing = 0.13 * Math.sin(h * 1.9);
  const pull = Math.max(0, Math.sin(h * 1.1)) ** 6;
  const [al, ar, ay] = food.arms;
  return {
    paper: true, ghost: true, tail: { kind: 'paper', t: h }, rot: swing, py: -260, y: -24 - 22 * pull + 3 * Math.sin(h * 3), armWidth: 9,
    arms: [{ x: al - 118, y: ay + 24 - 46 * pull, bend: 0 }, { x: ar - 82, y: ay + 24 - 46 * Math.max(0, Math.sin(h * 1.1 + 0.5)) ** 6, bend: 0 }],
    mouth: 'o', look: [2 * Math.sin(h * 1.9), -3], brows: 0, top: { rot: -swing * 0.6 },
    over(ctx, warp) {
      ctx.strokeStyle = 'rgb(246 253 255 / 0.75)';
      ctx.lineWidth = 3;
      for (const x of [62, 138]) {
        ctx.beginPath();
        ctx.moveTo(x - Math.sin(swing) * 300, 70 - 22 * pull);
        ctx.lineTo(x + (100 - x) * 0.4, -420);
        ctx.stroke();
      }
    },
  };
}

/** Crumpled into a ball, thrown, and it nearly misses. */
const [HAND, RIM] = [{ x: -210, y: -170 }, -190];
export function bin(t) {
  const h = hold(t);
  const crumple = clamp((h - 0.35) / 0.5);
  const ball = t >= 0.85;
  const arc = (from, to, start, length, height) => {
    const k = clamp((t - start) / length);
    return { x: mix(from.x, to.x, k), y: mix(from.y, to.y, k) - height * 4 * k * (1 - k) };
  };
  const [right, left] = [{ x: 104, y: RIM }, { x: -96, y: RIM }];
  let place = HAND;
  if (t >= 2.75) place = arc({ x: -40, y: RIM }, { x: 0, y: 40 }, 2.75, 0.24, 20);
  // Rolls on the edge, hesitates…
  else if (t >= 2.05) place = { x: mix(-96, -40, smooth((t - 2.05) / 0.7)) + 16 * Math.sin((t - 2.05) * 9), y: RIM - 4 * Math.abs(Math.sin(t * 12)) };
  else if (t >= 1.55) place = arc(right, left, 1.55, 0.5, 90);
  else if (t >= 1) place = arc(HAND, right, 1, 0.55, 150);
  const hits = [1.55, 2.05, 2.99].map((b) => (t > b ? Math.exp(-9 * (t - b)) * Math.sin((t - b) * 50) : 0));
  return {
    pose: !ball && {
      paper: true, ...HAND, py: 130, sx: 1 - 0.55 * crumple, sy: 1 - 0.6 * crumple, rot: crumple * tremble(Math.round(h / STEP), 2) * 1.4,
      wave: crumple * 2.2, waveK: 9, wavePhase: h * 40, noLegs: crumple > 0.3, noArms: crumple > 0.3, legsTurn: true, shadow: 0,
      eyes: t > 0.25 ? 'wide' : null, mouth: t > 0.25 ? 'scream' : null, brows: 0,
    },
    ball: ball && t < 2.99 && { ...place, rot: t < 1 ? 0 : t < 2.05 ? hold(t) * 7 : t < 2.75 ? 1.2 * Math.sin((h - 2.05) * 9) : h * 6 },
    bin: { rot: 0.05 * (hits[0] - hits[1]), sy: 1 + 0.07 * hits[2] },
  };
}
