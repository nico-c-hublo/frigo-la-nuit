// The scenes that the TV and the phones have in common, so that everyone recognises the same thing at the same time.
// `unit` is the size of things: 1 on the TV, in the units of its kitchen; less on a phone, in pixels.
import { FOODS, drawDead } from '../characters/puppet.js';
import { strength } from './chosen.js';
import { POPS_S, SPLASH_S } from './timing.js';
import { FROST, GREEN, ICE, INK, NIGHT, RED, TAU, YOLK, at, bulb, burst, clamp, cloud, confetti, disc, elastic, flake, ink, iris, mix, noise, out, puffed, rays, smooth, star, thrown, tuft } from './draw.js';
import { breakGlass, drawBlast, drawCracks } from './glass.js';

const TITLE_FONT = 'Fredoka, ui-rounded, "Trebuchet MS", system-ui, sans-serif';
export const shout = (ctx, text, size, fill = '#FFFFFF') => {
  Object.assign(ctx, { font: `600 ${size}px ${TITLE_FONT}`, textAlign: 'center', textBaseline: 'middle', lineJoin: 'round', lineWidth: size * 0.24, strokeStyle: INK, fillStyle: fill });
  ctx.strokeText(text, 0, 0);
  ctx.fillText(text, 0, 0);
};

/** Something bright for an instant, around a point: never the whole screen, and never more than three times a second. */
const flash = (ctx, x, y, reach, alpha, colour = '255 244 200') => {
  if (alpha <= 0) return;
  const light = ctx.createRadialGradient(x, y, 0, x, y, reach);
  light.addColorStop(0, `rgb(${colour} / ${alpha})`);
  light.addColorStop(1, `rgb(${colour} / 0)`);
  ctx.fillStyle = light;
  ctx.fillRect(x - reach, y - reach, 2 * reach, 2 * reach);
};
const count = (n) => Math.round(n * clamp(strength.of, 0.4, 1.4));

// --- The bulb

const GLOW = [[0.3, 1], [0.4, 0.15], [0.52, 1], [0.7, 1], [0.8, 0.1], [0.92, 0.9], [1.02, 1.25], [POPS_S, 1.7]];
const glowAt = (t) => {
  for (let i = 1; i < GLOW.length; i++) if (t < GLOW[i][0]) return mix(GLOW[i - 1][1], GLOW[i][1], clamp((t - GLOW[i - 1][0]) / (GLOW[i][0] - GLOW[i - 1][0])));
  return 0;
};
/** How dark the bulb leaves the room before it bursts, from 0 to 1. */
export const dimAt = (t) => (t < 0.3 || t >= POPS_S ? 0 : 0.75 * (1 - Math.min(1, glowAt(t))));

/**
 * `place(view)` gives {x, y, unit, floor, haste}: where the cap of the bulb hangs, where its glass falls if there is a
 * floor, and how fast it clears the view.
 */
export function bulbBursts(place) {
  const seed = Math.floor(Math.random() * 500);
  const glass = breakGlass(seed);
  const CRACKS_S = 0.24; // before the burst
  return {
    id: 'light',
    lasts: 3.7,
    paint(ctx, t, view) {
      const { x, y, unit, floor, haste = 1 } = place(view);
      const since = t - POPS_S;
      const drop = elastic(t / 0.55, 2) - smooth((t - 3.1) / 0.5);
      const top = view.top - 260 * unit;
      const Y = mix(top, y, drop);
      const swing = since > 0 ? 0.34 * Math.exp(-1.7 * since) * Math.sin(since * 9) : 0.05 * Math.sin(t * 5) * clamp(-since * 3) + (t > 0.7 ? 0.05 * Math.sin(t * 95) * clamp(-since * 8) : 0);
      const glow = glowAt(t);
      const centre = [x, y + 124 * unit];
      if (since < 0) flash(ctx, x, Y + 120 * unit, 420 * unit, 0.4 * Math.min(1, glow));
      else {
        flash(ctx, ...centre, 640 * unit, 0.75 * Math.min(1, strength.of) * (1 - since / 0.28));
        if (since < 0.11) {
          at(ctx, ...centre, { size: unit * (0.8 + 4 * since), rot: seed }, () => {
            burst(ctx, 200, { n: 14, seed, fill: YOLK, width: 9 });
            burst(ctx, 142, { n: 11, seed: seed + 5, fill: '#FFFFFF', stroke: null });
          });
        }
      }
      ctx.save();
      ctx.translate(x, top);
      ctx.rotate(swing * 0.6);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, Y - top);
      ink(ctx, { width: 10 * unit });
      ctx.translate(0, Y - top);
      ctx.rotate(swing * 0.4);
      ctx.scale(unit, unit);
      bulb(ctx, { glow, isBroken: since >= 0, heat: 1 - smooth(since / 1.3) });
      if (since < 0 && since > -CRACKS_S) drawCracks(ctx, glass, 1 + since / CRACKS_S);
      ctx.restore();
      if (since < 0) return;
      // A thread of smoke from the cap: the glass is what has to be seen.
      for (let i = 0; i < 4; i++) {
        const k = clamp((since - 0.16 - 0.17 * i) / 0.95);
        if (k > 0 && k < 1) at(ctx, x + (12 * Math.sin(k * 5 + i * 2) + 26 * (noise(seed + i) - 0.5)) * unit, y + (52 - 130 * k) * unit, { size: unit * puffed(k) }, () => cloud(ctx, 12 + 6 * noise(i), { fill: i % 2 ? '#8FA3AD' : '#A9BAC2', seed: i, width: 5 }));
      }
      at(ctx, x, y, { size: unit }, () => drawBlast(ctx, glass, since * haste, { seed, floor: floor === undefined ? undefined : (floor - y) / unit, leaves: (t - 3.2) / 0.45, bits: clamp(strength.of, 0.5, 1.3) }));
      // The wires go on crackling.
      for (const from of [0.35, 0.95]) {
        const u = since - from;
        if (u < 0 || u > 0.45) continue;
        for (let i = 0; i < 6; i++) {
          const p = thrown(seed + from * 9, i, u, { speed: 240 * unit, pull: 1100 * unit, from: 0.1 * TAU, to: 0.4 * TAU });
          at(ctx, x + p.x, y + 90 * unit + p.y, { size: unit, alpha: 2 - u * 4 }, () => star(ctx, 11, { width: 3 }));
        }
      }
    },
  };
}

/** The light is back: a warm wave from where the bulb is. */
export const lightIsBack = (place) => ({
  id: 'light',
  lasts: 1.1,
  paint(ctx, t, view) {
    const { x, y, unit } = place(view);
    const k = out(t / 1.1);
    flash(ctx, x, y, 200 * unit + 1100 * unit * k, 0.55 * (1 - k), '255 226 140');
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      at(ctx, x + Math.cos(a) * 330 * unit * k, y + Math.sin(a) * 330 * unit * k, { alpha: 2 * (1 - k), rot: a, size: unit }, () => star(ctx, 22 * (1 - k * 0.5), {}));
    }
  },
});

// --- The meeting: a splash that opens and closes like an eye

let timer = null;
const loadTimer = () => {
  if (timer) return;
  timer = new Image();
  timer.src = '/sprites/decor/minuteur.svg';
};
const SPLASH = {
  body: { back: '#C9342A', ray: '#B3261E' },
  bell: { back: YOLK, ray: '#F2A200' },
  night: { back: '#1C4660', ray: '#173A50' },
};

function drawSiren(ctx, t) {
  for (const side of [-1, 1]) {
    const on = 0.5 + 0.5 * Math.sin(t * 9 + (side > 0 ? Math.PI : 0)); // slower than three flashes a second
    const beam = ctx.createLinearGradient(side * 40, 0, side * 620, 0);
    beam.addColorStop(0, `rgb(255 220 130 / ${0.75 * on})`);
    beam.addColorStop(1, 'rgb(255 220 130 / 0)');
    ctx.beginPath();
    ctx.moveTo(side * 40, -34);
    ctx.lineTo(side * 620, -210);
    ctx.lineTo(side * 620, 130);
    ctx.closePath();
    ctx.fillStyle = beam;
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(-58, 0);
  ctx.bezierCurveTo(-62, -104, 62, -104, 58, 0);
  ctx.closePath();
  ink(ctx, { fill: RED, width: 8 });
  ctx.beginPath();
  ctx.arc(-4, -26, 32, Math.PI, 1.42 * Math.PI);
  ink(ctx, { stroke: '#FFFFFF', width: 9 });
  ctx.beginPath();
  ctx.roundRect(-76, -4, 152, 30, 10);
  ink(ctx, { fill: '#FFFFFF', width: 8 });
}

/** `kind` is body, bell or night; `character` the one lying there; `words`, for whoever can read, on the TV only. */
export function splash({ kind, character, words, unit: unitOf }) {
  loadTimer();
  const { back, ray } = SPLASH[kind];
  return {
    id: 'splash',
    lasts: SPLASH_S,
    paint(ctx, t, view) {
      const unit = unitOf(view);
      const [x, y] = [view.left + view.w / 2, view.top + view.h / 2];
      const far = Math.hypot(view.w, view.h) / 2 + 20;
      const opens = far * smooth(t / 0.2);
      const hole = far * smooth((t - (SPLASH_S - 0.3)) / 0.3);
      ctx.beginPath();
      ctx.arc(x, y, opens, 0, TAU);
      ctx.clip();
      iris(ctx, view, x, y, hole, () => {
        ctx.fillStyle = back;
        ctx.fillRect(view.left, view.top, view.w, view.h);
        at(ctx, x, y, {}, () => rays(ctx, far, { colour: ray, rot: t * 0.5 }));
        const k = elastic((t - 0.1) / 0.55, 2);
        at(ctx, x, y - (words ? 62 : 20) * unit, { size: unit * k }, () => {
          burst(ctx, 215, { n: 13, seed: 4, fill: '#FFFFFF', width: 11 });
          if (kind === 'body') {
            at(ctx, 0, 128, { size: 1.1 }, () => {
              ctx.translate(-100, -220);
              drawDead(ctx, FOODS[character], { sy: 0.6 + 0.4 * elastic((t - 0.25) / 0.5) });
            });
            at(ctx, 0, -78, { size: 0.82 }, () => drawSiren(ctx, t));
          } else {
            const ringing = 0.13 * Math.sin(t * 62) * clamp((SPLASH_S - t) * 3);
            at(ctx, 0, 4, { rot: ringing }, () => timer.complete && timer.naturalWidth && ctx.drawImage(timer, -92, -104, 184, 205));
            for (const side of [-1, 1]) {
              for (const r of [118, 142]) {
                ctx.beginPath();
                ctx.arc(0, -6, r, side > 0 ? -0.5 : Math.PI - 0.5, side > 0 ? 0.5 : Math.PI + 0.5);
                ink(ctx, { width: 9 });
              }
            }
          }
        });
        if (words) at(ctx, x, y + 200 * unit, { size: unit * k, rot: -0.04 }, () => shout(ctx, words, 96));
      });
    },
  };
}

// --- The verdict: a mould, or not?

/** `isGood` for the healthy: the spores turn into snow. Otherwise it rains. `y`: where it comes from, as a share. */
export const answer = ({ isGood, unit: unitOf, y: share = 0.42 }) => {
  const seed = Math.random() * 40;
  return {
    id: 'answer',
    lasts: 1.9,
    paint(ctx, t, view) {
      const unit = unitOf(view);
      const [x, y] = [view.left + view.w / 2, view.top + view.h * share];
      const far = Math.hypot(view.w, view.h) * 0.75;
      const fade = 1 - smooth((t - 0.9) / 0.9);
      if (isGood) {
        at(ctx, x, y, { alpha: 0.3 * fade }, () => rays(ctx, far * out(t / 0.4), { colour: YOLK, rot: t * 0.4 }));
        flash(ctx, x, y, 420 * unit, 0.6 * Math.min(1, strength.of) * (1 - t / 0.3));
        for (let i = 0; i < count(26); i++) {
          const p = thrown(seed, i, t, { speed: 560 * unit, pull: 240 * unit });
          const turned = smooth((t - 0.35 - 0.3 * noise(i)) / 0.3);
          at(ctx, x + p.x, y + p.y, { rot: p.rot * 0.3, alpha: fade * 1.5, size: unit }, () => {
            if (turned < 1) disc(ctx, 0, 0, (10 + 12 * noise(i)) * (1 - turned), { fill: GREEN, width: 5 });
            if (turned > 0) flake(ctx, (16 + 12 * noise(i)) * turned);
          });
        }
      } else {
        ctx.globalAlpha = fade;
        for (let i = 0; i < count(34); i++) {
          const fall = view.h * (0.9 + 0.5 * noise(seed + i));
          const u = t - 0.5 * noise(seed + i + 9);
          if (u < 0) continue;
          at(ctx, view.left + view.w * noise(seed + i + 30), view.top - 40 * unit + fall * u, { size: unit, rot: 0.08 }, () => {
            ctx.beginPath();
            ctx.moveTo(0, -30);
            ctx.quadraticCurveTo(15, 0, 0, 9);
            ctx.quadraticCurveTo(-15, 0, 0, -30);
            ink(ctx, { fill: '#7CC3E6', width: 4 });
          });
        }
      }
    },
  };
};

// --- The end

/** Everything from the edges to the middle turns mouldy, without ever covering it. */
export function creep({ unit: unitOf, lasts, reach = 1 }) {
  return {
    id: 'creep',
    lasts,
    paint(ctx, t, view) {
      const unit = unitOf(view);
      const around = 2 * (view.w + view.h);
      const n = Math.ceil(around / (74 * unit));
      for (const row of [1, 0]) {
        for (let i = 0; i < n; i++) {
          const seed = i + row * 100;
          let d = ((i + 0.5 * row) / n) * around;
          const deep = (row ? 62 : 6) * unit * reach * (0.5 + noise(seed));
          let p;
          if (d < view.w) p = [d, deep];
          else if ((d -= view.w) < view.h) p = [view.w - deep, d];
          else if ((d -= view.h) < view.w) p = [view.w - d, view.h - deep];
          else p = [deep, view.h - (d - view.w)];
          // It starts from the bottom, and from one side.
          const late = 0.15 + 1.1 * (1 - p[1] / view.h) + 0.35 * noise(seed + 5) + 0.3 * row;
          const grown = clamp((t - late) / 0.6) * (1 - smooth((t - (lasts - 0.5)) / 0.5));
          if (grown > 0) at(ctx, view.left + p[0], view.top + p[1], { size: unit }, () => tuft(ctx, 46 + 34 * noise(seed + 2), { seed, grown, t, face: row === 1 && i % 5 === 2 }));
        }
      }
    },
  };
}

export const feast = ({ unit: unitOf, lasts = 5, n = 60 }) => {
  const seed = Math.floor(Math.random() * 90);
  return { id: 'feast', lasts, paint: (ctx, t, view) => confetti(ctx, t, view, { n: count(n), seed, lasts, unit: unitOf(view) }) };
};

export { FROST, ICE, NIGHT };
