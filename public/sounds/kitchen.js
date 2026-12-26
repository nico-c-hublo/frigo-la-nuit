// What the kitchen does by itself, computed like the sounds of synth.js. Each noise has its picture in
// effects/idles.js and follows the same timings. `p` changes the pitch a little: never twice quite the same.
import { COUGHS_S, DROPS_S, HICS_S, KICKS_S, KNOCKS_S, SHIVERS_S, SHUTS_S, SPINS_S, STALLS_S, TAPS_S, TUMBLES_S, WHISTLES_S } from '../effects/timing.js';
import { bell, hiss, metal, tone } from './synth.js';

/** The motor chokes: a hoarse breath over a low knock, high enough to be heard on a TV. */
function cough(ctx, out, t, p, loud = 1, dur = 0.3) {
  tone(ctx, out, t, { f: 128 * p, to: 62 * p, dur, hold: dur * 0.3, gain: 0.5 * loud, type: 'sawtooth', low: 620, attack: 0.012 });
  tone(ctx, out, t, { f: 170 * p, to: 80 * p, dur: 0.12, gain: 0.45 * loud });
  hiss(ctx, out, t, { f: 760 * p, to: 330 * p, dur: dur * 1.2, gain: 0.75 * loud, q: 1.1, attack: 0.012 });
}
/** One turn of the motor. */
function putt(ctx, out, t, f, dur, gain) {
  tone(ctx, out, t, { f, dur, gain, type: 'sawtooth', low: 480 });
  hiss(ctx, out, t, { f: 1900, dur: 0.02, gain: gain * 0.6, q: 4 });
}
/** Something against the door, from inside. */
function thud(ctx, out, t, f, loud, dur = 0.2) {
  tone(ctx, out, t, { f, to: 58, dur, gain: 0.95 * loud, attack: 0.002 });
  hiss(ctx, out, t, { f: 420, to: 180, dur: 0.13, gain: 0.95 * loud, q: 0.8 });
}

export const KITCHEN = {
  tousse(ctx, out, t, p) {
    COUGHS_S.forEach((at, i) => cough(ctx, out, t + at, p, [0.85, 0.6, 1][i], [0.26, 0.17, 0.34][i]));
    // It shakes, faster and faster, then catches.
    const [from, to] = SHIVERS_S;
    let at = from;
    for (let gap = 0.085; at < to - 0.05; gap = Math.max(0.045, gap * 0.94)) {
      const k = (at - from) / (to - from);
      putt(ctx, out, t + at, (92 + 34 * k) * p, gap, 0.16 + 0.12 * k);
      at += gap;
    }
    tone(ctx, out, t + to, { f: 120 * p, to: 56, dur: 0.22, gain: 0.5, type: 'triangle' });
    hiss(ctx, out, t + to, { f: 520, dur: 0.07, gain: 0.4 });
  },
  hoquet(ctx, out, t, p) {
    HICS_S.forEach((at, i) => {
      const loud = [0.8, 0.6, 0.7, 1.1][i];
      const f = [235, 262, 250, 290][i] * p;
      tone(ctx, out, t + at, { f, to: f * 2.1, dur: 0.12, hold: 0.05, gain: 0.5 * loud, type: 'sawtooth', low: 1500, attack: 0.008 });
      hiss(ctx, out, t + at + 0.1, { f: 1500 * p, dur: 0.035, gain: 0.35 * loud, q: 2 }); // it is cut short
      thud(ctx, out, t + at + 0.22, 150, 0.4 * loud, 0.12); // and falls back
    });
    hiss(ctx, out, t + HICS_S[3] + 0.5, { f: 900, to: 420, dur: 0.6, gain: 0.22, q: 0.9, attack: 0.15 }); // relief
  },
  cale(ctx, out, t, p) {
    let at = 0;
    for (let gap = 0.05; at < STALLS_S; gap *= 1.17) {
      const k = at / STALLS_S;
      putt(ctx, out, t + at, (124 - 62 * k) * p, Math.min(0.16, gap * 1.1), 0.34 - 0.08 * k);
      at += gap;
    }
    tone(ctx, out, t + STALLS_S, { f: 90 * p, to: 44, dur: 0.3, gain: 0.4, type: 'triangle' });
    // Nothing. Then a kick, for nothing, and another.
    KICKS_S.forEach((kick, i) => {
      for (let n = 0; n < 4; n++) putt(ctx, out, t + kick - 0.22 + n * 0.055, (100 + 12 * n) * p, 0.05, 0.2);
      cough(ctx, out, t + kick, p * (i ? 1.12 : 0.94), i ? 1 : 0.6, i ? 0.36 : 0.16);
    });
  },
  choc(ctx, out, t, p) {
    // Something heavy against the door, the bottles that answer, and it rolls once.
    KNOCKS_S.forEach((at, i) => {
      const loud = i ? 0.45 : 1;
      thud(ctx, out, t + at, (i ? 190 : 165) * p, loud, i ? 0.2 : 0.34);
      metal(ctx, out, t + at + 0.015, { f: (i ? 410 : 330) * p, dur: 0.5, gain: 0.07 * loud, ratios: [1, 1.71, 2.83] });
      [0.05, 0.13, 0.2].forEach((late, n) => bell(ctx, out, t + at + late, (1750 + 420 * ((n * 2 + i) % 3)) * p, 0.3, (0.045 * loud) / (1 + n * 0.5)));
    });
  },
  toctoc(ctx, out, t, p) {
    TAPS_S.forEach((at, i) => {
      const loud = [0.9, 0.75, 1, 0.85, 1.1][i];
      tone(ctx, out, t + at, { f: 340 * p, to: 190 * p, dur: 0.09, gain: 0.8 * loud, attack: 0.002 });
      hiss(ctx, out, t + at, { f: 850 * p, dur: 0.045, gain: 0.8 * loud, q: 1.6 });
      metal(ctx, out, t + at, { f: 520 * p, dur: 0.16, gain: 0.06 * loud, ratios: [1, 1.71, 2.83] });
    });
  },
  degringole(ctx, out, t, p) {
    TUMBLES_S.forEach((at, i) => {
      const loud = [0.7, 0.45, 0.6, 0.45, 0.9, 0.5][i];
      thud(ctx, out, t + at, (250 - 22 * i) * p, loud, 0.18);
      if (i % 2) bell(ctx, out, t + at + 0.01, (1500 + 260 * i) * p, 0.35, 0.07);
      else metal(ctx, out, t + at + 0.01, { f: (520 - 40 * i) * p, dur: 0.4, gain: 0.1, ratios: [1, 1.71, 2.83] });
    });
    // The lid, faster and faster, lower and lower.
    const [from, to] = SPINS_S;
    let at = from;
    for (let gap = 0.15; at < to - 0.02; gap = Math.max(0.022, gap * 0.9)) {
      const left = 1 - (at - from) / (to - from);
      metal(ctx, out, t + at, { f: (980 + 240 * (1 - left)) * p, dur: 0.1, gain: 0.04 + 0.13 * left, ratios: [1, 1.48, 2.7] });
      at += gap;
    }
    hiss(ctx, out, t + to, { f: 1300, dur: 0.05, gain: 0.3 });
  },
  robinet(ctx, out, t, p) {
    DROPS_S.forEach((at, i) => {
      const f = [820, 1020, 690][i] * p;
      tone(ctx, out, t + at, { f, to: f * 1.9, dur: 0.07, gain: 0.5, attack: 0.002 });
      tone(ctx, out, t + at + 0.055, { f: f * 1.35, to: f * 2.3, dur: 0.09, gain: 0.26, attack: 0.003 });
      hiss(ctx, out, t + at, { f: 3200, dur: 0.03, gain: 0.16, q: 1.4 });
    });
  },
  bouilloire(ctx, out, t, p) {
    const [from, to] = WHISTLES_S;
    for (let i = 0; i * 0.085 < to; i++) metal(ctx, out, t + i * 0.085 + 0.02 * (i % 2), { f: (i % 3 ? 1250 : 1420) * p, dur: 0.07, gain: i * 0.085 < from ? 0.12 : 0.05, ratios: [1, 1.48, 2.7] });
    tone(ctx, out, t + from - 0.15, { f: 620 * p, to: 1240 * p, dur: 0.5, hold: 0.4, gain: 0.15, attack: 0.2 });
    tone(ctx, out, t + from + 0.3, { f: 1240 * p, dur: to - from - 0.25, hold: to - from - 0.45, gain: 0.15, attack: 0.05, vibrato: 0.02 });
    tone(ctx, out, t + to - 0.02, { f: 1240 * p, to: 520 * p, dur: 0.45, gain: 0.13, attack: 0.02 });
    hiss(ctx, out, t + 0.2, { f: 2600, to: 3600, dur: to + 0.1, gain: 0.3, q: 0.8, attack: from });
    metal(ctx, out, t + to + 0.12, { f: 700 * p, dur: 0.3, gain: 0.14 }); // the lid falls back
  },
  grince(ctx, out, t, p) {
    let at = 0.02;
    for (let i = 0; at < 0.55; i++) {
      const k = at / 0.55;
      tone(ctx, out, t + at, { f: (330 + 260 * k + 40 * (i % 2)) * p, dur: 0.05, gain: 0.2, type: 'sawtooth', low: 1500 });
      hiss(ctx, out, t + at, { f: (900 + 700 * k) * p, dur: 0.04, gain: 0.4, q: 9 });
      at += 0.046 - 0.018 * k;
    }
    thud(ctx, out, t + SHUTS_S, 150 * p, 0.5, 0.16);
    hiss(ctx, out, t + SHUTS_S - 0.05, { f: 1100, to: 500, dur: 0.12, gain: 0.35, q: 1 }); // the seal
  },
};
