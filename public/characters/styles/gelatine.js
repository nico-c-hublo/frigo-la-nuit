// Kept for later: everybody is made of jelly.
import { drawDead, drawPuppet } from '../puppet.js';
import { TAU, clamp, footAt, fract, key, mix, rad, smooth } from '../shapes.js';

export const name = 'Gélatine';

const blend = (a, b, k) => Object.fromEntries(Object.keys(b).map((n) => [n, mix(a[n] ?? 0, b[n], k)]));

/** Rest and run, one melting into the other. */
export function live(s) {
  const { food, go, t } = s;
  const c = (s.dist / 46) * TAU;
  const [al, ar, ay] = food.arms;
  const [ll, lr] = food.legs;
  const contact = Math.cos(2 * c); // 1 when a foot lands
  const breath = Math.sin(t * 3.2);
  // Now and then, someone seems to poke them.
  const poke = (t + s.seed * 1.7) % 5.5;
  const boing = (1 - go) * Math.exp(-4.5 * poke) * Math.sin(poke * 24);
  const narrow = 1 - Math.abs(s.turn);
  const sy = 1 + s.squash - go * 0.15 * contact + (1 - go) * 0.025 * breath + narrow * 0.22 + boing * 0.12;
  const swing = Math.sin(c);
  const feet = [footAt(s.dist / 46, 34, 34), footAt(s.dist / 46 + 0.5, 34, 34)];
  return {
    flip: Math.sign(s.turn || 1) * Math.max(0.3, Math.abs(s.turn)),
    y: -go * 17 * (0.5 - 0.5 * contact),
    sy, sx: 1 / Math.max(0.55, sy) ** 0.9,
    bend: s.bend * 1.4 + go * (0.13 + 0.1 * Math.sin(2 * c - 0.9)) + (1 - go) * 0.045 * Math.sin(t * 1.6),
    wave: go * 0.28 + boing * 0.8, waveK: 4.5, wavePhase: 2 * c + boing,
    top: { rot: -s.bend * 0.5 - go * (0.12 + 0.24 * Math.sin(2 * c - 1.7)) + (1 - go) * 0.05 * Math.sin(t * 1.6 - 0.8), bend: -s.bend * 1.6 - go * 0.22 * Math.sin(2 * c - 2.4), sy: 1 + s.squash * 1.3 },
    lid: Math.max(0, go * 0.22 * (0.5 - 0.5 * contact) + s.squash * 0.8), slosh: -s.bend * 2 - go * 0.2 * swing,
    roe: [0, 1, 2].map((i) => -go * 9 * Math.max(0, Math.sin(2 * c - 0.6 - i * 0.5)) - Math.max(0, boing) * 14),
    legs: feet.map((f, i) => ({ ...blend({ x: (i ? lr : ll) - 100 }, { x: f.x + (i ? 9 : -9), y: f.y, rot: f.rot, bend: 0.3 }, go), side: i })),
    arms: [
      { x: al - 115 - go * 12, y: ay + 28 - go * (18 + 26 * swing), bend: 0.28 + go * 0.25 * swing + 0.06 * breath },
      { x: ar - 85 + go * 10, y: ay + 28 - go * (18 - 26 * swing), bend: 0.28 - go * 0.25 * swing + 0.06 * breath },
    ],
    look: [2 + go * 2 + (1 - go) * 2.5 * Math.sin(t * 0.8), 1], blink: s.blink,
  };
}

/** Swallows, chews, spits. `reach` goes from 0 to 1, up to the victim. */
export function strike(food, t) {
  const crouch = key(t, [[0, 0], [0.13, 1], [0.2, 0]]);
  const leap = key(t, [[0.14, 0], [0.25, 1], [0.36, 0]]);
  const full = key(t, [[0.26, 0], [0.32, 1], [0.62, 1], [0.68, 0]]);
  const spit = key(t, [[0.61, 0], [0.67, 1], [0.76, 0]]);
  const chew = full * Math.sin(t * 46);
  const sy = 1 - 0.36 * crouch + 0.34 * leap + full * (0.08 + 0.13 * chew) - spit * 0.12;
  return {
    reach: key(t, [[0.13, 0], [0.26, 0.78], [0.66, 0.62], [0.9, 0]]),
    y: -46 * leap * (1 - full), sy, sx: (1 + 0.3 * crouch - 0.1 * leap + full * (0.3 - 0.16 * chew)) * 1,
    bend: -0.35 * crouch + 0.55 * leap + 0.55 * spit - 0.12 * full, bulge: full * (0.32 + 0.2 * chew),
    wave: full * 0.5, wavePhase: t * 40, waveK: 5,
    gape: Math.max(key(t, [[0.12, 0], [0.22, 1], [0.27, 1], [0.32, 0]]), spit * 0.6),
    mould: key(t, [[0, 0], [0.1, 1.15], [0.16, 1], [0.8, 1], [0.92, 0]]),
    eyes: full > 0.5 ? 'happy' : null, mouth: full > 0.5 ? 'flat' : null, brows: full > 0.5 ? 0 : null,
    top: { rot: -0.5 * leap + 0.3 * spit, bend: 0.3 * chew * full },
    lid: leap * 0.7, roe: [-26 * leap, -34 * leap, -22 * leap],
    arms: leap > 0.2 ? [{ x: -30, y: food.arms[2] - 60 }, { x: 96, y: food.arms[2] - 46 }] : null,
    legs: leap > 0.2 ? [{ x: -34, y: -26 * leap, rot: 0.8, bend: 0.3 }, { x: -6, y: -34 * leap, rot: 0.5, bend: 0.3 }] : null,
  };
}

/** The victim, seen from its own place: `side` is where the attacker stands. */
export function fall(ctx, food, t, { side = -1, gap = 170 } = {}) {
  if (t < 0.29) {
    const k = clamp((t - 0.22) / 0.07); // sucked in
    drawPuppet(ctx, food, {
      flip: 1, x: side * gap * 0.2 * k, y: -34 * k, sx: 1 - 0.6 * k, sy: 1 + 0.18 * Math.sin(t * 60) * (1 - k) * clamp(t * 8) - 0.5 * k, bend: side * 0.5 * k,
      eyes: t > 0.08 ? 'wide' : null, mouth: t > 0.08 ? 'scream' : null, look: [side * 5, 0], shadow: 1 - k,
      arms: t > 0.1 ? [{ x: -76, y: food.arms[2] - 40 }, { x: 76, y: food.arms[2] - 40 }] : null,
    });
    return;
  }
  if (t < 0.66) return;
  const k = clamp((t - 0.66) / 0.17);
  const landed = t - 0.83;
  const wobble = landed > 0 ? Math.exp(-3.4 * landed) * Math.cos(landed * 24) : 0;
  drawDead(ctx, food, {
    x: side * gap * 0.55 * (1 - k), y: -150 * k * (1 - k) - 52 * (1 - k), rot: rad(side * -210 * (1 - k)),
    sx: mix(0.45, 1, k) + 0.24 * wobble, sy: mix(0.45, 1, k) - 0.36 * wobble, wave: wobble * 1.4, phase: landed * 30,
  });
}

/** A jellyfish: it squeezes to go up, spreads to come down. */
export function ghost(food, t) {
  const u = fract(t / 1.7);
  const push = key(u, [[0, 0], [0.22, 1], [0.6, 0.1], [1, 0]]);
  const lift = key(u, [[0, 0], [0.4, 1], [1, 0]]);
  const [, , ay] = food.arms;
  const trail = 26 * push - 8;
  return {
    ghost: true, tail: { kind: 'jelly', t }, y: -14 - 34 * lift, sx: 1.12 - 0.3 * push, sy: 0.93 + 0.22 * push,
    bend: 0.1 * Math.sin(t * 1.3), wave: 0.35, wavePhase: t * 5, waveK: 5,
    top: { bend: 0.3 * Math.sin(t * 3), sy: 1 + 0.15 * push }, lid: 0.15 + 0.2 * push, roe: [-8 * lift, -14 * lift, -20 * lift],
    arms: [{ x: food.arms[0] - 122, y: ay + trail, bend: 0.4 }, { x: food.arms[1] - 78, y: ay + trail, bend: 0.4 }],
    look: [2 * Math.sin(t), -3], mouth: 'o', brows: 0,
  };
}

/** Falls on the edge, bounces, gets sucked in; then the bin burps. */
export function bin(t) {
  const hit = t - 0.5;
  const squash = hit > 0 && hit < 0.16 ? Math.sin((hit / 0.16) * Math.PI) : 0;
  const y = t < 0.5 ? mix(-430, -190, (t / 0.5) ** 2) : t < 0.66 ? -190 + 12 * squash : t < 1.3 ? -190 - 150 * (1 - ((t - 0.98) / 0.32) ** 2) : mix(-190, 60, clamp((t - 1.3) / 0.2) ** 0.8);
  const gulp = t > 1.3 ? clamp((t - 1.3) / 0.12) : 0;
  const swallow = t - 1.5;
  const wob = swallow > 0 ? Math.exp(-3.6 * swallow) * Math.cos(swallow * 20) : 0;
  const burp = t > 2.35 ? Math.exp(-5 * (t - 2.35)) * Math.sin((t - 2.35) * 26) : 0;
  return {
    pose: t < 1.52 && {
      y, x: t < 0.66 ? -58 : mix(-58, 0, clamp((t - 0.66) / 0.6)), rot: TAU * smooth((t - 0.68) / 0.56),
      py: 120, sy: 1 + 0.16 * clamp(t * 3) - 0.62 * squash + 0.4 * gulp, sx: 1 - 0.1 * clamp(t * 3) + 0.62 * squash - 0.52 * gulp,
      eyes: squash > 0.3 ? 'shut' : 'wide', mouth: 'scream', shadow: 0, bend: 0.2 * Math.sin(t * 12),
      arms: [{ x: -70, y: 40 + 20 * Math.sin(t * 20) }, { x: 70, y: 40 - 20 * Math.sin(t * 20) }],
      legs: [{ x: -28, y: -6 + 12 * Math.sin(t * 24), rot: 0.4, bend: 0.3 }, { x: 28, y: -6 - 12 * Math.sin(t * 24), rot: -0.4, bend: 0.3 }], legsTurn: true,
    },
    bin: { sx: 1 + 0.12 * squash + 0.2 * wob + 0.1 * burp, sy: 1 - 0.1 * squash - 0.24 * wob - 0.16 * burp },
    bubble: t > 2.38 ? t - 2.38 : null,
  };
}
