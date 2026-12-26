// The contamination mode, to each its own gait. See stage.js.
import * as gaits from '../styles/demarche.js';
import { FREEZER, critter, ice, paint, say, shards } from './props.js';
import { FX, HEAD, between, freezer, night, place, plus, pulse, settled } from './stage.js';
import { INK, MOULD, drawPuppet } from '../puppet.js';
import { TAU, clamp, elastic, fract, key, mix, noise, smooth } from '../shapes.js';

const NAP = (t) => t % 5 > 1.1;
export default {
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
