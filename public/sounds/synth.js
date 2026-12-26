// Sounds computed by the browser: no file, no licence. One function per moment of the game.
// Each one receives the audio context, where to send the sound, when to start, and sometimes a rank.

const hz = (note) => 440 * 2 ** ((note - 69) / 12); // MIDI number: 60 is middle C

export function tone(ctx, out, at, { f, to = f, dur, gain = 0.3, type = 'sine', attack = 0.005, low, hold = 0, vibrato = 0 }) {
  const osc = new OscillatorNode(ctx, { type, frequency: f });
  osc.frequency.setValueAtTime(f, at);
  if (to !== f) osc.frequency.exponentialRampToValueAtTime(to, at + dur);
  const env = new GainNode(ctx, { gain: 0 });
  env.gain.setValueAtTime(0, at);
  env.gain.linearRampToValueAtTime(gain, at + attack);
  env.gain.setValueAtTime(gain, at + attack + hold);
  env.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(dur, attack + hold + 0.01));
  if (vibrato) {
    const lfo = new OscillatorNode(ctx, { frequency: 5.5 });
    lfo.connect(new GainNode(ctx, { gain: f * vibrato })).connect(osc.frequency);
    lfo.start(at + dur * 0.3);
    lfo.stop(at + dur);
  }
  (low ? osc.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: low, Q: 2 })) : osc).connect(env).connect(out);
  osc.start(at);
  osc.stop(at + dur + 0.05);
}

const noises = new WeakMap();
function noiseOf(ctx) {
  if (!noises.has(ctx)) {
    const buffer = new AudioBuffer({ length: ctx.sampleRate * 2, sampleRate: ctx.sampleRate });
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noises.set(ctx, buffer);
  }
  return noises.get(ctx);
}

export function hiss(ctx, out, at, { f, to = f, dur, gain = 0.3, q = 1, type = 'bandpass', attack = 0.003 }) {
  const source = new AudioBufferSourceNode(ctx, { buffer: noiseOf(ctx), loop: true });
  const filter = new BiquadFilterNode(ctx, { type, Q: q, frequency: f });
  filter.frequency.setValueAtTime(f, at);
  filter.frequency.exponentialRampToValueAtTime(to, at + dur);
  const env = new GainNode(ctx, { gain: 0 });
  env.gain.setValueAtTime(0, at);
  env.gain.linearRampToValueAtTime(gain, at + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  source.connect(filter).connect(env).connect(out);
  source.start(at, (at * 7.3) % 1.5);
  source.stop(at + dur + 0.05);
}

// Metal and glass: partials that are not in tune with each other.
export const metal = (ctx, out, at, { f, dur, gain, ratios = [1, 1.62, 2.53, 3.72, 5.4] }) =>
  ratios.forEach((r, i) => tone(ctx, out, at, { f: f * r, dur: dur / (1 + i * 0.5), gain: gain / (1 + i * 0.8), attack: 0.002 }));
export const bell = (ctx, out, at, f, dur = 0.9, gain = 0.22) => metal(ctx, out, at, { f, dur, gain, ratios: [1, 2, 3.01, 4.2] });
const pluck = (ctx, out, at, note, gain = 0.4) => tone(ctx, out, at, { f: hz(note), dur: 0.35, gain, type: 'triangle', low: 2400 });
const brass = (ctx, out, at, note, dur, gain = 0.16, more = {}) =>
  tone(ctx, out, at, { f: hz(note), dur, gain, type: 'sawtooth', attack: 0.03, hold: dur * 0.5, low: 1500, ...more });
const pop = (ctx, out, at, f, gain = 0.45) => tone(ctx, out, at, { f, to: f * 2.6, dur: 0.09, gain, attack: 0.002 });
const tick = (ctx, out, at, f, gain = 0.6) => {
  hiss(ctx, out, at, { f, dur: 0.035, gain, q: 6 });
  tone(ctx, out, at, { f: f * 0.8, dur: 0.03, gain: gain * 0.4, attack: 0.001 });
};

export const SYNTH = {
  arrivee(ctx, out, t) {
    pop(ctx, out, t, 260);
    pop(ctx, out, t + 0.1, 420);
  },
  debut(ctx, out, t) {
    [50, 53, 57, 56].forEach((note, i) => pluck(ctx, out, t + i * 0.22, note + 12));
    pluck(ctx, out, t + 0.88, 50);
    hiss(ctx, out, t + 1.35, { f: 5200, to: 4200, dur: 0.7, gain: 0.25, q: 0.8, attack: 0.08 }); // « Chut »
  },
  porte(ctx, out, t) {
    for (const start of [0, 0.95]) for (let i = 0; i < 3; i++) tone(ctx, out, t + start + i * 0.17, { f: 1980, dur: 0.12, hold: 0.07, gain: 0.16, type: 'square', low: 3800 });
    hiss(ctx, out, t, { f: 320, to: 900, dur: 2.2, gain: 0.4, q: 3, attack: 0.5 }); // the cold going out
  },
  lumiere(ctx, out, t) {
    for (const [at, dur] of [[0, 0.07], [0.1, 0.05], [0.19, 0.16]]) {
      tone(ctx, out, t + at, { f: 100, dur, hold: dur * 0.7, gain: 0.3, type: 'sawtooth' });
      hiss(ctx, out, t + at, { f: 3800, dur, gain: 0.5, q: 0.7 });
    }
    metal(ctx, out, t + 0.36, { f: 2700, dur: 0.25, gain: 0.12 });
    tone(ctx, out, t + 0.4, { f: 240, to: 38, dur: 1.1, hold: 0.3, gain: 0.4, type: 'triangle' });
  },
  corps(ctx, out, t) {
    [[0, 0.2, 43], [0.3, 0.2, 43], [0.6, 1.4, 39]].forEach(([at, dur, note]) => {
      for (const up of [0, 12, 18, 24]) brass(ctx, out, t + at, note + up, dur, 0.13);
      tone(ctx, out, t + at, { f: 110, to: 45, dur: 0.4, gain: 0.5 });
    });
  },
  minuteur(ctx, out, t) {
    for (let i = 0; i < 26; i++) metal(ctx, out, t + i * 0.045, { f: i % 2 ? 2350 : 2210, dur: i === 25 ? 0.9 : 0.16, gain: 0.13, ratios: [1, 1.48, 2.7] });
    tick(ctx, out, t, 1200);
  },
  vote(ctx, out, t, rank = 0) {
    pop(ctx, out, t, 240 * 2 ** ((rank * 2) / 12));
    hiss(ctx, out, t, { f: 1500, dur: 0.03, gain: 0.2 });
  },
  poubelle(ctx, out, t) {
    tone(ctx, out, t, { f: 1500, to: 260, dur: 0.65, hold: 0.5, gain: 0.14 }); // the fall
    [[0.7, 0.3], [0.95, 0.16], [1.08, 0.1], [1.15, 0.06]].forEach(([at, gain]) => {
      metal(ctx, out, t + at, { f: 310, dur: 0.7, gain });
      hiss(ctx, out, t + at, { f: 900, dur: 0.08, gain: gain * 1.6 });
    });
  },
  moisi(ctx, out, t) {
    [55, 59, 62].forEach((note) => brass(ctx, out, t, note + 12, 0.16));
    [60, 64, 67].forEach((note) => brass(ctx, out, t + 0.2, note + 12, 1.1));
    [84, 88, 91, 96].forEach((note, i) => bell(ctx, out, t + 0.35 + i * 0.09, hz(note), 0.7, 0.09));
  },
  sain(ctx, out, t) {
    [65, 64, 63].forEach((note, i) => brass(ctx, out, t + i * 0.42, note - 7, 0.36, 0.28, { low: 900 }));
    brass(ctx, out, t + 1.26, 62 - 7, 1.1, 0.28, { low: 800, vibrato: 0.03 });
  },
  personne(ctx, out, t) {
    // Crickets, and nothing else.
    for (const start of [0, 0.62, 1.24]) for (let i = 0; i < 4; i++) tone(ctx, out, t + start + i * 0.055, { f: 4300, dur: 0.045, gain: 0.3, attack: 0.012 });
  },
  sauve(ctx, out, t) {
    [60, 64, 67, 72, 76, 79].forEach((note, i) => bell(ctx, out, t + i * 0.11, hz(note + 12), 1, 0.2));
    [60, 64, 67, 72].forEach((note) => brass(ctx, out, t + 0.7, note, 1.3, 0.09));
    [96, 100, 103, 108].forEach((note, i) => bell(ctx, out, t + 0.95 + i * 0.08, hz(note), 0.6, 0.06));
  },
  perdu(ctx, out, t) {
    [60, 59, 58, 57, 56, 55].forEach((note, i) => brass(ctx, out, t + i * 0.19, note - 12, 0.15, 0.32, { low: 1000 }));
    [0, 0.24, 0.45, 0.63].forEach((at, i) => tone(ctx, out, t + 1.4 + at, { f: hz(50 - i), to: hz(45 - i), dur: 0.2, hold: 0.08, gain: 0.36, type: 'sawtooth', low: 700 })); // a laugh
  },
  repare(ctx, out, t) {
    tone(ctx, out, t, { f: 140, to: 60, dur: 0.16, gain: 0.7 });
    hiss(ctx, out, t, { f: 500, dur: 0.07, gain: 0.5 });
    bell(ctx, out, t + 0.2, hz(79), 0.6);
    bell(ctx, out, t + 0.34, hz(84), 1);
  },
  presse(ctx, out, t) {
    let at = 0;
    for (let i = 0; i < 12; i++) {
      tick(ctx, out, t + at, i % 2 ? 1500 : 2000);
      at += 0.42 - i * 0.026;
    }
  },
  tictac(ctx, out, t) {
    for (let i = 0; i < 5; i++) {
      tick(ctx, out, t + i, 1900);
      tick(ctx, out, t + i + 0.5, 1300, 0.45);
    }
  },
  film(ctx, out, t) {
    // The three bites of public/characters/styles/demarche.js.
    [0.27, 0.42, 0.57].forEach((at, i) => {
      for (let k = 0; k < 6; k++) hiss(ctx, out, t + at + k * 0.014, { f: 1300 + ((k * 977 + i * 400) % 2200), dur: 0.03, gain: 0.8, q: 2 });
    });
    tone(ctx, out, t + 0.95, { f: 420, to: 110, dur: 0.18, gain: 0.45 }); // gulp
  },
  ambiance(ctx, out, t, _rank, dur = 5) {
    for (const [f, gain] of [[50, 0.3], [100, 0.24], [151, 0.09], [200, 0.05]]) tone(ctx, out, t, { f, dur: dur + 0.1, hold: dur - 0.7, attack: 0.6, gain, type: 'triangle' });
    hiss(ctx, out, t + dur, { f: 180, dur: 0.16, gain: 0.7 }); // the motor stops with a jolt
    tone(ctx, out, t + dur, { f: 75, to: 45, dur: 0.2, gain: 0.5 });
  },
};
