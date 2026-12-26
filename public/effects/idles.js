// What the kitchen does by itself when nothing happens in the round. It is drawn by lot, and answers nothing: it
// cannot give anybody away. Most of them make a noise, see sounds/kitchen.js: both follow timing.js.
import { FOODS, drawPuppet } from '../characters/puppet.js';
import { CHOSEN } from './chosen.js';
import { at, burst, clamp, cloud, disc, elastic, ink, mix, noise, out, puffed, smooth, star } from './draw.js';
import { COUGHS_S, DROPS_S, HICS_S, KICKS_S, KNOCKS_S, SHIVERS_S, SHUTS_S, SPINS_S, STALLS_S, TAPS_S, TUMBLES_S, WHISTLES_S } from './timing.js';

const $ = (id) => document.getElementById(id);
const SEAM = 306; // between the two doors of the fridge
const TAP = [174, 440];
const TOP = 523; // of the worktop
const SPOUT = [1270, 456]; // of the kettle
const PEEPS = ['plain', 'waves', 'hangs', 'pair'];
/** By family, to be turned off in chosen.js. Someone looking out is what is worth waiting for: one time out of two. */
const FAMILIES = {
  motor: ['shudder', 'hiccup', 'stall'],
  knocks: ['bump', 'knock', 'tumble'],
  around: ['drip', 'kettle', 'star'],
};
const between = ([low, high]) => low + Math.random() * (high - low);

/** Gives everything in the list once, in any order, before it starts again. Never the same twice in a row. */
export function createBag(list) {
  let left = [];
  let last = null;
  return () => {
    if (!left.length) {
      left = [...list].sort(() => Math.random() - 0.5);
      if (left.length > 1 && left.at(-1) === last) left.unshift(left.pop());
    }
    return (last = left.pop());
  };
}

/** A jump that takes this long: 0, 1, then 0. */
const hop = (u, lasts) => (u > 0 && u < lasts ? Math.sin((Math.PI * u) / lasts) : 0);

/**
 * `stage` is behind the panels; `cat`, `later(seconds, act)`, `rattle(size)` for the magnets and `carry(x, y)` for the
 * fridge come from tv.js. `crew()` gives the characters who play.
 */
export function createIdles({ stage, cat, later, rattle, carry, onNoise, crew, isDoorOpen }) {
  const lookOut = createBag(PEEPS);

  /** What the motor spits, from behind, low down, `u` seconds after a jolt of this size. */
  function spit(ctx, u, seed, { size = 1, n = 3, sides = 0 } = {}) {
    for (let i = 0; i < n; i++) {
      const k = clamp((u - 0.05 * i) / 0.95);
      const side = (sides + i) % 2 ? 1 : -1;
      if (k > 0 && k < 1) at(ctx, 800 + side * (206 + (60 + 70 * noise(seed + i)) * out(k)), 764 - (30 + 90 * noise(seed + i * 3 + 7)) * k, { size: size * puffed(k) }, () => cloud(ctx, 40, { seed: seed + i, fill: i % 2 ? '#6F8791' : '#8FA3AD', width: 6 }));
    }
  }
  /** Lines around the place where the door was hit. */
  function ring(ctx, u, seed, { n = 10, near = 60 } = {}) {
    const k = out(u / 0.45);
    if (u < 0 || k >= 1) return;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * Math.PI + seed;
      const [from, to] = [near + 96 * k, near + 40 + 120 * k + 26 * (i % 2)];
      ctx.moveTo(Math.cos(a) * from, Math.sin(a) * from);
      ctx.lineTo(Math.cos(a) * to, Math.sin(a) * to);
    }
    ink(ctx, { stroke: '#0A1820', width: 17 * (1 - k) + 1 });
    ink(ctx, { stroke: '#FFFFFF', width: 7 * (1 - k) });
  }
  const swell = (push) => {
    const { style } = $('door');
    style.transition = 'none';
    style.transform = `skewY(${(-1.1 * push).toFixed(3)}deg) scaleX(${(1 + 0.045 * push).toFixed(4)})`;
  };
  const dim = (share) => ($('display').style.opacity = share);
  const settle = () => {
    carry(0, 0);
    dim('');
    $('door').style.transition = $('door').style.transform = '';
  };

  const IDLES = {
    /** Someone looks out, alive or not: by lot. */
    peep(how = lookOut()) {
      const all = crew();
      if (isDoorOpen() || !all.length) return;
      const first = Math.floor(Math.random() * all.length);
      const foods = [FOODS[all[first]], FOODS[all[(first + 1) % all.length]]].slice(0, how === 'pair' ? 2 : 1);
      const door = $('door');
      onNoise('grince');
      later(0.5, () => cat.peek(1));
      stage.play({
        id: 'peep',
        lasts: SHUTS_S + 0.48,
        paint(ctx, t) {
          const open = smooth(t / 0.55) * (1 - smooth((t - SHUTS_S + 0.07) / 0.14));
          const rattling = t < 0.4 ? 0.012 * Math.sin(t * 60) : 0;
          door.style.transition = 'none';
          door.style.transform = `skewY(${-4 * open}deg) scaleX(${1 - 0.3 * open + rattling})`;
          $('light-spill').style.opacity = 0.8 * open;
          const edge = 600 + 400 * (1 - 0.3 * open);
          ctx.beginPath();
          ctx.rect(edge - 2, SEAM - (how === 'hangs' ? 0 : 30), 500, 540);
          ctx.clip();
          // The second one first: it stands behind.
          foods.map((food, i) => ({ food, i })).reverse().forEach(({ food, i }) => {
            const lean = elastic((t - 0.6 - 0.5 * i) / 0.75, 1.5) * (1 - smooth((t - 3.4 + 0.12 * i) / 0.25));
            if (lean <= 0) return;
            const left = t > 1.8 && t < 2.4;
            const arm = food.arms[2];
            const waves = how === 'waves' && t > 2.4 && t < 3.3;
            ctx.save();
            if (how === 'hangs') {
              // From the shelf above, head down.
              ctx.translate(edge - 60 + 118 * lean, SEAM - 6);
              ctx.rotate(Math.PI - 0.3 * lean + 0.05 * Math.sin(t * 3));
            } else {
              ctx.translate(edge - 74 + (how === 'pair' ? 128 + 14 * i : 142) * lean, how === 'pair' ? 742 - 214 * i : 650);
              ctx.rotate((0.34 + 0.08 * i) * lean);
            }
            const size = how === 'pair' ? 0.98 : 1.22;
            ctx.scale(size, size);
            ctx.translate(-100, -220);
            drawPuppet(ctx, food, {
              y: 0, sy: 1 + 0.03 * Math.sin(t * 5 + i), look: left ? [-7, 1] : t < 1.8 ? [7, 0] : how === 'pair' ? [0, i ? 7 : -7] : [2, 6], eyes: t > 1.05 + i && t < 1.15 + i ? 'shut' : 'wide', mouth: 'o', shadow: 0,
              arms: [{ x: -30, y: arm + 30 }, { x: 58, y: arm - (waves ? 56 + 14 * Math.sin(t * 22) : -20), bend: 0.2 }],
            });
            ctx.restore();
          });
        },
        end() {
          door.style.transition = door.style.transform = $('light-spill').style.opacity = '';
          if (isDoorOpen()) return;
          rattle();
          stage.play({ id: 'rock', lasts: 0.3, paint: (ctx, t) => carry(-7 * Math.exp(-9 * t) * Math.cos(t * 44), 0), end: () => carry(0, 0) });
        },
      });
    },

    // --- The motor

    /** It chokes three times, shakes, and starts again. */
    shudder() {
      onNoise('tousse');
      cat.peek(-1);
      const seed = Math.random() * 50;
      const [from, to] = SHIVERS_S;
      COUGHS_S.forEach((begins) => later(begins, () => rattle(0.7)));
      later(from, rattle);
      stage.play({
        id: 'rock',
        lasts: to + 0.45,
        paint(ctx, t) {
          let [x, y] = [0, 0];
          COUGHS_S.forEach((begins, i) => {
            const u = t - begins;
            if (u < 0) return;
            const kick = Math.exp(-8 * u) * [1, 0.7, 1.15][i];
            x += 11 * kick * Math.cos(u * 42) * (i % 2 ? -1 : 1);
            y -= 7 * kick * Math.abs(Math.sin(u * 21));
            spit(ctx, u, seed + i * 4, { size: 0.75 + 0.5 * kick, sides: i });
          });
          if (t > from && t < to) x += 4.6 * Math.sin((Math.PI * (t - from)) / (to - from)) * Math.sin(t * 74);
          const u = t - to;
          if (u > 0) y -= 9 * Math.exp(-9 * u) * Math.abs(Math.sin(u * 16)); // it settles
          carry(x, y);
          dim(COUGHS_S.some((begins) => t > begins + 0.03 && t < begins + 0.12) ? 0.25 : '');
        },
        end: settle,
      });
    },
    /** It has the hiccups: little jumps when nobody expects them, the last one bigger. */
    hiccup() {
      onNoise('hoquet');
      const seed = Math.random() * 50;
      later(0.1, () => cat.peek(-1));
      HICS_S.forEach((begins, i) => later(begins + 0.24, () => rattle(i === 3 ? 1.1 : 0.6)));
      stage.play({
        id: 'rock',
        lasts: HICS_S[3] + 1.2,
        paint(ctx, t) {
          let [y, push] = [0, 0];
          HICS_S.forEach((begins, i) => {
            const u = t - begins;
            if (u < 0) return;
            const big = [0.75, 0.55, 0.65, 1.2][i];
            y -= 30 * big * hop(u, 0.24) + 6 * big * hop(u - 0.24, 0.13);
            push += big * hop(u, 0.16) * 0.9;
            // A bubble of cold gets out between the doors.
            const side = i % 2 ? -1 : 1;
            const k = clamp((u - 0.03) / 0.85);
            if (k > 0 && k < 1) {
              at(ctx, 800 + side * (208 + 74 * out(k)), SEAM + y - 70 * k, { size: big * puffed(k) }, () => cloud(ctx, 38, { seed: seed + i, width: 6 }));
              at(ctx, 800 + side * (214 + 128 * out(k)), SEAM + 14 - 124 * k, { size: big * puffed(k) }, () => disc(ctx, 0, 0, 13, { fill: '#EAF7FB', width: 5 }));
            }
          });
          carry(0, y);
          swell(push);
          dim(HICS_S.some((begins) => t > begins && t < begins + 0.09) ? 0.3 : '');
        },
        end: settle,
      });
    },
    /** It slows down until it stops. Nothing. Then it needs two kicks to start again. */
    stall() {
      onNoise('cale');
      const seed = Math.random() * 50;
      later(STALLS_S + 0.15, () => cat.peek(-1)); // the silence wakes it up
      KICKS_S.forEach((begins, i) => later(begins, () => rattle(i ? 1.3 : 0.6)));
      stage.play({
        id: 'rock',
        lasts: KICKS_S[1] + 1.1,
        paint(ctx, t) {
          let [x, y] = [0, 0];
          if (t < STALLS_S) {
            const k = t / STALLS_S;
            x = 5.5 * (0.5 + k) * Math.sin(70 * t - 21 * t * t); // slower and slower, wider and wider
          }
          KICKS_S.forEach((begins, i) => {
            const u = t - begins;
            if (u > -0.22 && u < 0) x += 3 * Math.sin(t * 90);
            if (u < 0) return;
            const big = i ? 1.35 : 0.5;
            x += 9 * big * Math.exp(-7 * u) * Math.cos(u * 40);
            y -= 26 * big * hop(u, 0.24);
            spit(ctx, u, seed + i * 5, { size: 0.55 + 0.6 * big, n: i ? 6 : 2, sides: i });
          });
          carry(x, y);
          // The display goes out with it, and comes back in two blinks.
          const back = t - KICKS_S[1];
          dim(t < STALLS_S ? mix(1, 0.35, (t / STALLS_S) ** 2).toFixed(2) : back < 0.1 || (back > 0.2 && back < 0.3) ? 0.06 : '');
        },
        end: settle,
      });
    },

    // --- Against the door, from inside

    /** Something falls against it, or someone, and rolls. */
    bump() {
      onNoise('choc');
      const [x, y, seed] = [between([700, 900]), between([470, 660]), Math.random() * 9];
      const hits = KNOCKS_S.map((begins, i) => ({ begins, big: i ? 0.5 : 1, x: i ? x + (x > 800 ? -90 : 90) : x, y: i ? Math.min(740, y + 90) : y }));
      cat.startle(0.65);
      hits.forEach(({ begins, big }) => later(begins, () => rattle(1.6 * big)));
      stage.play({
        id: 'rock',
        lasts: 1.5,
        paint(ctx, t) {
          let [push, up, sway] = [0, 0, 0];
          for (const { begins, big, x: hx, y: hy } of hits) {
            const u = t - begins;
            if (u < 0) continue;
            push += big * Math.exp(-10 * u) * Math.cos(u * 26);
            up += big * 20 * hop(u, 0.2);
            sway += big * 6 * Math.exp(-7 * u) * Math.sin(u * 34);
            // The door swells where it was hit.
            at(ctx, hx, hy, { size: big }, () => {
              if (u < 0.12) burst(ctx, 78 + 240 * u, { n: 10, seed, fill: '#EAF7FB', width: 9 });
              ring(ctx, u, seed);
            });
          }
          // Dust comes off the top.
          for (let i = 0; i < 9; i++) {
            const side = i % 2 ? 1 : -1;
            const k = clamp((t - 0.04 - 0.1 * noise(seed + i)) / 0.9);
            if (k > 0 && k < 1) at(ctx, 800 + side * (204 + 34 * k + 20 * noise(seed + i + 4)), 100 + 120 * noise(seed + i + 8) + 260 * k * k, {}, () => disc(ctx, 0, 0, (5 + 6 * noise(seed + i)) * (1 - k * 0.7), { fill: '#C6D6DC', width: 3 }));
          }
          carry(sway, -up);
          swell(push);
        },
        end: settle,
      });
    },
    /** Someone knocks to get out, waits, and knocks again. */
    knock() {
      onNoise('toctoc');
      const [x, y] = [between([760, 890]), between([480, 620])];
      later(0.25, () => cat.peek(1));
      TAPS_S.forEach((begins, i) => later(begins, () => i % 2 || rattle(0.45)));
      stage.play({
        id: 'rock',
        lasts: TAPS_S[4] + 0.6,
        paint(ctx, t) {
          let push = 0;
          TAPS_S.forEach((begins, i) => {
            const u = t - begins;
            if (u < 0) return;
            const big = [0.9, 0.75, 1, 0.9, 1.15][i];
            push += 0.62 * big * Math.exp(-17 * u) * Math.cos(u * 30);
            // Three lines on each side of the fist, as in comics.
            const k = out(u / 0.32);
            if (k >= 1) return;
            at(ctx, x + 6 * (i % 2 ? 1 : -1), y, { size: big }, () => {
              ctx.beginPath();
              for (const side of [-1, 1]) {
                for (const a of [-0.5, 0, 0.5]) {
                  const [from, to] = [40 + 34 * k, 64 + 52 * k + (a ? 0 : 14)];
                  ctx.moveTo(side * Math.cos(a) * from, Math.sin(a) * from);
                  ctx.lineTo(side * Math.cos(a) * to, Math.sin(a) * to);
                }
              }
              ink(ctx, { stroke: '#0A1820', width: 18 * (1 - k) + 1 });
              ink(ctx, { stroke: '#FFFFFF', width: 8 * (1 - k) });
              if (u < 0.09) disc(ctx, 0, 0, 30 + 60 * u, { fill: '#EAF7FB', width: 8 });
            });
          });
          carry(2.4 * push, 0);
          swell(push);
        },
        end: settle,
      });
    },
    /** Everything comes down, shelf after shelf, and a lid gets out from under the fridge. */
    tumble() {
      onNoise('degringole');
      const seed = Math.random() * 9;
      const hits = TUMBLES_S.map((begins, i) => ({ begins, big: [0.7, 0.45, 0.6, 0.45, 0.95, 0.5][i], x: 800 + (i % 2 ? 1 : -1) * (50 + 60 * noise(seed + i)), y: 370 + 72 * i }));
      cat.startle(0.75);
      hits.forEach(({ begins, big }) => later(begins, () => rattle(1.2 * big)));
      const [from, to] = SPINS_S;
      stage.play({
        id: 'rock',
        lasts: to + 1.5,
        paint(ctx, t) {
          let [push, up, sway] = [0, 0, 0];
          hits.forEach(({ begins, big, x, y }, i) => {
            const u = t - begins;
            if (u < 0) return;
            push += big * Math.exp(-12 * u) * Math.cos(u * 28);
            up += big * 13 * hop(u, 0.16);
            sway += big * 6 * Math.exp(-8 * u) * Math.sin(u * 36) * (i % 2 ? 1 : -1);
            at(ctx, x, y, { size: 0.85 * big }, () => {
              if (u < 0.1) burst(ctx, 72 + 240 * u, { n: 9, seed: seed + i, fill: '#EAF7FB', width: 9 });
              ring(ctx, u, seed + i, { n: 8, near: 50 });
            });
          });
          carry(sway, -up);
          swell(push);
          // The lid rolls out, spins on itself, lies flat; then something pulls it back.
          const roll = t - (from - 0.42);
          if (roll < 0) return;
          const spun = clamp((t - from) / (to - from));
          const gone = smooth((t - to - 0.75) / 0.45) ** 2;
          const x = mix(mix(950, 1104, out(roll / 0.62)), 940, gone);
          const upright = (1 - spun) ** 0.8;
          const turn = 11 * (t - from) + 30 * spun * spun;
          ctx.beginPath();
          ctx.rect(1004, 700, 500, 200);
          ctx.clip();
          at(ctx, x, 838, {}, () => {
            ctx.beginPath();
            ctx.ellipse(0, 4, 40, 9, 0, 0, 2 * Math.PI);
            ctx.fillStyle = '#071219';
            ctx.fill();
            const wide = roll < 0.42 ? 1 : mix(Math.max(0.16, Math.abs(Math.cos(turn))), 1, smooth(spun));
            const high = mix(1, 0.3, 1 - upright);
            ctx.translate(0, -36 * high + 4);
            ctx.rotate(roll < 0.42 ? 5 * roll : 0.24 * upright * Math.sin(turn));
            ctx.scale(wide, high);
            disc(ctx, 0, 0, 36, { fill: '#D9A54A', width: 8 });
            ctx.beginPath();
            ctx.arc(0, 0, 21, 0, 2 * Math.PI);
            ink(ctx, { stroke: '#A8742A', width: 6 });
          });
        },
        end: settle,
      });
    },

    // --- Elsewhere in the kitchen

    /** The tap drips. */
    drip() {
      onNoise('robinet');
      later(DROPS_S[0], () => cat.peek(-1));
      const seed = Math.random() * 9;
      const [x, from] = TAP;
      const FALLS = 0.2;
      stage.play({
        id: 'drip',
        lasts: DROPS_S[2] + 1.3,
        paint(ctx, t) {
          DROPS_S.forEach((lands, i) => {
            const big = [1.5, 1.3, 2][i];
            const leaves = lands - FALLS;
            const born = Math.max(i ? DROPS_S[i - 1] : 0, leaves - 0.55);
            const u = t - lands;
            if (t > born && u < 0) {
              const swollen = smooth((t - born) / (leaves - born));
              const fall = clamp((t - leaves) / FALLS) ** 2;
              const r = 11 * big * swollen;
              at(ctx, x, mix(from + 6 * swollen, TOP - 8, fall), {}, () => {
                ctx.beginPath();
                ctx.moveTo(0, -r * (1.7 + 0.8 * fall));
                ctx.quadraticCurveTo(r * 1.4, 0, 0, r);
                ctx.quadraticCurveTo(-r * 1.4, 0, 0, -r * (1.7 + 0.8 * fall));
                ink(ctx, { fill: '#8FD6F5', width: 5 });
              });
            }
            if (u < 0) return;
            // A crown, and a ring that widens.
            const k = clamp(u / 0.5);
            if (k < 1) {
              for (let n = 0; n < 7; n++) {
                const a = -Math.PI * (0.12 + (0.76 * n) / 6);
                const far = (50 + 24 * noise(seed + n + i)) * big;
                at(ctx, x + Math.cos(a) * far * k, TOP + Math.sin(a) * far * 1.5 * k + 95 * big * k * k, {}, () => disc(ctx, 0, 0, 7 * big * (1 - k * 0.6), { fill: '#8FD6F5', width: 4 }));
              }
            }
          });
          // What is left on the worktop, which dries.
          const wet = DROPS_S.reduce((sum, lands) => sum + smooth((t - lands) / 0.25), 0) * (1 - smooth((t - DROPS_S[2] - 0.75) / 0.5));
          if (wet <= 0) return;
          const last = Math.min(...DROPS_S.map((lands) => (t < lands ? 9 : t - lands)));
          ctx.beginPath();
          ctx.ellipse(x, TOP + 5, 22 + 17 * wet + 10 * Math.exp(-6 * last) * Math.sin(last * 30), 4 + 2 * wet, 0, 0, 2 * Math.PI);
          ink(ctx, { fill: '#8FD6F5', width: 4 });
        },
      });
    },
    /** The kettle, which nobody put on: its lid rattles, it whistles, and holds its breath again. */
    kettle() {
      onNoise('bouilloire');
      later(0.35, () => cat.peek(1));
      const seed = Math.random() * 9;
      const [from, to] = WHISTLES_S;
      const [pot, lid] = [$('kettle').style, $('kettle-lid').style];
      stage.play({
        id: 'kettle',
        lasts: to + 1,
        paint(ctx, t) {
          const heat = smooth(t / from) * (1 - smooth((t - to) / 0.3));
          const u = t - to;
          pot.translate = `${(4 * heat * Math.sin(t * 71)).toFixed(2)}px ${(-11 * heat * Math.abs(Math.sin(t * 27))).toFixed(2)}px`;
          pot.rotate = `${(4.5 * heat * Math.sin(t * 27)).toFixed(2)}deg`;
          // The lid jumps, then comes down for good.
          const jump = 14 * heat * Math.abs(Math.sin(t * 34)) + 46 * hop(u + 0.03, 0.15);
          lid.translate = `0 ${(-jump).toFixed(2)}px`;
          // Steam: little puffs first, a jet while it whistles.
          for (let i = 0; i < 20; i++) {
            const born = 0.12 + i * 0.13;
            const isJet = born > from;
            if (born > to) break;
            const k = clamp((t - born) / (isJet ? 1 : 0.6));
            if (k <= 0 || k >= 1) continue;
            const far = isJet ? 210 : 56;
            const size = (isJet ? mix(0.35, 1.25, out(k)) : 0.5) * clamp(k * 8) * (1 - smooth((k - 0.55) / 0.45));
            at(ctx, SPOUT[0] + 16 + far * out(k), SPOUT[1] - 10 - (isJet ? 84 : 40) * k - 50 * k * k + 16 * (noise(seed + i + 5) - 0.5), { size }, () => cloud(ctx, 34, { seed: i, width: 5 }));
          }
          if (t < from || t > to) return;
          // The whistle, seen: over the lid, clear of the steam.
          ctx.beginPath();
          for (const [n, a] of [-2.35, -1.75, -1.15].entries()) {
            const [near, far] = [92, 122 + 10 * Math.sin(t * 40 + n)];
            ctx.moveTo(1194 + Math.cos(a) * near, 500 + Math.sin(a) * near);
            ctx.lineTo(1194 + Math.cos(a) * far, 500 + Math.sin(a) * far);
          }
          ink(ctx, { stroke: '#0A1820', width: 15 });
          ink(ctx, { stroke: '#FFFFFF', width: 7 });
        },
        end: () => (pot.translate = pot.rotate = lid.translate = ''),
      });
    },
    /** A shooting star, and what it leaves behind. */
    star() {
      const y = between([116, 160]);
      cat.peek(-1);
      stage.play({
        id: 'star',
        lasts: 1.9,
        paint(ctx, t) {
          const k = smooth(t / 1.05);
          const where = (u) => [mix(424, 118, u), y + 130 * u * u + 20 * u];
          const shine = Math.sin(Math.PI * clamp(t / 1.5));
          // The window lights up a little, and so does what is under it.
          ctx.fillStyle = `rgb(190 230 255 / ${0.2 * shine})`;
          ctx.fillRect(157, 103, 246, 236);
          ctx.beginPath();
          ctx.moveTo(157, 346);
          ctx.lineTo(403, 346);
          ctx.lineTo(500, 536);
          ctx.lineTo(110, 536);
          ctx.closePath();
          ctx.fillStyle = `rgb(190 230 255 / ${0.1 * shine})`;
          ctx.fill();
          ctx.save();
          ctx.beginPath();
          ctx.rect(157, 103, 246, 236);
          ctx.clip();
          for (let i = 0; i < 16; i++) {
            const [from, to] = [k - 0.028 * (i + 1), k - 0.028 * i].map((u) => where(Math.max(0, u)));
            ctx.beginPath();
            ctx.moveTo(...from);
            ctx.lineTo(...to);
            ink(ctx, { stroke: `rgb(243 239 213 / ${(1 - i / 16) * (1 - smooth((t - 1) / 0.2))})`, width: 13 * (1 - i / 17) });
          }
          for (let i = 0; i < 9; i++) {
            const born = 0.1 + 0.09 * i;
            const u = clamp((t - born) / 0.8);
            const [X, Y] = where(smooth(born / 1.05));
            if (u > 0 && u < 1) at(ctx, X + 10 * (noise(i) - 0.5), Y + 34 * u, { rot: t * 3 + i, size: Math.sin(Math.PI * u) }, () => star(ctx, 11, { fill: i % 2 ? '#FFFFFF' : '#FFE7A0', width: 0 }));
          }
          if (t < 1.05) at(ctx, ...where(k), { rot: t * 7 }, () => star(ctx, 27, { fill: '#FFFFFF', width: 0 }));
          // The bars of the window are in front.
          ctx.beginPath();
          ctx.moveTo(280, 96);
          ctx.lineTo(280, 346);
          ctx.moveTo(150, 221);
          ctx.lineTo(410, 221);
          ink(ctx, { stroke: '#35596A', width: 12 });
          ctx.restore();
        },
      });
    },
  };

  const isKept = { peep: () => CHOSEN.peeps, ...Object.fromEntries(Object.entries(FAMILIES).flatMap(([family, names]) => names.map((name) => [name, () => CHOSEN[family]]))) };
  const families = createBag(Object.keys(FAMILIES));
  const bags = Object.fromEntries(Object.entries(FAMILIES).map(([family, names]) => [family, createBag(names)]));
  return {
    /** Plays this one, unless its family is turned off. */
    play: (name, how) => isKept[name]() && IDLES[name](how),
    /** Something that matters begins: everything goes back to its place. 'rock' last, since closing the door rocks the fridge. */
    stop: () => ['peep', 'drip', 'kettle', 'star', 'rock'].forEach((id) => stage.stop(id)),
    /** Plays one drawn by lot. */
    next() {
      const others = Object.keys(FAMILIES).filter((family) => CHOSEN[family]);
      if (!others.length || (CHOSEN.peeps && Math.random() < 0.5)) return void (CHOSEN.peeps && IDLES.peep());
      let family = families();
      while (!CHOSEN[family]) family = families();
      IDLES[bags[family]()]();
    },
  };
}
