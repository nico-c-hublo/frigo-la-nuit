// The contamination mode, in the three styles. Its rules come from docs/ameliorations.md. What matters here is who may see what:
// `spread` and `marked` are for the source alone, `learn` and `turn` for the victim alone, `freeze` is for everybody.
import * as jelly from './characters/styles/gelatine.js';
import * as gaits from './characters/styles/demarche.js';
import * as cards from './characters/styles/papier.js';
import { FREEZER, critter, fish, flake, freezerBack, freezerDoor, ice, paint, say, scissors, shards, spore } from './props.js';
import { INK, MOULD, drawCostume, drawPuppet } from './characters/puppet.js';
import { TAU, clamp, elastic, fract, key, mix, noise, out, rad, smooth } from './characters/shapes.js';

export const CONTACT = 3; // seconds to stay close: contactMs in the prototype
export const LEARN = 2.9;
export const TURN = 3.2;
export const FREEZE = 7.4;
/** How dark it is while someone is in the freezer: the same night in the three styles. */
export const night = (t) => key(t, [[1.9, 0], [2.5, 1], [3.5, 1], [4, 0]]);

const HEAD = { carotte: [72, 66], oeuf: [100, 38], lait: [88, 44], tomate: [62, 76], fromage: [124, 62], aubergine: [80, 68], brocoli: [82, 40], yaourt: [86, 78], maki: [62, 76], chocolat: [78, 34] };
/** `base`: how this character moves, whatever style that comes from, so that the styles can be mixed. */
const settled = (food, base) => ({ x: 0, y: 0, sx: 1, sy: 1, wave: 0, wavePhase: 0, look: [2, 1], ...base, arms: base.arms ?? [{ x: food.arms[0] - 115, y: food.arms[2] + 28 }, { x: food.arms[1] - 85, y: food.arms[2] + 28 }] });
const between = (a, b, k) => ({ x: mix(a.x, b.x, k), y: mix(a.y, b.y, k) });
const pulse = (t, length) => key(t, [[0, 0], [length * 0.25, 1], [length, 0]]);
/** Adds a drawing to those the pose already has. */
const plus = (pose, more) => ({ ...pose, over(ctx, warp) { pose.over?.(ctx, warp); more(ctx, warp); } });
const place = (warp, x, y) => { warp(x, y); return [out[0], out[1]]; };

/** The freezer and whoever is inside, from back to front. `inside(ctx)` is drawn between the back and the door. */
const FX = 176;
function freezer(ctx, t, { open, frost, inside, outside }) {
  const cold = night(t) * 0.012 * Math.sin(t * 70);
  const slam = [1.62, 1.95].reduce((sum, b) => sum + (t > b ? Math.exp(-9 * (t - b)) * Math.sin((t - b) * 42) : 0), 0);
  const shake = { rot: cold, sy: 1 - 0.035 * slam, sx: 1 + 0.02 * slam };
  freezerBack(ctx, 100 + FX, shake);
  if (inside) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(100 + FX - FREEZER.w / 2 - 700, -400, 700 + FREEZER.w - 26, 700);
    ctx.clip();
    inside();
    ctx.restore();
  }
  freezerDoor(ctx, 100 + FX, open, { ...shake, frost });
  outside?.();
  const dark = night(t);
  for (let i = 0; i < 7; i++) {
    const u = fract(t * 0.32 + noise(i + 3));
    flake(ctx, 100 + FX - 170 + 340 * noise(i + 12) + 14 * Math.sin(t * 2 + i), -170 + 380 * u, (8 + 7 * noise(i)) * dark * Math.sin(u * Math.PI), t + i, '#FFFFFF', 3.5);
  }
}

// --- Jelly

export const gelatine = {
  /** A bubble of spores blown from one to the other. `u`: how much of the contact is done, `after`: seconds since the end. */
  spread(ctx, food, victim, { u, after, a, b, t }) {
    const [hx, hy] = HEAD[victim.id];
    const from = { x: a.x + 30 * Math.sign(b.x - a.x || 1), y: a.y - 96 };
    const to = { x: b.x + hx - 100, y: b.y + hy - 250 };
    if (after <= 0) {
      const k = smooth((u - 0.16) / 0.84);
      const p = between(from, to, k);
      spore(ctx, p.x + 10 * Math.sin(t * 2.3), p.y - 74 * Math.sin(k * Math.PI) + 9 * Math.sin(t * 3.1), 30 * elastic(u / 0.3, 2), t);
      return;
    }
    if (after > 0.55) return;
    for (let i = 0; i < 9; i++) {
      const angle = (i / 9) * TAU;
      const d = 26 + 74 * smooth(after / 0.5);
      ctx.beginPath();
      ctx.arc(to.x + d * Math.cos(angle), to.y + 16 + d * 0.7 * Math.sin(angle) + 90 * after * after, 8 * (1 - after / 0.55), 0, TAU);
      paint(ctx, MOULD.edge, INK, 3.5);
    }
    say(ctx, 'plop', to.x + 62, to.y - 24, 52, 0.12, elastic(after / 0.3) * (1 - smooth((after - 0.36) / 0.18)));
  },
  marked: (s, k = 1, base = jelly.live(s)) => ({ ...base, mould: 0.5 * Math.min(1, elastic(k)) }),
  /** Three hiccups, and a spot comes out. The legs are free: one can learn it while running. */
  learn(s, t, own = jelly.live(s)) {
    const base = settled(s.food, own);
    const hics = [0.25, 0.85, 1.45];
    const hic = Math.max(...hics.map((h, i) => pulse(t - h, 0.3) * (0.7 + 0.2 * i)));
    const ring = hics.reduce((sum, h) => sum + (t > h + 0.1 ? Math.exp(-5 * (t - h - 0.1)) * Math.sin((t - h) * 34) : 0), 0);
    const hide = smooth((t - 1.95) / 0.18) * (1 - smooth((t - 2.7) / 0.2)) * (1 - s.go);
    const [px, py] = s.food.patches[1];
    return plus({
      ...base, y: base.y - 34 * hic, sy: base.sy * (1 + 0.26 * hic + 0.07 * ring), sx: base.sx * (1 - 0.15 * hic - 0.05 * ring), wave: base.wave + 0.7 * ring, wavePhase: base.wavePhase + t * 20,
      gape: 0.42 * hic, mould: t < 1.5 ? 0 : 0.5 * Math.min(1, elastic((t - 1.5) / 0.5)),
      eyes: hic > 0.25 || (t > 1.5 && t < 2) ? 'wide' : null, mouth: t > 0.5 && t < 2.8 ? 'worried' : null, brows: t > 0.3 ? 1 : null,
      look: t > 1.95 && t < 2.8 ? [6 * Math.sin((t - 1.95) * 9), 0] : t > 1.5 ? [-4, 5] : base.look,
      arms: hide > 0 ? [{ x: mix(base.arms[0].x, px - 100, hide), y: mix(base.arms[0].y, py, hide), bend: 0.5 }, base.arms[1]] : base.arms,
    }, (ctx, warp) => {
      hics.forEach((h, i) => {
        const u = (t - h - 0.06) / 0.8;
        if (u <= 0 || u >= 1) return;
        const [x, y] = place(warp, s.food.face[0] + 26, s.food.face[1] + 22);
        spore(ctx, x + 60 * smooth(u) + 8 * Math.sin(u * 9), y - 110 * u, (11 + 5 * i) * Math.min(1, u * 6) * (u > 0.92 ? 1.3 : 1), t);
      });
      if (hic > 0.05) say(ctx, 'hic !', 178, 34, 50, 0.16, hic);
    });
  },
  /** Melts, and what stands up again is mouldy. */
  turn(food, t) {
    const melt = key(t, [[0.35, 0], [1, 1], [1.45, 1], [1.62, 0]]);
    const up = t - 1.62;
    const boing = up > 0 ? Math.exp(-3.6 * up) * Math.cos(up * 19) : 0;
    const shiver = t < 0.4 ? Math.sin(t * 70) * smooth(t / 0.3) : 0;
    const flat = melt > 0.55;
    const evil = up > 0.55;
    return {
      x: 4 * shiver, sy: 1 - 0.68 * melt + 0.42 * boing, sx: 1 + 0.72 * melt - 0.3 * boing, y: 27 * melt - 40 * Math.max(0, boing) * (up < 0.2 ? 1 : 0),
      wave: 0.9 * melt + 0.8 * Math.abs(boing), waveK: 6, wavePhase: t * 15, bulge: -0.35 * melt,
      mould: t < 0.95 ? 0 : t < 1.5 ? 0.5 * smooth((t - 0.95) / 0.5) : Math.min(1.12, 0.5 + 0.6 * smooth((t - 1.5) / 0.15) + 0.1 * boing),
      eyes: melt > 0.3 && t < 1.6 ? 'wide' : null, mouth: t < 1.5 ? 'worried' : null, brows: t < 1.5 ? 1 : null, look: t < 1.5 ? [0, -3] : [3, 0],
      noLegs: flat, noArms: flat, shadow: 1 + 0.5 * melt, top: { rot: 0.5 * melt + 0.4 * boing, dy: 0 }, lid: 0.4 * melt + 0.5 * Math.max(0, boing), roe: [-14 * boing, -20 * boing, -12 * boing],
      arms: evil ? [{ x: -84, y: food.arms[2] - 36 + 6 * Math.sin(t * 13), bend: 0.35 }, { x: 84, y: food.arms[2] - 36 - 6 * Math.sin(t * 13), bend: 0.35 }] : null,
    };
  },
  /** Comes out as a cube, and takes a while to remember its shape. */
  freeze(ctx, food, t) {
    const open = key(t, [[0, 1], [1.42, 1], [1.62, 0], [3.95, 0], [4.15, 1], [7, 1], [7.3, 1]]);
    const hop = clamp((t - 0.55) / 0.75);
    const leap = clamp((t - 4.3) / 0.5);
    const landed = t - 4.8;
    const cube = t < 2 ? 0 : key(t, [[2, 0], [3.2, 1], [5.9, 1], [5.98, 0]]);
    const freed = t - 5.95;
    const boing = freed > 0 ? Math.exp(-2.6 * freed) * Math.cos(freed * 20) : 0;
    const inBox = t >= 1.3 && t < 4.3;
    const [HOME, SHELF] = [-250, -FREEZER.floor];
    const x = t < 0.55 ? HOME : t < 1.3 ? mix(HOME, FX, hop) : t < 4.3 ? FX : mix(FX, HOME + 40, leap);
    const y = 27 * smooth((cube - 0.3) / 0.4) + (t < 1.3 ? SHELF * hop - 150 * 4 * hop * (1 - hop) * 0.55 : t < 4.3 ? SHELF : SHELF * (1 - leap) - 330 * leap * (1 - leap));
    const crouch = key(t, [[0.3, 0], [0.48, 1], [0.58, 0]]);
    const knock = landed > 0 && landed < 0.5 ? Math.exp(-7 * landed) * Math.sin(landed * 34) : 0;
    const shiver = t > 1.5 && t < 5.9 ? Math.sin(t * 64) * 2.2 : 0;
    const body = () => drawPuppet(ctx, food, {
      x: x + shiver, y, cube, sy: 1 - 0.3 * crouch + 0.3 * boing + (t < 1.3 ? 0.16 * Math.sin(hop * Math.PI) : 0), sx: 1 + 0.25 * crouch - 0.24 * boing,
      rot: t > 4.3 ? (leap < 1 ? -TAU * leap : 0) + 0.16 * knock : 0, px: 100, py: leap > 0 && leap < 1 ? 120 : 190, legsTurn: true, shadow: inBox ? 0 : 1 - 0.5 * Math.sin((t < 2 ? hop : leap) * Math.PI),
      wave: 0.9 * Math.abs(boing), wavePhase: t * 24, noLegs: cube > 0.6, noArms: cube > 0.6,
      eyes: t > 1.4 && t < 4 ? 'shut' : landed > 0 && cube > 0.5 ? 'wide' : freed > 0.3 ? 'happy' : null, mouth: cube > 0.3 || (t > 0.2 && t < 1.4) ? 'worried' : freed > 0 ? 'grin' : null, brows: t < 6 ? 1 : 0,
      look: t < 0.55 ? [6, 0] : landed > 0.3 && cube > 0.5 ? [5 * Math.sin((t - 5.1) * 7), 3] : [3, 0],
      over(c) {
        if (cube < 0.6) return;
        c.save();
        c.translate(x + shiver, y);
        c.translate(100, leap > 0 && leap < 1 ? 120 : 190);
        c.rotate(t > 4.3 ? (leap < 1 ? -TAU * leap : 0) + 0.16 * knock : 0);
        c.translate(-100, leap > 0 && leap < 1 ? -120 : -190);
        c.beginPath();
        c.moveTo(42, 98); c.lineTo(42, 66); c.lineTo(72, 66);
        c.moveTo(148, 178); c.lineTo(158, 178); c.lineTo(158, 160);
        paint(c, null, 'rgb(255 255 255 / 0.85)', 8);
        c.restore();
      },
    });
    freezer(ctx, t, { open, frost: night(t), inside: t < 4.5 ? body : null, outside: () => {
      if (t >= 4.5) body();
      if (landed > 0 && landed < 0.45) say(ctx, 'toc !', 100 + HOME + 40, -4, 62, -0.1, elastic(landed / 0.25) * (1 - smooth((landed - 0.3) / 0.14)));
      if (freed > 0 && freed < 0.6) say(ctx, 'boing !', 100 + HOME + 60, -10, 66, 0.1, elastic(freed / 0.3) * (1 - smooth((freed - 0.44) / 0.14)));
    } });
  },
};

// --- To each its own gait

const NAP = (t) => t % 5 > 1.1;
export const demarche = {
  /** A very small mould crosses on tiptoe, in three dashes, and climbs on the head. */
  spread(ctx, food, victim, { u, after, a, b, t }) {
    const side = Math.sign(b.x - a.x) || 1;
    const [ax, ay] = HEAD[food.id];
    const [bx, by] = HEAD[victim.id];
    const [start, end] = [{ x: a.x + ax - 100, y: a.y + ay - 220 }, { x: b.x + bx - 100, y: b.y + by - 216 }];
    const [left, right] = [{ x: a.x + side * 62, y: a.y + 4 }, { x: b.x - side * 66, y: b.y + 4 }];
    const jump = (from, to, k, height) => { const p = between(from, to, k); return { x: p.x, y: p.y - height * 4 * k * (1 - k) }; };
    if (after > 0) return critter(ctx, end.x, end.y, { squash: 0.5 * Math.exp(-7 * after) * Math.cos(after * 24), sleep: after > 0.6 });
    if (u < 0.16) return critter(ctx, ...Object.values(jump(start, left, clamp((u - 0.03) / 0.13), 26)), { r: 25 * smooth(u / 0.04), look: [side, 0] });
    if (u < 0.8) {
      const v = ((u - 0.16) / 0.64) * 3;
      const dash = Math.floor(v) + smooth(fract(v) / 0.6);
      const paused = fract(v) > 0.6;
      const p = between(left, right, dash / 3);
      // Between two dashes, it stops and pretends to be a crumb.
      return critter(ctx, p.x, p.y, { walk: paused ? null : t * 5, squash: paused ? 0.55 : 0, look: paused ? [Math.sin(t * 13) > 0 ? 1 : -1, -0.6] : [side, 0], rot: paused ? 0 : 0.12 * side });
    }
    const p = jump(right, end, smooth((u - 0.82) / 0.18), 34);
    critter(ctx, p.x, p.y, { squash: u < 0.82 ? 0.6 : -0.3, look: [side, -1] });
  },
  /** On the screen of the source, it stays there, half asleep. */
  marked: (s, k, base = gaits.live(s)) => plus(base, (ctx, warp) => critter(ctx, ...place(warp, HEAD[s.food.id][0], HEAD[s.food.id][1] + 4), { r: 23, sleep: NAP(s.t + s.seed), look: [Math.sin(s.t * 2), 0], squash: 0.12 * Math.sin(s.t * 3) })),
  /** A tuft grows on the head. Pulled out, it comes back, bigger. */
  learn(s, t, own = gaits.live(s)) {
    const { food, go } = s;
    const base = settled(food, own);
    const [hx, hy] = HEAD[food.id];
    const first = elastic((t - 0.15) / 0.45, 2) * (t < 1.2 ? 1 : 0);
    const second = elastic((t - 1.75) / 0.5, 2);
    const reach = key(t, [[0.75, 0], [1, 1], [1.2, 1], [1.4, 0]]);
    const tug = t > 1 && t < 1.2 ? (t - 1) / 0.2 : 0;
    const tuft = (ctx, x, y, k, blades, lean = 0) => {
      for (let i = 0; i < blades; i++) {
        const a = (i - (blades - 1) / 2) * 0.42 + lean + 0.09 * Math.sin(t * 7 + i);
        const l = (34 + 9 * noise(i + 2)) * k;
        const [ex, ey] = [x + l * Math.sin(a) * 1.15, y - l * Math.cos(a)];
        for (const [colour, width] of [[INK, 14], [MOULD.edge, 6]]) {
          ctx.beginPath();
          ctx.moveTo(x + (i - (blades - 1) / 2) * 5, y);
          ctx.quadraticCurveTo(x + l * 0.2 * Math.sin(a), y - l * 0.6, ex, ey);
          paint(ctx, null, colour, width);
        }
        ctx.beginPath();
        ctx.arc(ex, ey, 7.5 * Math.min(1.25, k), 0, TAU);
        paint(ctx, MOULD.skin, INK, 4.5);
      }
    };
    const calm = t > 1.25 && t < 1.7;
    const whistle = t > 2.15;
    return plus({
      ...base, y: base.y - 16 * pulse(t - 1.75, 0.35),
      eyes: (t > 0.25 && t < 0.7) || (t > 1.78 && t < 2.15) ? 'wide' : calm ? 'happy' : null, look: t < 1.2 || (t > 1.75 && !whistle) ? [clamp((hx - 100) / 8, -5, 5), -6] : whistle ? [7, -2] : [2, 1],
      mouth: calm ? 'smile' : t > 0.25 ? 'o' : null, brows: t > 0.25 && !calm ? 1 : 0, blink: 0, lids: 0,
      arms: reach > 0 && go < 0.5 ? [{ x: mix(food.arms[0] - 115, hx - 104, reach), y: mix(food.arms[2] + 28, hy - 14 - 34 * tug, reach), bend: 0.45 }, { x: food.arms[1] - 85, y: food.arms[2] + 28 }] : base.arms,
    }, (ctx, warp) => {
      const [x, y] = place(warp, hx, hy + 2);
      if (first > 0.02) tuft(ctx, x, y, first * (1 + 0.5 * tug), 1);
      if (t > 1.2 && t < 1.9) { // the pulled one flies away
        const u = t - 1.2;
        ctx.save();
        ctx.translate(x - 120 * u, y - 40 - 260 * u + 560 * u * u);
        ctx.rotate(-9 * u);
        tuft(ctx, 0, 0, 1, 1);
        ctx.restore();
      }
      if (t > 1.75) tuft(ctx, x, y, second * 1.25, 5);
    });
  },
  /** Ah… ah… and what sneezes is no longer the same. Then it tries out its laugh. */
  turn(food, t) {
    const breaths = [0.15, 0.6, 1.05];
    const inhale = breaths.reduce((m, b, i) => Math.max(m, key(t, [[b, 0], [b + 0.22, 1], [b + 0.4, i === 2 ? 1 : 0.35]]) * (0.4 + 0.3 * i) * (t < 1.48 ? 1 : 0)), 0);
    const blow = key(t, [[1.46, 0], [1.53, 1], [1.72, 0.85], [2, 0]]);
    const laugh = t > 2.25 ? Math.abs(Math.sin((t - 2.25) * 15)) : 0;
    const bad = t > 1.5;
    const said = (text, from, to, size, x, y, rot) => (ctx) => t > from && t < to && say(ctx, text, x, y, size, rot, elastic((t - from) / 0.25) * (1 - smooth((t - to + 0.12) / 0.12)));
    const words = [said('ah…', 0.2, 0.56, 46, 176, 40, 0.1), said('ah…', 0.65, 1.02, 58, 20, 24, -0.12), said('AH…', 1.1, 1.47, 72, 178, 14, 0.12), said('TCHOUM !', 1.5, 2.15, 88, 132, -22, -0.06), said('mouah', 2.3, 2.75, 52, 12, 12, -0.16), said('ha ha', 2.6, 3.15, 56, 186, 6, 0.14)];
    return {
      rot: -0.42 * inhale + 0.62 * blow, x: -34 * blow, y: -8 * laugh, sy: 1 + 0.2 * inhale - 0.2 * blow + 0.07 * laugh, sx: 1 + 0.08 * inhale + 0.12 * blow, bulge: 0.35 * inhale,
      eyes: inhale > 0.25 || blow > 0.4 ? 'shut' : laugh > 0 && t > 2.4 ? 'happy' : null, gape: blow > 0.1 ? 0.75 * blow : inhale > 0.25 ? 0.14 + 0.22 * inhale : laugh * 0.35, brows: bad ? null : 1,
      top: { rot: -0.5 * inhale + 0.9 * blow }, lid: 0.6 * inhale + 0.9 * blow, roe: [-30 * blow, -44 * blow, -26 * blow], blink: 0,
      mould: t < 1.5 ? 0 : 1.1 * elastic((t - 1.5) / 0.6),
      arms: inhale > 0.1 ? [{ x: -78, y: food.arms[2] - 10, bend: 0.3 }, { x: 78, y: food.arms[2] - 10, bend: 0.3 }] : blow > 0.1 ? [{ x: -96, y: food.arms[2] - 26, bend: 0.1 }, { x: -20, y: food.arms[2] + 34, bend: 0.1 }]
        : t > 2.2 ? [{ x: -78, y: food.arms[2] - 40 - 8 * laugh, bend: 0.4 }, { x: 78, y: food.arms[2] - 40 - 8 * laugh, bend: 0.4 }] : null,
      over(ctx) {
        const u = t - 1.5;
        if (u > 0 && u < 0.9) {
          for (let i = 0; i < 16; i++) {
            const [a, v] = [-0.5 + 1.1 * noise(i + 3), 260 + 420 * noise(i + 40)];
            const d = v * (1 - Math.exp(-3.4 * u)) / 2.2;
            ctx.beginPath();
            ctx.arc(150 + d * Math.cos(a), food.face[1] + 34 + d * Math.sin(a) + 60 * u * u, (7 + 10 * noise(i + 9)) * (1 - u / 0.9), 0, TAU);
            paint(ctx, i % 3 ? MOULD.edge : MOULD.skin, INK, 4);
          }
        }
        for (const word of words) word(ctx);
      },
    };
  },
  /** Set in ice, slid like a curling stone; in the morning it cracks, and shakes itself dry. */
  freeze(ctx, food, t) {
    const open = key(t, [[0, 1], [1.74, 1], [1.95, 0], [3.95, 0], [4.15, 1], [7.3, 1]]);
    const set = elastic((t - 0.25) / 0.4, 1.6) * (t < 5.55 ? 1 : 0);
    const slide = clamp((t - 0.75) / 0.95);
    const back = clamp((t - 4.25) / 0.75);
    const HOME = -240;
    const x = t < 4.25 ? mix(HOME, FX, 1 - (1 - slide) ** 2.2) : mix(FX, HOME + 40, 1 - (1 - back) ** 2.4);
    const y = -FREEZER.floor * (t < 4.25 ? smooth((slide - 0.42) / 0.12) : 1 - smooth((back - 0.16) / 0.12));
    const cracks = [5.1, 5.27, 5.42].filter((c) => t > c).length;
    const free = t - 5.55;
    const dry = free > 0.2 && free < 0.95 ? Math.sin((free - 0.2) / 0.75 * Math.PI) : 0;
    const speed = t < 1.7 ? (slide > 0 && slide < 1 ? 1 - slide : 0) : back > 0 && back < 1 ? 1 - back : 0;
    const lean = (t < 2 ? -1 : 1) * 0.07 * speed + (cracks && free < 0 ? 0.03 * Math.sin(t * 90) : 0);
    const caught = t > 0.3;
    const body = () => {
      drawPuppet(ctx, food, {
        x, y, rot: lean + 0.24 * dry * Math.sin(t * 52), sx: 1 + 0.08 * dry, shadow: caught && free < 0 ? 0 : 1, legsTurn: true, wave: 0.5 * dry, wavePhase: t * 50, blink: 0,
        eyes: dry > 0 ? 'shut' : free > 0.95 ? 'happy' : caught && (t < 1.9 || t > 4) ? 'wide' : caught ? 'shut' : null, mouth: free > 0.95 ? 'smile' : dry > 0 ? 'flat' : caught ? 'o' : 'worried', brows: free > 0 ? 0 : 1,
        look: free < 0 && t > 2 ? [4 * Math.sin(t * 8), 0] : [4, 0], top: { rot: 0.5 * dry * Math.sin(t * 52 - 1) }, lid: 0.4 * dry,
        arms: free < 0 && caught ? [{ x: -74, y: food.arms[2] - 34, bend: 0.2 }, { x: 74, y: food.arms[2] - 34, bend: 0.2 }] : null,
        over(c) {
          if (!dry) return;
          for (let i = 0; i < 12; i++) {
            const u = fract((free - 0.2) * 2.6 + i / 12);
            const a = (i * 2.4) % TAU;
            c.beginPath();
            c.arc(100 + (70 + 90 * u) * Math.cos(a), 120 + (70 + 80 * u) * Math.sin(a) * 0.8 + 40 * u * u, 7 * (1 - u) * dry, 0, TAU);
            paint(c, '#D8F2FB', INK, 3.5);
          }
        },
      });
      ice(ctx, 100 + x, y, set, cracks, lean);
      if (speed > 0.12) {
        const way = t < 2 ? -1 : 1;
        ctx.beginPath();
        for (const [h, l] of [[40, 70], [100, 110], [160, 60]]) { ctx.moveTo(100 + x + way * 118, 222 - h); ctx.lineTo(100 + x + way * (118 + l * speed), 222 - h); }
        paint(ctx, null, 'rgb(255 255 255 / 0.85)', 7);
      }
    };
    freezer(ctx, t, { open, frost: night(t), inside: t < 4.8 ? body : null, outside: () => {
      if (t >= 4.8) body();
      shards(ctx, 100 + x, free);
      if (free < 0 && cracks) say(ctx, 'crac', 100 + x + 118, -10 - 14 * cracks, 40 + 9 * cracks, 0.14, 1);
    } });
  },
};

// --- Paper

const STEP = 1 / 12;
const hold = (t) => Math.floor(t / STEP + 1e-6) * STEP;
const sheet = document.createElement('canvas');
const HIP = [138, 174]; // where the fish is taped

export const papier = {
  /** An April fish on the end of its stick, taped on the victim. */
  spread(ctx, food, victim, { u, after, a, b, t }) {
    const h = hold(t);
    const side = Math.sign(b.x - a.x) || 1;
    const [start, end] = [{ x: a.x + side * 20, y: a.y - 290 }, { x: b.x + HIP[0] - 100, y: b.y + HIP[1] - 229 }];
    const over = { x: b.x - side * 20, y: b.y - 285 };
    const k = hold(u * CONTACT) / CONTACT;
    const p = after > 0 ? end : k < 0.72 ? between(start, over, smooth(k / 0.72)) : between(over, end, smooth((k - 0.8) / 0.2) ** 2);
    const bob = after > 0 ? 0 : 12 * Math.sin(h * 5) * (k < 0.72 ? 1 : 0);
    if (after < 0.25) {
      ctx.beginPath();
      ctx.moveTo(p.x, p.y + bob);
      ctx.lineTo(p.x + 14 * Math.sin(h * 3), Math.min(a.y, b.y) - 900);
      paint(ctx, null, 'rgb(255 255 255 / 0.85)', 4);
    }
    fish(ctx, p.x, p.y + bob, { rot: after > 0 ? 0.35 + 0.25 * Math.exp(-6 * after) * Math.cos(after * 30) : 0.14 * Math.sin(h * 6) + (k > 0.78 ? 0.9 * side : 0), flap: Math.sin(h * 16), flip: after > 0 ? 1 : side, tape: after > 0.12 ? 1 : 0, size: 0.78 });
    if (after > 0 && after < 0.6) say(ctx, 'clac !', b.x + 100, b.y - 120, 56, 0.12, elastic(after / 0.25) * (1 - smooth((after - 0.42) / 0.14)));
  },
  marked: (s, k, base = cards.live(s)) => plus(base, (ctx, warp) => fish(ctx, ...place(warp, ...HIP), { rot: 0.35 + 0.1 * Math.sin(s.held.t * 5), flap: Math.sin(s.held.t * 7), tape: 1, size: 0.78 })),
  /** Ink comes through the paper. Quick, a plaster. */
  learn(s, t, own = cards.live(s)) {
    const h = hold(t);
    const base = settled(s.food, own);
    const { food } = s;
    const [px, py] = [food.face[0] - 14, Math.min(164, food.face[1] + 56)];
    const soak = clamp((h - 0.2) / 1.1) * 0.72 + 0.28 * clamp((h - 2) / 0.5);
    const press = key(h, [[1.2, 0], [1.42, 1], [1.75, 1], [1.95, 0]]) * (s.go < 0.5 ? 1 : 0);
    const stuck = h >= 1.4;
    const blot = (ctx, x, y, r, seed) => {
      if (r < 2) return;
      ctx.beginPath();
      for (let i = 0; i <= 14; i++) {
        const [a, q] = [((i % 14) / 14) * TAU, r * mix(0.78, 1.16, noise((i % 14) + seed))];
        ctx[i ? 'lineTo' : 'moveTo'](x + q * Math.cos(a), y + q * 0.86 * Math.sin(a));
      }
      paint(ctx, MOULD.skin, MOULD.spot, 5);
    };
    return plus({
      ...base, eyes: h > 0.35 && h < 1.2 ? 'wide' : null, look: h > 0.35 && h < 2 ? [-2, 7] : h >= 2 ? [h % 0.7 < 0.35 ? -6 : 6, 0] : [2, 1], mouth: h > 2 ? 'flat' : h > 0.35 ? 'o' : null, brows: h > 0.35 ? 1 : null,
      arms: press > 0 ? [base.arms[0], { x: mix(base.arms[1].x, px - 92, press), y: mix(base.arms[1].y, py + 8, press), bend: 0 }] : base.arms,
    }, (ctx, warp) => {
      const [x, y] = place(warp, px, py);
      blot(ctx, x, y, 34 * soak, 3);
      if (h >= 2.1) { const [X, Y] = place(warp, food.patches[0][0] - 6, food.patches[0][1] + 6); blot(ctx, X, Y, 20 * clamp((h - 2.1) / 0.45), 20); }
      if (stuck) {
        const k = h < 1.5 ? 1.35 : 1;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(-0.42);
        ctx.scale(k, k);
        for (const [fill, stroke, width] of [['#FFFFFF', '#FFFFFF', 15], ['#F3C79B', INK, 5]]) {
          ctx.beginPath();
          ctx.roundRect(-37, -13, 74, 26, 13);
          paint(ctx, fill, stroke, width);
        }
        ctx.beginPath();
        ctx.roundRect(-13, -13, 26, 26, 2);
        paint(ctx, '#FFE6CC', INK, 3.5);
        ctx.restore();
      }
    });
  },
  /** The mould is a costume for paper dolls, tabs included. */
  turn(food, t) {
    const h = hold(t);
    const worn = h >= 1.42;
    const jolt = worn ? Math.exp(-5 * (h - 1.42)) * Math.cos((h - 1.42) * 26) : 0;
    const pose = Math.floor((h - 1.9) / 0.34);
    const proud = h > 1.9 ? (pose % 2 ? 1 : -1) : 0;
    return {
      paper: true, armWidth: 9, y: -9 + 10 * jolt * (worn ? 1 : 0), rot: 0.06 * jolt + 0.13 * proud, x: 2 * (noise(Math.round(h * 12)) - 0.5),
      look: h < 1.42 ? [0, -7] : [2, 0], eyes: !worn && h > 0.4 ? 'wide' : null, mouth: !worn && h > 0.4 ? 'o' : null, brows: worn ? null : 1, mould: h >= 1.75 ? 1 : 0, noArms: false,
      arms: proud ? [{ x: proud > 0 ? -62 : -84, y: food.arms[2] + (proud > 0 ? 38 : -40), bend: 0 }, { x: proud > 0 ? 84 : 62, y: food.arms[2] + (proud > 0 ? -40 : 38), bend: 0 }] : h > 0.4 && !worn ? [{ x: -80, y: food.arms[2] - 12, bend: 0 }, { x: 80, y: food.arms[2] - 12, bend: 0 }] : null,
      over(ctx) {
        if (h >= 1.75) return;
        const drop = key(h, [[0.3, 0], [1.1, 0.72], [1.2, 0.68], [1.42, 1]]);
        const y = -330 * (1 - drop) - 9;
        if (!worn) {
          ctx.beginPath();
          for (const x of [70, 130]) { ctx.moveTo(x, y + food.face[1] - 30); ctx.lineTo(100 + (x - 100) * 0.4, -700); }
          paint(ctx, null, 'rgb(255 255 255 / 0.85)', 4);
        }
        drawCostume(ctx, food, { y, rot: worn ? 0 : 0.09 * Math.sin(h * 7), tabs: 1 - clamp((h - 1.5) / 0.2) });
      },
    };
  },
  /** Folded, cut into a snowflake, hung in the freezer for the night. In the morning, some holes remain. */
  freeze(ctx, food, t) {
    const h = hold(t);
    const HOME = -190;
    const cutAt = [0.95, 1.2, 1.45];
    const inside = clamp((h - 1.68) / 0.25);
    const outside = clamp((h - 4.25) / 0.3);
    const flying = h < 4.25 ? inside : 1 - outside;
    const X = mix(HOME, FX, flying);
    const lift = -FREEZER.floor * flying - 110 * 4 * flying * (1 - flying);
    const look = { shell: '#D9B382', panel: '#E8CDA4' }; // a freezer cut out of cardboard
    freezerBack(ctx, 100 + FX, look);
    const wedge = (k) => {
      ctx.save();
      ctx.translate(100 + X, 130 + lift);
      ctx.rotate(0.5 * Math.sin(flying * Math.PI));
      ctx.scale(k, 1);
      ctx.beginPath();
      ctx.moveTo(0, 84); ctx.lineTo(-52, -74); ctx.lineTo(0, -90); ctx.lineTo(52, -74);
      ctx.closePath();
      paint(ctx, '#FFFFFF', '#FFFFFF', 22);
      paint(ctx, food.main, INK, 6);
      ctx.beginPath();
      ctx.moveTo(0, 80); ctx.lineTo(0, -88);
      paint(ctx, null, INK, 3);
      ctx.fillStyle = '#FFFFFF';
      const cuts = cutAt.filter((c) => h >= c).length;
      [[-52, -30], [52, -46], [-34, 18]].slice(0, cuts).forEach(([x, y]) => {
        ctx.beginPath();
        ctx.moveTo(x * 1.15, y - 20); ctx.lineTo(x * 0.42, y); ctx.lineTo(x * 1.1, y + 20);
        ctx.closePath();
        paint(ctx, '#FFFFFF', INK, 4);
      });
      ctx.restore();
    };
    const doll = (pose, holes) => {
      const put = (c) => drawPuppet(c, food, { paper: true, armWidth: 9, ...pose });
      if (!holes) { ctx.save(); ctx.translate(X, 0); put(ctx); ctx.restore(); return; }
      // Real holes: one sees through them.
      const SIZE = 2;
      if (!sheet.width || sheet.width !== 360 * SIZE) Object.assign(sheet, { width: 360 * SIZE, height: 360 * SIZE });
      const c = sheet.getContext('2d');
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, sheet.width, sheet.height);
      c.setTransform(SIZE, 0, 0, SIZE, 80 * SIZE, 90 * SIZE);
      put(c);
      const [fx, fy] = food.face;
      const diamond = (x, y, r) => { c.beginPath(); c.moveTo(x, y - r * 1.25); c.lineTo(x + r, y); c.lineTo(x, y + r * 1.25); c.lineTo(x - r, y); c.closePath(); };
      for (const [x, y, r] of [[fx - 25, fy + 52, 11], [fx + 25, fy + 52, 11], [fx, fy + 66, 9], [fx, fy - 36, 9]]) {
        diamond(x, y, r);
        paint(c, null, INK, 9);
        diamond(x, y, r);
        paint(c, null, '#FFFFFF', 4);
        c.globalCompositeOperation = 'destination-out';
        diamond(x, y, r);
        c.fill();
        c.globalCompositeOperation = 'source-over';
      }
      ctx.drawImage(sheet, X - 80, -90, 360, 360);
    };
    const shy = { eyes: 'wide', mouth: 'worried', brows: 1, arms: [{ x: -74, y: food.arms[2] - 36, bend: 0 }, { x: 74, y: food.arms[2] - 36, bend: 0 }] };
    if (h < 0.35) doll({ y: -9, look: [6, 0], ...(h > 0.15 ? shy : {}) });
    else if (h < 0.75) { const k = clamp((h - 0.35) / 0.35); doll({ y: -9 - 30 * k, sx: 1 - 0.55 * k, sy: 1 - 0.25 * k, eyes: 'shut', mouth: 'worried', brows: 1, noArms: true, noLegs: k > 0.4 }); }
    else if (h < 2) {
      wedge(1);
      const cut = cutAt.findIndex((c) => h < c + 0.1);
      if (cut >= 0) {
        const [side, y] = [[-1, 100], [1, 84], [-1, 148]][cut];
        const near = clamp((h - cutAt[cut] + 0.25) / 0.2);
        scissors(ctx, 100 + X + side * (190 - 40 * near), y, Math.abs(Math.sin(h * 13)), side > 0 ? Math.PI : 0);
      }
      for (let i = 0; i < 6; i++) {
        const u = h - cutAt[i % 3] - 0.03 * i;
        if (u < 0 || u > 0.8) continue;
        ctx.save();
        ctx.translate(100 + HOME + (i % 2 ? 60 : -60) + 50 * (noise(i) - 0.5) + 30 * Math.sin(u * 9 + i), Math.min(214, 110 + 210 * u));
        ctx.rotate(u * 7 + i);
        ctx.beginPath();
        ctx.moveTo(-9, 7); ctx.lineTo(0, -10); ctx.lineTo(10, 6);
        ctx.closePath();
        paint(ctx, food.main, '#FFFFFF', 5);
        ctx.restore();
      }
    } else if (h < 4.2) {
      const k = 0.7 * Math.max(0.15, elastic((h - 1.95) / 0.6, 2));
      const [cx, cy] = [100 + FX, 74];
      ctx.beginPath();
      ctx.moveTo(cx, cy - 80);
      ctx.lineTo(cx, -66);
      paint(ctx, null, '#FFFFFF', 4);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(k * Math.cos(0.75 * Math.sin((h - 2) * 1.5)), k);
      const turned = 0.12 * Math.sin(h * 3);
      flake(ctx, 0, 0, 122, TAU / 12 + turned, '#FFFFFF', 48);
      flake(ctx, 0, 0, 122, TAU / 12 + turned, INK, 30);
      flake(ctx, 0, 0, 122, TAU / 12 + turned, food.main, 18);
      ctx.beginPath();
      ctx.arc(0, 0, 45, 0, TAU);
      paint(ctx, food.main, INK, 6);
      ctx.beginPath();
      for (const s of [-1, 1]) { ctx.moveTo(s * 17 - 10, -7); ctx.quadraticCurveTo(s * 17, 4, s * 17 + 10, -7); }
      ctx.moveTo(-13, 17); ctx.quadraticCurveTo(-7, 9, 0, 16); ctx.quadraticCurveTo(7, 23, 13, 16);
      paint(ctx, null, food.id === 'maki' || food.id === 'chocolat' ? '#FFFFFF' : INK, 5.5);
      ctx.restore();
    } else if (h < 4.7) wedge(1);
    else {
      const k = elastic((h - 4.65) / 0.6, 2);
      const look = h < 5.5 ? [4, 0] : h < 6.4 ? [0, 8] : [2, 0];
      doll({ y: -9, sx: 0.4 + 0.6 * k, sy: 0.7 + 0.3 * k, look, eyes: h > 5.5 && h < 6 ? 'wide' : h > 6.6 ? 'happy' : null, mouth: h > 6.6 ? 'smile' : h > 5.5 ? 'o' : null, brows: 0, rot: h > 6.6 ? 0.08 * (Math.floor(h * 4) % 2 ? 1 : -1) : 0 }, true);
    }
    freezerDoor(ctx, 100 + FX, key(h, [[0, 1], [2.05, 1], [2.3, 0], [3.95, 0], [4.15, 1]]), { ...look, frost: 0.6 * night(t) });
  },
};
