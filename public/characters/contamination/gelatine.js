// The contamination mode, made of jelly. See stage.js.
import * as jelly from '../styles/gelatine.js';
import { FREEZER, paint, say, spore } from './props.js';
import { FX, HEAD, between, freezer, night, place, plus, pulse, settled } from './stage.js';
import { INK, MOULD, drawPuppet } from '../puppet.js';
import { TAU, clamp, elastic, key, mix, smooth } from '../shapes.js';

export default {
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
