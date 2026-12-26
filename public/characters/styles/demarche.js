// The style of the game, « Chacun sa démarche »: the food decides how it moves, and how it ends.
import { INK, drawDead, drawPuppet, widthAt } from '../puppet.js';
import { TAU, clamp, elastic, footAt, fract, key, mix, noise, rad, smooth } from '../shapes.js';

export const name = 'Chacun sa démarche';

const wave = (v) => Math.sin(v * TAU);
const drop = (ctx, x, y, r, colour) => {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  Object.assign(ctx, { fillStyle: colour, strokeStyle: INK, lineWidth: 4 });
  ctx.fill();
  ctx.stroke();
};
const mixed = (rest, run, go) => Object.fromEntries(Object.keys(run).map((n) => [n, mix(rest[n] ?? 0, run[n], go)]));
/** Feet and hands go from their place at rest to their place in motion. */
const feet = ({ food, go }, list) => list.map((f, i) => ({ ...mixed({ x: food.legs[i] - 100, bend: 0 }, f, go), side: i }));
const hands = ({ food, go }, list) => list.map((h, i) => mixed({ x: food.arms[i] - 100 + (i ? 15 : -15), y: food.arms[2] + 28, bend: 0.28 }, h, go));
/** Wobble that dies out after stopping. */
const settle = (s, strength, speed, fade) => (s.moving ? 0 : strength * Math.exp(-fade * s.since) * Math.sin(speed * s.since));

export const WALKS = {
  carotte: {
    title: 'Le ressort', text: 'Saute à pieds joints, un salto tous les quatre bonds.',
    pose(s) {
      const { go, t, food } = s;
      const c = s.dist / 42;
      const u = fract(c);
      const air = clamp((u - 0.16) / 0.68);
      const flying = u > 0.16 && u < 0.84;
      const up = go * 4 * air * (1 - air);
      const crouch = go * (flying ? 0 : Math.cos(((u < 0.5 ? u : u - 1) / 0.16) * (Math.PI / 2)));
      const flip = Math.floor(c) % 4 === 3 ? smooth(air) : 0;
      const y = -up * (flip ? 88 : 56);
      const fan = go * (air - 0.5) * 2 * (flying ? 1 : 0); // the leaves close going up, open like a parachute coming down
      const idle = (1 - go) * Math.max(0, wave(t / 1.4)) ** 3;
      return {
        y: y - idle * 9, rot: go * (0.12 + flip * TAU), py: 130, sy: 1 - 0.3 * crouch + 0.1 * up + s.squash * 0.8, sx: 1 + 0.26 * crouch - 0.06 * up,
        top: { sx: 1 + 0.45 * fan + 0.25 * crouch, sy: 1 - 0.28 * fan - 0.3 * crouch, rot: -0.12 * go - s.bend * 0.6 + 0.06 * Math.sin(t * 2) },
        legsTurn: go > 0.5, legs: feet(s, [{ x: -13, y: -8 * up - 4 * go + (go > 0.5 ? 0 : y), rot: 0.5 * up, bend: 0.15 }, { x: 9, y: -14 * up + (go > 0.5 ? 0 : y), rot: 0.5 * up, bend: 0.15 }]),
        arms: hands(s, [{ x: -70, y: food.arms[2] + 14 - 60 * up, bend: 0.3 }, { x: 68, y: food.arms[2] + 14 - 60 * up, bend: 0.3 }]),
        shadow: 1 - 0.45 * up, eyes: flip > 0.05 && flip < 0.95 ? 'happy' : null,
      };
    },
  },
  oeuf: {
    title: 'Le culbuto', text: 'Bascule d’un bord à l’autre, toujours au bord de la catastrophe.',
    pose(s) {
      const { go, t, food } = s;
      const c = s.dist / 62;
      const rot = go * 0.42 * wave(c) + settle(s, 0.4, 9.5, 1.9) + (1 - go) * 0.05 * Math.sin(t * 1.7);
      const lift = (side) => Math.max(0, side * rot) * 70;
      return {
        rot, x: rot * 62, py: 150, y: 6 * Math.abs(rot), sy: 1 + s.squash * 0.4,
        legs: [{ x: -20 - rot * 40, y: -lift(1), rot: rot * 1.6, bend: 0.2 }, { x: 20 - rot * 40, y: -lift(-1), rot: rot * 1.6, bend: 0.2 }],
        arms: hands({ ...s, go: Math.max(go, Math.exp(-1.6 * s.since)) }, [{ x: -86, y: food.arms[2] - 34 + 30 * wave(c * 3), bend: 0.25 }, { x: 86, y: food.arms[2] - 34 - 30 * wave(c * 3), bend: 0.25 }]),
        eyes: go > 0.5 || s.since < 1.1 ? 'wide' : null, look: [-rot * 14 + 1, 2], blink: s.blink, mouth: go > 0.5 ? 'scream' : 'o',
      };
    },
  },
  lait: {
    title: 'Le déménageur', text: 'Avance coin après coin, comme un frigo qu’on pousse. Le lait suit en retard.',
    pose(s) {
      const { go, t } = s;
      const c = s.dist / 58;
      const w = wave(c);
      const rot = go * 0.2 * Math.sign(w) * Math.abs(w) ** 0.7 + settle(s, 0.13, 13, 4);
      const y = 0;
      return {
        rot, px: rot > 0 ? 152 : 48, y, sy: 1 + s.squash * 0.3,
        slosh: -go * 0.5 * wave(c - 0.16) - s.bend * 1.5 + settle(s, 0.45, 10, 1.6) + (1 - go) * 0.05 * Math.sin(t * 2),
        top: { rot: -go * 0.45 * wave(c - 0.12) - settle(s, 0.4, 15, 3), bend: -go * 0.3 * wave(c - 0.2) },
        legs: [{ x: -24, y: rot > 0 ? -34 * rot : 0, rot: rot * 0.8 }, { x: 24, y: rot < 0 ? 34 * rot : 0, rot: rot * 0.8 }],
        arms: hands(s, [{ x: -76, y: 140 + 16 * w, bend: 0.1 }, { x: 78, y: 140 - 16 * w, bend: 0.1 }]),
        blink: s.blink, mouth: go > 0.5 ? 'worried' : null,
        over(ctx, warp) {
          if (go < 0.6) return;
          for (const i of [0, 1]) {
            const u = fract(c * 2 + i * 0.5);
            drop(ctx, 156 - go * (30 + 90 * u) + i * 14, 8 - 80 * u * (1 - u) * 2 + 120 * u * u, 7 * (1 - u) + 1, '#FFFFFF');
          }
        },
      };
    },
  },
  tomate: {
    title: 'La balle', text: 'Rebondit de toute sa rondeur, sans jamais changer de tête.',
    pose(s) {
      const { go, t, food } = s;
      const u = fract(s.dist / 50);
      const up = 4 * u * (1 - u);
      const flat = Math.max(0, 1 - Math.min(u, 1 - u) / 0.13);
      const y = -go * 74 * up;
      const breath = (1 - go) * Math.sin(t * 2.6);
      return {
        y, rot: go * 0.35 * (u - 0.5), py: 125, sy: 1 - go * 0.36 * flat + go * 0.08 * (1 - up) * (1 - flat) + s.squash * 1.3 + 0.03 * breath,
        sx: 1 + go * 0.27 * flat - s.squash - 0.02 * breath,
        top: { rot: go * 0.3 * (u - 0.5), sy: 1 + go * (0.35 * (u - 0.4) - 0.3 * flat), sx: 1 + go * 0.14 * flat },
        legsTurn: true, legs: feet(s, [{ x: -22, y: -4 * up, rot: 0.6 * up, bend: 0.2 * up }, { x: 22, y: -4 * up, rot: -0.2 * up, bend: -0.2 * up }]),
        arms: hands(s, [{ x: -98, y: food.arms[2] + 26 - 78 * u, bend: 0.2 }, { x: 98, y: food.arms[2] + 26 - 78 * u, bend: 0.2 }]),
        shadow: 1 - go * 0.45 * up, blink: s.blink,
      };
    },
  },
  fromage: {
    title: 'Le mille-pattes', text: 'Le corps ne bouge pas d’un poil. Les pieds, si.',
    pose(s) {
      const { go, t, food } = s;
      const c = s.dist / 30;
      const buzz = go * 2.2 * Math.sin(t * 90);
      const legs = go < 0.35 ? feet(s, [{ x: -28 }, { x: 30 }])
        : Array.from({ length: 8 }, (_, i) => {
          const f = footAt(c + i / 8, 38, 40);
          return { ...f, hip: (i % 2 ? 22 : -24), x: f.x + (i % 2 ? 20 : -20), side: i % 2, bend: 0.2, alpha: i < 2 ? 1 : 0.42 };
        });
      return {
        x: go * 4, y: -go * 7 + buzz, rot: go * 0.07 + settle(s, 0.16, 14, 5), sy: 1 + s.squash * 0.7 + (1 - go) * 0.012 * Math.sin(t * 2.4), legs,
        arms: hands(s, [{ x: -112, y: food.arms[2] + 4 + 5 * Math.sin(t * 40), bend: 0.05 }, { x: 44, y: food.arms[2] + 28, bend: 0.4 }]),
        look: [go * 4 + 1, 1], blink: go > 0.5 ? 0 : s.blink,
        over(ctx) {
          for (let i = 0; i < 4 && go > 0.6; i++) {
            const u = fract(c * 0.7 + i / 4);
            drop(ctx, 30 - 100 * u, 212 - 60 * u * (1 - u) * (1 + i * 0.6), 7 * (1 - u) + 1, '#FFC928');
          }
        },
      };
    },
  },
  aubergine: {
    title: 'La diva', text: 'Défile, hanches d’abord, le menton haut et l’œil mi-clos.',
    pose(s) {
      const { go, t, food } = s;
      const c = s.dist / 74;
      const sway = go * wave(c) + (1 - go) * 0.45 * Math.sin(t * 1.5);
      const step = (phase) => { const f = footAt(phase, 40, 16); return { ...f, x: f.x * 0.9 + 2, bend: 0.12 }; };
      return {
        x: sway * 12, rot: sway * 0.13, bend: -sway * 0.3 - go * 0.08, sy: 1 + s.squash * 0.6 + go * 0.035 * wave(2 * c), sx: 1 - go * 0.02 * wave(2 * c),
        wave: sway * 0.45, waveK: 4,
        top: { rot: -sway * 0.26 - s.bend, bend: -sway * 0.2 }, legs: feet(s, [step(c), step(c + 0.5)]),
        arms: [{ x: -46 - sway * 4, y: food.arms[2] + 20, bend: 1.05 }, { x: 80 + 8 * wave(c), y: food.arms[2] - 10 - 24 * wave(c + 0.1), bend: 0.35 }],
        lids: 0.42, look: [3 + sway, 3], blink: 0,
      };
    },
  },
  brocoli: {
    title: 'La grosse tête', text: 'La tête part devant, les jambes courent derrière.',
    pose(s) {
      const { go, t, food } = s;
      const c = s.dist / 40;
      const step = (phase) => { const f = footAt(phase, 34, 30); return { ...f, x: f.x - 26, bend: 0.25 }; };
      return {
        x: go * 10, rot: go * (0.3 + 0.05 * wave(2 * c)) + s.bend * 0.55, y: -go * 7 * Math.abs(wave(c)), sy: 1 + s.squash * 0.5,
        top: {
          rot: go * (0.12 + 0.2 * wave(c - 0.1)) + s.bend * 1.1 + (1 - go) * 0.07 * Math.sin(t * 1.9), dy: -go * 7 * wave(2 * c - 0.2),
          sx: 1 + go * 0.08 * wave(2 * c) + s.squash * 0.5, sy: 1 - go * 0.09 * wave(2 * c) + s.squash * 0.9, bend: go * 0.12 * wave(c - 0.25),
        },
        legs: feet(s, [step(c), step(c + 0.5)]),
        arms: hands(s, [{ x: -86, y: food.arms[2] - 6 + 20 * wave(c * 2), bend: 0.2 }, { x: 4, y: food.arms[2] + 32 - 14 * wave(c * 2), bend: -0.2 }]),
        blink: s.blink, eyes: go > 0.5 ? 'wide' : null, mouth: go > 0.5 ? 'open' : null,
      };
    },
  },
  yaourt: {
    title: 'La grande gueule', text: 'Le couvercle claque à chaque pas, et ça déborde un peu.',
    pose(s) {
      const { go, t, food } = s;
      const c = s.dist / 46;
      const beat = Math.abs(wave(c));
      const yawn = (1 - go) * key((t + s.seed) % 4.6, [[0, 0], [0.35, 0.75], [1.1, 0.7], [1.25, 0], [4.6, 0]]);
      const step = (phase) => ({ ...footAt(phase, 28, 26), bend: 0.2 });
      return {
        y: -go * 10 * beat, rot: go * 0.1 * wave(c), sy: 1 + s.squash * 0.7 + go * 0.06 * (beat - 0.5), sx: 1 - go * 0.05 * (beat - 0.5),
        lid: go * 0.95 * beat + yawn + Math.max(0, settle(s, 0.5, 16, 4)), legs: feet(s, [step(c), step(c + 0.5)]),
        arms: hands(s, [{ x: -66, y: food.arms[2] + 6, bend: 0.4 }, { x: 66, y: food.arms[2] + 6, bend: 0.4 }]),
        blink: s.blink, eyes: yawn > 0.4 ? 'shut' : null, mouth: go > 0.5 || yawn > 0.4 ? 'flat' : 'smile',
        over(ctx, warp) {
          if (go < 0.6) return;
          for (const i of [0, 1, 2]) {
            const u = fract(2 * c + 0.3);
            drop(ctx, 96 + (i - 1) * 70 * u - 30 * u, 50 - (100 + i * 14) * u * (1 - u) * 1.8 + 40 * u * u, (8 - i) * (1 - u * 0.7), '#FF9CC0');
          }
        },
      };
    },
  },
  maki: {
    title: 'La roue', text: 'Traverse le frigo en faisant la roue. À l’arrêt : ta-da !',
    pose(s) {
      const { go, t, food } = s;
      const spinning = s.moving || go > 0.25;
      const tada = s.moving ? 0 : key(s.since, [[0, 0], [0.2, 1], [0.85, 1], [1.15, 0]]);
      const angle = (s.roll - Math.floor(s.roll)) * TAU;
      const open = Math.max(go, tada);
      const juggle = (1 - go) * (1 - tada);
      return {
        rot: angle, py: 130, y: -go * (16 + 8 * Math.cos(angle * 4)), sy: 1 + s.squash * 0.5,
        legsTurn: spinning, legs: feet({ ...s, go: open }, [{ x: -44, y: 2 }, { x: 44, y: 2 }]),
        arms: hands({ ...s, go: open }, [{ x: -88, y: food.arms[2] - 66, bend: 0.06 }, { x: 88, y: food.arms[2] - 66, bend: 0.06 }]),
        // At rest, the salmon eggs juggle by themselves.
        roe: [0, 1, 2].map((i) => -juggle * 26 * Math.max(0, Math.sin(t * 5 - i * 1.25)) ** 2 - tada * 18),
        eyes: open > 0.5 ? 'happy' : null, mouth: open > 0.5 ? 'grin' : null, blink: s.blink, shadow: 1,
      };
    },
  },
  chocolat: {
    title: 'Le robot', text: 'Ses carrés se décalent l’un après l’autre : clac, clac, clac.',
    pose(s) {
      const { go, t, food } = s;
      const c = s.dist / 60;
      const clack = (v) => clamp(2.6 * wave(v), -1, 1);
      const tic = (1 - go) * key((t + s.seed) % 3.8, [[0, 0], [0.09, 1], [0.7, 1], [0.79, 0], [3.8, 0]]);
      const shift = [clack(c - 0.24) * 15, clack(c - 0.12) * 13, clack(c) * 9];
      const step = (phase) => { const f = footAt(phase, 26, 24); return { ...f, bend: 0 }; };
      return {
        y: -go * 5 * Math.abs(clack(c * 2)), rot: go * 0.05 + settle(s, 0.08, 18, 5), sy: 1 + s.squash * 0.35,
        bands: [
          { y0: 142, y1: 260, dx: go * shift[2] }, { y0: 84, y1: 142, dx: go * shift[1], dy: -go * 1.5 },
          { y0: -40, y1: 84, dx: go * shift[0] + tic * 22, dy: -go * 3 - tic * 5, rot: tic * 0.13 },
        ],
        legs: feet(s, [step(c), step(c + 0.5)]),
        arms: hands(s, [{ x: -70, y: food.arms[2] + 6 + 26 * clack(c), bend: 0 }, { x: 70, y: food.arms[2] + 6 - 26 * clack(c), bend: 0 }]),
        look: [2 + tic * 3, 1 - tic * 6], blink: s.blink,
      };
    },
  },
};

export function live(s) {
  const pose = WALKS[s.food.id].pose(s);
  // They turn around like a revolving door, whoever they are.
  return { ...pose, flip: Math.sign(s.turn || 1) * Math.max(0.12, Math.abs(s.turn)) };
}

/** Opens in two, bites three times. */
const BITES = [0.27, 0.42, 0.57];
export function strike(food, t) {
  const open = Math.max(...BITES.map((b, i) => key(t, [[b - (i ? 0.08 : 0.13), 0], [b - 0.03, 1], [b + 0.03, 0]])));
  const shake = t < 0.14 ? Math.sin(t * 150) * 5 : 0;
  const lick = key(t, [[0.62, 0], [0.68, 1], [0.8, 1], [0.86, 0]]);
  const reach = key(t, [[0.1, 0], [0.24, 0.5], [0.6, 0.55], [0.86, 0]]);
  const hop = Math.abs(Math.sin(clamp((t - 0.12) / 0.48) * Math.PI * 3));
  return {
    reach, x: shake, y: -16 * hop - 30 * key(t, [[0.62, 0], [0.74, 1], [0.86, 0]]), rot: 0.14 * open, sy: 1 + 0.08 * open - 0.08 * lick,
    split: open > 0.02 ? { y: food.face[1] + 18, open: open * 1.05 } : null,
    mould: key(t, [[0, 0], [0.09, 1.2], [0.14, 1], [0.8, 1], [0.92, 0]]),
    arms: t > 0.1 && t < 0.62 ? [{ x: -92, y: food.arms[2] - 40, bend: 0.4 }, { x: 98, y: food.arms[2] - 34, bend: 0.4 }] : null,
    eyes: lick > 0.4 ? 'happy' : null, mouth: lick > 0.4 ? 'tongue' : null, top: { rot: -0.3 * open }, lid: open * 0.3,
  };
}

export const bits = (ctx, colours, t, { n = 12, y = 130, speed = 260, size = 9, square = false, seed = 1 }) => {
  if (t < 0) return;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI * (0.08 + 0.84 * noise(seed + i));
    const v = speed * (0.5 + 0.8 * noise(seed + i + 50));
    const [x, Y] = [100 + Math.cos(a) * v * t, Math.min(216, y + Math.sin(a) * v * 1.5 * t + 1100 * t * t)];
    const r = size * (0.6 + 0.7 * noise(seed + i + 90)) * clamp(3.2 - 3 * t);
    if (r <= 0.5) continue;
    if (!square) { drop(ctx, x, Y, r, colours[i % colours.length]); continue; }
    ctx.save();
    ctx.translate(x, Y);
    ctx.rotate(Y >= 216 ? i : i + t * 14);
    Object.assign(ctx, { fillStyle: colours[i % colours.length], strokeStyle: INK, lineWidth: 4 });
    ctx.beginPath();
    ctx.roundRect(-r, -r, 2 * r, 2 * r, 3);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
};
const hitsAt = (t) => BITES.filter((b) => t >= b).length;
const jolt = (t) => BITES.reduce((sum, b) => sum + (t > b && t < b + 0.12 ? Math.sin(((t - b) / 0.12) * Math.PI) : 0), 0);

/** One way to end for each recipe. */
const ENDS = {
  slices(ctx, food, t, scared) {
    const n = hitsAt(t);
    const cuts = [92, 124, 156].map((y) => y + (food.id === 'aubergine' ? 12 : 0));
    const levels = [-60, ...cuts.slice(3 - n), 260];
    const down = clamp((t - 0.64) / 0.2) ** 2;
    if (t < 0.84) {
      drawPuppet(ctx, food, {
        ...scared, noLegs: down > 0.3, noArms: n > 1,
        bands: levels.slice(1).map((y1, i) => {
          const side = i % 2 ? 1 : -1;
          return { y0: levels[i], y1, dx: n ? side * (7 + 26 * down) : 0, dy: down * (190 - (levels[i] < 0 ? cuts[0] - 20 : levels[i]) - 24) * 0.8, rot: side * 0.5 * down, hy: Math.max(60, levels[i]) };
        }),
        over(c) {
          // The blade, for a very short time.
          BITES.forEach((b, i) => {
            const k = (t - b + 0.02) / 0.09;
            if (k < 0 || k > 1) return;
            const y = cuts[2 - i];
            const [l, r] = widthAt(food, y);
            c.beginPath();
            c.moveTo(l - 60 + 40 * k, y + 8);
            c.lineTo(r + 60 - 90 * (1 - k), y - 8);
            Object.assign(c, { strokeStyle: '#FFFFFF', lineWidth: 16 * (1 - k) + 1 });
            c.stroke();
          });
        },
      });
    } else drawDead(ctx, food, { sy: 0.7 + 0.3 * elastic((t - 0.84) / 0.6), sx: 1.12 - 0.12 * elastic((t - 0.84) / 0.6) });
  },
  burst(ctx, food, t, scared) {
    const n = hitsAt(t);
    if (t < 0.64) drawPuppet(ctx, food, { ...scared, sx: 1 + 0.13 * n + 0.12 * jolt(t), sy: 1 + 0.07 * n - 0.1 * jolt(t), y: -4 * n });
    else {
      const k = elastic((t - 0.64) / 0.75);
      drawDead(ctx, food, { sx: 0.35 + 0.65 * k, sy: 0.5 + 0.5 * k });
      bits(ctx, [food.id === 'oeuf' ? '#FFC928' : food.main, food.id === 'oeuf' ? '#FFFFFF' : '#B9241F'], t - 0.64, { n: 16, speed: 330 });
    }
  },
  spill(ctx, food, t, scared) {
    const lean = -0.16 * jolt(t) * (hitsAt(t) % 2 ? 1 : -1);
    const k = clamp((t - 0.6) / 0.26);
    if (k < 1) drawPuppet(ctx, food, { ...scared, px: food.id === 'lait' ? 150 : 138, rot: lean + rad(84) * k * k, noLegs: k > 0.4, lid: 0.9 * k, slosh: -0.8 * k });
    else drawDead(ctx, food, { sx: 1 + 0.1 * Math.exp(-6 * (t - 0.86)) * Math.cos((t - 0.86) * 28), sy: 1 - 0.2 * Math.exp(-6 * (t - 0.86)) * Math.cos((t - 0.86) * 28) });
    bits(ctx, [food.id === 'lait' ? '#FFFFFF' : '#FF9CC0'], t - 0.72, { n: 11, y: 150, speed: 270 });
  },
  crumble(ctx, food, t, scared) {
    const colours = { fromage: ['#FFC928', '#FFE68A'], brocoli: ['#43A548', '#8FD48A'], chocolat: ['#8C5530', '#B87C50'] }[food.id];
    const n = hitsAt(t);
    if (t < 0.66) drawPuppet(ctx, food, { ...scared, x: n * 3 * Math.sin(t * 160), sy: 1 - 0.1 * n - 0.12 * jolt(t), sx: 1 + 0.03 * n });
    else drawDead(ctx, food, { sy: elastic((t - 0.66) / 0.6), sx: 0.8 + 0.2 * elastic((t - 0.66) / 0.6) });
    BITES.forEach((b, i) => bits(ctx, colours, t - b, { n: i === 2 ? 14 : 6, y: 90 + i * 24, speed: 300, square: food.id !== 'brocoli', seed: i * 20 + 3 }));
  },
  unroll(ctx, food, t, scared) {
    const spin = clamp((t - 0.2) / 0.44);
    if (t < 0.64) drawPuppet(ctx, food, { ...scared, flip: Math.cos(spin * spin * 5 * Math.PI) || 0.05, sy: 1 - 0.2 * spin, noArms: spin > 0.3, x: 0 });
    else {
      const k = elastic((t - 0.64) / 0.7, 2);
      drawDead(ctx, food, { sx: 0.2 + 0.8 * k, x: -70 * (1 - k), sy: 1.15 - 0.15 * k });
      bits(ctx, ['#FF7A45', '#8CCB6B', '#FFFFFF'], t - 0.64, { n: 9, speed: 260 });
    }
  },
};
const END_OF = { carotte: 'slices', aubergine: 'slices', oeuf: 'burst', tomate: 'burst', lait: 'spill', yaourt: 'spill', fromage: 'crumble', brocoli: 'crumble', chocolat: 'crumble', maki: 'unroll' };

export function fall(ctx, food, t, { side = -1 } = {}) {
  const scared = t < 0.08 ? {} : {
    eyes: 'wide', mouth: 'scream', look: [side * 5, 0], brows: 0, x: t < 0.27 ? 3 * Math.sin(t * 120) : 0,
    arms: [{ x: -80, y: food.arms[2] - 44, bend: 0.2 }, { x: 80, y: food.arms[2] - 44, bend: 0.2 }],
  };
  ENDS[END_OF[food.id]](ctx, food, t, scared);
}

/** A genie: the tail whips, and a loop from time to time. */
export function ghost(food, t) {
  const u = t % 4.2;
  const loop = smooth((u - 3) / 0.9);
  const boo = key(u, [[0.7, 0], [0.95, 1], [1.8, 1], [2.1, 0]]);
  const [al, ar, ay] = food.arms;
  return {
    ghost: true, tail: { kind: 'genie', t }, rot: 0.1 * Math.sin(t * 2) - TAU * loop, py: 120, y: -40 - 9 * Math.sin(t * 2.4) - 26 * Math.sin(loop * Math.PI),
    x: 12 * Math.sin(t * 1.2) - 40 * Math.sin(loop * TAU), sy: 0.92 + 0.12 * boo, sx: 0.92 + 0.08 * boo,
    arms: [{ x: mix(al - 118, al - 122, boo), y: mix(ay + 24, ay - 62, boo) + 3 * boo * Math.sin(t * 40), bend: 0.3 }, { x: mix(ar - 82, ar - 78, boo), y: mix(ay + 24, ay - 62, boo) + 3 * boo * Math.sin(t * 40 + 1), bend: 0.3 }],
    eyes: boo > 0.5 ? 'wide' : loop > 0.05 && loop < 0.95 ? 'happy' : null, mouth: boo > 0.5 ? 'scream' : 'o', brows: 0, look: [2, boo > 0.5 ? 0 : -3],
    top: { rot: -0.15 * Math.sin(t * 2.4 - 0.8) }, lid: 0.5 * boo, roe: [-16 * boo, -24 * boo, -12 * boo],
  };
}

/** Runs in the air, understands, waves goodbye, falls. */
export function bin(t) {
  const c = t * 3.4;
  const running = t < 1.35;
  const gone = t > 1.95 ? ((t - 1.95) / 0.3) ** 2 : 0;
  const step = (phase) => { const f = footAt(phase, 38, 38); return { ...f, bend: 0.25 }; };
  const landed = t - 2.25;
  const shake = landed > 0 ? Math.exp(-3.5 * landed) * Math.sin(landed * 38) : 0;
  const brake = smooth((t - 0.6) / 0.3);
  return {
    pose: gone < 1 && {
      x: mix(-560, 0, smooth(t / 0.8)), y: -262 + 340 * gone + (running ? -10 * Math.abs(wave(c)) : 0), rot: running ? 0.2 * (1 - brake) : 0,
      sy: 1 + 0.4 * clamp(gone * 3), sx: 1 - 0.22 * clamp(gone * 3), shadow: 0, legsTurn: true,
      legs: running ? [step(c), step(c + 0.5)] : [{ x: -16, y: 8, rot: 0.5 }, { x: 16, y: 8, rot: 0.3 }],
      look: t < 0.85 ? [4, 0] : t < 1.3 ? [0, 8] : [0, 0], eyes: t > 1.3 ? 'wide' : null, mouth: t > 1.3 ? 'worried' : null, brows: t > 0.85 ? 1 : null,
      arms: t > 1.42 ? [{ x: -62, y: 176 }, { x: 92 + 16 * Math.sin(t * 26), y: 66, bend: 0.25 }] : running ? [{ x: -76, y: 130 + 26 * wave(c) }, { x: 76, y: 130 - 26 * wave(c) }] : null,
    },
    bin: { rot: 0.07 * shake, sy: 1 - 0.06 * Math.abs(shake) },
    hand: { up: key(t, [[2.65, 0], [2.8, 1], [3.4, 1], [3.55, 0]]), sway: Math.sin(t * 17) },
  };
}
