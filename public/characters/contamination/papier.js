// The contamination mode, cut out of paper. See stage.js.
import * as cards from '../styles/papier.js';
import { FREEZER, fish, flake, freezerBack, freezerDoor, paint, say, scissors } from './props.js';
import { CONTACT_S, FX, between, night, place, plus, settled } from './stage.js';
import { INK, MOULD, drawCostume, drawPuppet } from '../puppet.js';
import { TAU, clamp, elastic, key, mix, noise, out, smooth } from '../shapes.js';

const STEP = 1 / 12;
const hold = (t) => Math.floor(t / STEP + 1e-6) * STEP;
const sheet = document.createElement('canvas');
const HIP = [138, 174]; // where the fish is taped

export default {
  /** An April fish on the end of its stick, taped on the victim. */
  spread(ctx, food, victim, { u, after, a, b, t }) {
    const h = hold(t);
    const side = Math.sign(b.x - a.x) || 1;
    const [start, end] = [{ x: a.x + side * 20, y: a.y - 290 }, { x: b.x + HIP[0] - 100, y: b.y + HIP[1] - 229 }];
    const over = { x: b.x - side * 20, y: b.y - 285 };
    const k = hold(u * CONTACT_S) / CONTACT_S;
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
