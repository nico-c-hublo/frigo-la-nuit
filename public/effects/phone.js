// What the phone plays on top of the game. What is private stays dark: a screen that lights up on a sofa is seen by
// the neighbours. Nothing here is told to anyone else, and a mould who pretends gets the same effects as the others.
import { FOODS } from '../characters/puppet.js';
import { buzz } from './buzz.js';
import { CHOSEN, strength } from './chosen.js';
import { GREEN, NIGHT, TAU, YOLK, at, bite, burst, clamp, cloud, disc, elastic, flake, ink, iris, mix, noise, out, puffed, smooth, star, thrown } from './draw.js';
import { answer, bulbBursts, creep, dimAt, feast, lightIsBack, splash } from './scenes.js';
import { createStage, isCalm, shake } from './stage.js';
import { POPS_S } from './timing.js';

const $ = (id) => document.getElementById(id);
const BITES_S = [0.27, 0.42, 0.57]; // those of the attack: see `strike` in characters/styles/demarche.js
const STAMPS_S = 0.44; // the tick comes down on the tile…
const CLOSES_S = 0.78; // the panel goes: see PRAISE_MS in work.js
const FLIES_S = 0.84; // …which leaves the panel…
const ARRIVES_S = 1.24; // …for its place in the list
const EASE_MS = 260; // of the light around us

/** The size of things: 1 for a phone held upright. */
const unitOf = ({ w, h }) => Math.min(1.5, Math.min(w, h) / 390);
const hang = (view) => ({ x: view.w / 2, y: view.h * (view.h > view.w ? 0.27 : 0.12), unit: 0.62 * unitOf(view), haste: 1.3 });
const middle = (node) => {
  const { left, top, width, height } = node.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2, w: width, h: height };
};

export function createPhoneEffects({ view: fridge }) {
  const stage = createStage($('fx'));
  const jolt = (how) => shake(stage, [fridge], how);
  let darkAt = null; // when the bulb bursts, by the clock of the page
  let lit = null; // {from, to, since}: how far we see
  let eatenUntil = 0; // ghosts see everything: not at once, or the screen would light up on the sofa

  function tick(ctx, size) {
    disc(ctx, 0, 0, size, { fill: GREEN, width: size * 0.16 });
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.74, 1.08 * Math.PI, 1.42 * Math.PI);
    ink(ctx, { stroke: 'rgb(255 255 255 / 0.55)', width: size * 0.12 });
    ctx.beginPath();
    ctx.moveTo(-0.45 * size, 0.04 * size);
    ctx.lineTo(-0.12 * size, 0.38 * size);
    ctx.lineTo(0.48 * size, -0.34 * size);
    ink(ctx, { stroke: '#FFFFFF', width: size * 0.27 });
  }

  /** The tile of a task, as in the list, `size` wide, with its picture; `cold` covers it with frost. */
  function card(ctx, size, picture, cold) {
    const half = size / 2;
    ctx.beginPath();
    ctx.roundRect(-half, -half + size * 0.05, size, size, size * 0.24);
    ink(ctx, { fill: '#8DB9C8', width: size * 0.06 });
    ctx.beginPath();
    ctx.roundRect(-half, -half, size, size, size * 0.24);
    ink(ctx, { fill: cold > 0.5 ? '#EAF7FB' : '#FFFFFF', width: size * 0.06 });
    if (picture?.complete && picture.naturalWidth) {
      const k = Math.min((size * 0.7) / picture.naturalWidth, (size * 0.72) / picture.naturalHeight);
      const [w, h] = [picture.naturalWidth * k, picture.naturalHeight * k];
      ctx.drawImage(picture, -w / 2, -h / 2, w, h);
    }
    // Snow settles on top of it.
    if (cold <= 0) return;
    const deep = size * 0.13 * cold;
    ctx.beginPath();
    ctx.moveTo(-half - size * 0.03, -half + size * 0.17);
    ctx.bezierCurveTo(-half - size * 0.05, -half - deep, -half * 0.5, -half - deep * 1.3, -half * 0.2, -half - deep * 0.8);
    ctx.bezierCurveTo(half * 0.2, -half - deep * 1.5, half * 0.9, -half - deep * 1.2, half + size * 0.03, -half + size * 0.15);
    for (let i = 1; i <= 5; i++) ctx.quadraticCurveTo(half - size * (0.2 * i - 0.1), -half + size * (0.1 + 0.17 * cold * (0.5 + noise(i * 3))), half - size * 0.2 * i - (i === 5 ? size * 0.03 : 0), -half + size * (i === 5 ? 0.17 : 0.1));
    ctx.closePath();
    ink(ctx, { fill: '#FFFFFF', width: size * 0.045 });
  }

  /** Frost runs over a pane from its edges, as on a window: `k` from 0 to 1. The middle stays clear. */
  function frost(ctx, { x, y, w, h }, k, unit, seed) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2, w, h, 20 * unit);
    ctx.clip();
    ctx.beginPath();
    const n = 18;
    for (let i = 0; i < n; i++) {
      const [along, side] = [(Math.floor(i / 4) + 0.2 + 0.6 * noise(seed + i)) / Math.ceil(n / 4), i % 4];
      const [px, py] = side < 2 ? [x + w * (along - 0.5), y + (side ? h / 2 : -h / 2)] : [x + (side === 2 ? -w / 2 : w / 2), y + h * (along - 0.5)];
      const a = Math.atan2(y - py, x - px) + 0.9 * (noise(seed + i + 20) - 0.5);
      const long = (44 + 56 * noise(seed + i + 40)) * unit * clamp(k * 1.5 - 0.5 * noise(seed + i + 60));
      if (long < 3) continue;
      const [c, sn] = [Math.cos(a), Math.sin(a)];
      ctx.moveTo(px, py);
      ctx.lineTo(px + long * c, py + long * sn);
      for (let b = 1; b <= 5; b++) {
        const from = (b / 6) * long;
        const twig = (long - from) * 0.46;
        for (const turn of [-1, 1]) {
          const t = a + turn * 0.95;
          ctx.moveTo(px + from * c, py + from * sn);
          ctx.lineTo(px + from * c + twig * Math.cos(t), py + from * sn + twig * Math.sin(t));
        }
      }
    }
    ink(ctx, { stroke: '#8CC6DE', width: 5.5 * unit });
    ink(ctx, { stroke: '#FFFFFF', width: 3 * unit });
    ctx.restore();
  }

  return {
    stage,

    // --- The two sabotages

    lightOut() {
      buzz('light');
      if (!CHOSEN.light || isCalm()) return;
      darkAt = performance.now() + POPS_S * 1000;
      const burst = bulbBursts(hang);
      stage.play({
        ...burst,
        paint(ctx, t, view) {
          const dim = dimAt(t);
          if (dim > 0) {
            ctx.fillStyle = `rgb(5 13 19 / ${dim})`;
            ctx.fillRect(0, 0, view.w, view.h);
          }
          burst.paint(ctx, t, view);
        },
      });
      setTimeout(() => stage.has('light') && jolt({ size: 11, turn: 0.7, lasts: 0.5 }), POPS_S * 1000);
    },
    lightBack() {
      buzz('mended');
      darkAt = null;
      if (CHOSEN.light) stage.play(lightIsBack(hang));
    },
    /** The bulb still flickers: for the picture, the light is on until it bursts. */
    isStillLit: (now) => darkAt !== null && now < darkAt,

    doorOpen() {
      buzz('door');
      if (!CHOSEN.door) return;
      jolt({ size: 9, turn: 0.5, lasts: 0.55 });
      const seed = Math.random() * 60;
      stage.play({
        id: 'door',
        lasts: 1.9,
        // A gust from the right, where the door of the fridge is.
        paint(ctx, t, { w, h }) {
          const unit = unitOf({ w, h });
          for (let i = 0; i < 15; i++) {
            const u = (t - 0.5 * noise(seed + i)) / (0.55 + 0.35 * noise(seed + i + 9));
            if (u <= 0 || u >= 1) continue;
            const [x, y, long] = [mix(w + 80, -w * 0.6, u), h * noise(seed + i + 20) + 14 * Math.sin(u * 7 + i), (90 + 130 * noise(seed + i + 30)) * unit];
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.bezierCurveTo(x + long * 0.35, y - 16 * unit, x + long * 0.65, y + 14 * unit, x + long, y);
            ink(ctx, { stroke: `rgb(234 247 251 / ${0.85 * Math.sin(u * Math.PI)})`, width: (4 + 5 * noise(seed + i + 40)) * unit });
          }
          for (let i = 0; i < 16 * strength.of; i++) {
            const u = (t - 0.6 * noise(seed + i + 50)) / 1.1;
            if (u <= 0 || u >= 1) continue;
            at(ctx, mix(w + 30, -40, u), h * noise(seed + i + 60) + 60 * unit * Math.sin(u * 5 + i), { rot: u * 6, size: unit, alpha: 3 * (1 - u) }, () => flake(ctx, 10 + 9 * noise(i)));
          }
        },
      });
    },
    doorShut() {
      buzz('mended');
      if (!CHOSEN.door) return;
      jolt({ size: 7, lasts: 0.35 });
      stage.play({
        id: 'door',
        lasts: 0.7,
        paint(ctx, t, { w, h }) {
          const unit = unitOf({ w, h });
          for (let i = 0; i < 7; i++) {
            const k = clamp(t / 0.7);
            at(ctx, w + 26 * unit - 110 * unit * out(k) * noise(i + 3), h * ((i + 0.5) / 7), { size: unit * puffed(k) }, () => cloud(ctx, 50, { seed: i }));
          }
        },
      });
    },
    /** From 0 to 1: how close the open door is to undoing a task; null when it is closed. */
    warm(share) {
      const heat = CHOSEN.door && share !== null ? 0.15 + 0.85 * share ** 2 : 0;
      if ($('heat').dataset.now === heat.toFixed(2)) return;
      $('heat').dataset.now = heat.toFixed(2);
      $('heat').style.opacity = heat;
    },
    /** The door has just undone one of our tasks. */
    undone(tile) {
      buzz('thud');
      if (CHOSEN.door && !isCalm()) tile?.animate([{ translate: '0' }, { translate: '-7px 0', rotate: '-7deg' }, { translate: '6px 0', rotate: '6deg' }, { translate: '0 5px', rotate: '-3deg' }, { translate: '0' }], 420);
    },

    /** How far we see, a little late: the night closes in instead of falling at once. */
    sight(radius, now) {
      if (radius === null && lit && now < eatenUntil) return lit.to;
      if (radius === null || !CHOSEN.light || isCalm()) {
        lit = null;
        return radius;
      }
      if (!lit) lit = { from: radius, to: radius, since: now };
      else if (lit.to !== radius) lit = { from: this.sight(lit.to, now), to: radius, since: now };
      return mix(lit.from, lit.to, smooth((now - lit.since) / EASE_MS));
    },

    // --- Tasks

    /**
     * `from` is where it was done, on the screen; `tile` gives the one of the task in the list. The panel freezes over,
     * the tile of the task is stamped, then goes back to its place in the snow.
     */
    taskDone({ from, tile, isLast }) {
      buzz('task');
      $('todo').toggleAttribute('data-landed', isCalm());
      if (!CHOSEN.task || isCalm()) return;
      const seed = Math.random() * 60;
      const size = Math.min(150, from.w * 0.46 || 116);
      const picture = tile()?.querySelector('img');
      const pane = from.w ? middle($('task-panel')) : null;
      stage.play({
        id: 'task',
        lasts: 1.85,
        paint(ctx, t, view) {
          const unit = unitOf(view);
          if (pane && t < CLOSES_S) frost(ctx, pane, out(t / 0.5) * (1 - smooth((t - CLOSES_S + 0.14) / 0.14)), unit, seed);
          // What the stamp throws off.
          const u = t - STAMPS_S;
          if (u > 0 && u < 0.75) {
            const k = out(u / 0.5);
            ctx.beginPath();
            ctx.arc(from.x, from.y, size * 0.5 + 92 * k * unit, 0, TAU);
            ink(ctx, { stroke: `rgb(255 255 255 / ${0.9 * (1 - clamp(u / 0.4))})`, width: 20 * unit * (1 - k) + 1 });
            for (let i = 0; i < 14; i++) {
              const a = (i / 14) * TAU + 0.35 * noise(seed + i);
              const far = size * 0.5 + (46 + 84 * noise(seed + i + 9)) * k * unit;
              at(ctx, from.x + Math.cos(a) * far, from.y + Math.sin(a) * far + 70 * u * u * unit, { rot: u * 3 + i, alpha: 1.8 * (1 - u / 0.75), size: unit }, () => (i % 3 ? flake(ctx, 11 + 9 * noise(seed + i)) : star(ctx, 14)));
            }
          }
          const goal = t > FLIES_S && tile() ? middle(tile()) : { ...from, w: size };
          const fly = smooth((t - FLIES_S) / (ARRIVES_S - FLIES_S));
          const where = (f) => [mix(from.x, goal.x, f), mix(from.y, goal.y, f) - 62 * unit * Math.sin(f * Math.PI)];
          // It leaves snow behind.
          for (let i = 0; i < 10; i++) {
            const born = FLIES_S + 0.05 + i * 0.034;
            const v = (t - born) / 0.55;
            if (v <= 0 || v >= 1) continue;
            const [x, y] = where(smooth((born - FLIES_S) / (ARRIVES_S - FLIES_S)));
            at(ctx, x + 22 * unit * (noise(seed + i) - 0.5), y + 46 * v * unit, { rot: v * 3 + i, size: unit * (1 - v) }, () => flake(ctx, 9 + 7 * noise(i)));
          }
          if (t < ARRIVES_S) {
            const [x, y] = where(fly);
            const comes = elastic(t / 0.42, 1.6);
            const hit = u > 0 ? 0.13 * Math.exp(-11 * u) * Math.cos(u * 34) : 0;
            const lifts = 0.1 * Math.sin(Math.PI * clamp((t - FLIES_S + 0.16) / 0.3)); // it gathers itself before it leaves
            at(ctx, x, y, { size: comes * mix(1 - hit + lifts, goal.w / size, fly), rot: 0.07 * Math.sin(t * 5) * (1 - fly) - 0.5 * Math.sin(fly * Math.PI) }, () => {
              card(ctx, size, picture, out(u / 0.35));
              if (t > STAMPS_S - 0.13) at(ctx, 0, 0, { size: u < 0 ? mix(2.7, 1, clamp((u + 0.13) / 0.13) ** 2) : 1 + hit, rot: -0.14, alpha: (u + 0.13) / 0.07 }, () => tick(ctx, size * 0.33));
            });
            return;
          }
          const since = t - ARRIVES_S;
          for (let i = 0; i < 10; i++) {
            const a = (i / 10) * TAU;
            const far = (24 + 34 * out(since / 0.45)) * unit;
            at(ctx, goal.x + Math.cos(a) * far, goal.y + Math.sin(a) * far, { alpha: 1.7 * (1 - since / 0.55), rot: a, size: unit }, () => (i % 2 ? flake(ctx, 8) : star(ctx, 9 * (1 - since), { width: 3 })));
          }
        },
      });
      // All those already done hop one after the other: the further on, the longer the wave.
      setTimeout(() => {
        $('todo').toggleAttribute('data-landed', true);
        const own = tile();
        const all = [...$('todo').children];
        for (const [i, node] of all.entries()) {
          const far = Math.abs(i - all.indexOf(own));
          if (far && (isLast || node.hasAttribute('data-done'))) node.animate([{ translate: '0' }, { translate: '0 -9px', scale: 1.07 }, { translate: '0 1px' }, { translate: '0' }], { duration: 340, delay: 40 + 75 * far, easing: 'ease-out' });
        }
      }, ARRIVES_S * 1000);
      if (!isLast) return;
      setTimeout(() => {
        buzz('won');
        stage.play(feast({ unit: (view) => 0.9 * unitOf(view), lasts: 2.4, n: 34 }));
      }, ARRIVES_S * 1000);
    },

    // --- An attack

    /** On the screen of the victim, and nobody else's: it is eaten, in time with the bites, then goes dark. */
    bitten(character) {
      if (!CHOSEN.bitten || isCalm()) return;
      const seed = Math.random() * 60;
      const { main } = FOODS[character];
      fridge.dataset.drained = '';
      eatenUntil = performance.now() + 1000;
      BITES_S.forEach((s) => setTimeout(() => jolt({ size: 10, turn: 0.9, punch: 0.05, lasts: 0.3 }), s * 1000));
      stage.play({
        id: 'bitten',
        lasts: 1.35,
        paint(ctx, t, view) {
          const { w, h } = view;
          const unit = unitOf(view);
          const marks = [[w, h * 0.34, 0], [0, h * 0.6, Math.PI], [w, h * 0.8, 0.25]];
          ctx.globalAlpha = 1 - smooth((t - 0.98) / 0.35);
          const shut = smooth((t - 0.62) / 0.34);
          BITES_S.forEach((b, i) => {
            const since = t - b;
            if (since < 0 || shut === 1) return;
            const [x, y, rot] = marks[i];
            const deep = 1 + 0.12 * Math.exp(-12 * since) * Math.cos(since * 40);
            at(ctx, x, y, { rot, size: deep * clamp(since / 0.05) }, () => {
              ctx.translate(-Math.min(w, h) * 0.3, 0);
              bite(ctx, Math.min(w, h) * 0.3);
            });
            for (let n = 0; n < 9; n++) {
              const p = thrown(seed + i * 20, n, since, { speed: 330 * unit, pull: 1200 * unit });
              at(ctx, mix(x, w / 2, 0.42) + p.x, y + p.y, { rot: p.rot, size: unit }, () => disc(ctx, 0, 0, 5 + 7 * noise(seed + n), { fill: n % 3 ? main : '#FFFFFF', width: 3.5 }));
            }
          });
          // Swallowed.
          if (shut > 0) iris(ctx, view, w / 2, h / 2, Math.hypot(w, h) * 0.55 * (1 - shut), () => { ctx.fillStyle = NIGHT; ctx.fillRect(0, 0, w, h); });
        },
        end: () => delete fridge.dataset.drained,
      });
    },
    /** We have just seen someone attack: a start, that nobody can see from the sofa. */
    witness() {
      if (!CHOSEN.witness || isCalm()) return;
      jolt({ size: 5, lasts: 0.3 });
      stage.play({
        id: 'witness',
        lasts: 1.1,
        paint(ctx, t, view) {
          const { w, h } = view;
          const unit = unitOf(view);
          const edge = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.38, w / 2, h / 2, Math.hypot(w, h) * 0.55);
          edge.addColorStop(0, 'rgb(150 20 20 / 0)');
          edge.addColorStop(1, `rgb(150 20 20 / ${0.48 * Math.sin(Math.min(1, t / 1.1) * Math.PI)})`);
          ctx.fillStyle = edge;
          ctx.fillRect(0, 0, w, h);
          const k = elastic(t / 0.4, 2) * (1 - smooth((t - 0.85) / 0.2));
          at(ctx, w / 2 + 34 * unit, h / 2 - 104 * unit, { size: unit * k, rot: 0.14 }, () => {
            burst(ctx, 34, { n: 9, seed: 2, fill: YOLK, width: 5 });
            ctx.beginPath();
            ctx.moveTo(0, -15);
            ctx.lineTo(0, 3);
            ctx.moveTo(0, 14);
            ctx.lineTo(0, 14.2);
            ink(ctx, { width: 8 });
          });
        },
      });
    },
    /** The mould itself feels its bites, and nothing more: no light, no vibration. */
    struck() {
      if (!CHOSEN.witness || isCalm()) return;
      BITES_S.forEach((s) => setTimeout(() => jolt({ size: 3, punch: 0.035, lasts: 0.16 }), s * 1000));
    },

    // --- What everyone is told together

    meeting(kind, character) {
      buzz('meeting');
      if (CHOSEN.meeting) stage.play(splash({ kind, character, unit: (view) => 0.72 * unitOf(view) }));
    },
    thud() {
      buzz('thud');
      if (CHOSEN.verdict && !isCalm()) $('notice-art').animate([{ translate: '0' }, { translate: '0 7px' }, { translate: '0 -4px' }, { translate: '0' }], 260);
    },
    answer(isGood) {
      buzz('told');
      if (CHOSEN.verdict) stage.play(answer({ isGood, unit: (view) => 0.7 * unitOf(view) }));
    },
    over({ winner, isWon }) {
      buzz(isWon ? 'won' : 'lost');
      if (!CHOSEN.ending) return;
      const small = (view) => 0.75 * unitOf(view);
      if (winner === 'mould') stage.play(creep({ unit: (view) => 0.5 * unitOf(view), lasts: 8.4, reach: 0.15 }));
      if (isWon) stage.play(feast({ unit: (view) => 0.9 * unitOf(view), lasts: 6, n: 46 }));
    },
    /** Everything that was playing belongs to what has just ended. */
    clear() {
      for (const id of ['task', 'bitten', 'witness', 'door', 'light', 'answer', 'creep', 'feast']) stage.stop(id);
    },
  };
}
