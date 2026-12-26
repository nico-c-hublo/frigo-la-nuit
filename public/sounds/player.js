// Plays the sounds. It does not decide when: see tv/ears.js for the game, and the page of maquettes/sons/.
import { CHOSEN } from './chosen.js';
import { KENNEY } from './cues.js';
import { KITCHEN } from './kitchen.js';
import { SYNTH } from './synth.js';

// Volumes that bring the computed sounds to the level of the others. Measured, then lowered by hand for the
// shrill ones, the very short ones, and the motor, which stays in the background.
const LEVEL = {
  porte: 1.5, lumiere: 0.86, corps: 1, minuteur: 1.8, vote: 1.6, poubelle: 1.26, moisi: 1.29, sain: 1.39, personne: 1.3,
  sauve: 1.5, perdu: 1.17, repare: 1.24, presse: 2, tictac: 2, debut: 1.8, film: 1.8, arrivee: 1.8, ambiance: 0.35,
  tousse: 0.76, hoquet: 0.9, cale: 0.7, choc: 0.62, toctoc: 0.85, degringole: 0.85, robinet: 1.35, bouilloire: 0.75, grince: 1.25,
};
const LOOPED = 'ambiance';
const FOREVER = 4 * 3600; // s: longer than any evening

/** The same sound, whose end melts into its beginning: it can go round and round without a gap. */
function looped(ctx, buffer) {
  const rate = buffer.sampleRate;
  const edge = Math.round(0.06 * rate); // an MP3 begins and ends with a little silence
  const fade = Math.round(0.5 * rate);
  const from = buffer.getChannelData(0).subarray(edge, buffer.length - edge);
  const loop = ctx.createBuffer(1, from.length - fade, rate);
  const to = loop.getChannelData(0);
  to.set(from.subarray(0, to.length));
  for (let i = 0; i < fade; i++) to[i] = from[i] * Math.sqrt(i / fade) + from[to.length + i] * Math.sqrt(1 - i / fade);
  return loop;
}

/** `all` also loads the sounds that were not chosen, for the page where one compares them. */
export function createPlayer({ all = false, onChange = () => {} } = {}) {
  const ctx = new AudioContext();
  const volume = new GainNode(ctx);
  volume.connect(new DynamicsCompressorNode(ctx, { threshold: -10, ratio: 6 })).connect(ctx.destination);
  let bus = null; // everything being played goes through it
  const last = new Map(); // moment -> where its latest sound comes out
  const files = new Map(); // name -> AudioBuffer

  async function load(id, name) {
    const response = await fetch(new URL(`./kenney/${name}.mp3`, import.meta.url));
    if (!response.ok) throw new Error(`Son introuvable : ${name}`);
    const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
    files.set(name, id === LOOPED ? looped(ctx, buffer) : buffer);
  }
  const wanted = Object.entries(KENNEY).filter(([id]) => all || CHOSEN[id] === 'kenney');
  const names = new Map(wanted.flatMap(([id, sounds]) => sounds.map(([name]) => [name, id])));
  /** A missing sound is no reason to stop the game: it is only told. */
  const ready = Promise.all([...names].map(([name, id]) => load(id, name).catch((error) => console.warn(error.message))));

  function fade(node) {
    const now = ctx.currentTime;
    node.gain.cancelScheduledValues(now);
    node.gain.setValueAtTime(node.gain.value, now);
    node.gain.setTargetAtTime(0, now, 0.03);
    setTimeout(() => node.disconnect(), 300);
  }

  function hush(id) {
    if (last.has(id)) fade(last.get(id));
    last.delete(id);
  }

  function stop() {
    if (bus) fade(bus);
    bus = null;
    last.clear();
  }

  /** Plays a moment, `after` seconds. `rank` raises the pitch, vote after vote. The motor goes on until it is hushed,
   * unless `lasts` says how long. */
  function play(id, { family = CHOSEN[id], after = 0, rank = 0, lasts } = {}) {
    if (ctx.state !== 'running') return; // the browser still refuses: these sounds would all start together later
    if (id === LOOPED) {
      hush(id);
      lasts ??= FOREVER;
    }
    if (!bus) {
      bus = new GainNode(ctx, { gain: 0.9 });
      bus.connect(volume);
    }
    const out = new GainNode(ctx);
    out.connect(bus);
    last.set(id, out);
    const at = ctx.currentTime + 0.05 + after;
    if (family !== 'kenney') {
      out.gain.value = LEVEL[id];
      if (id in KITCHEN) KITCHEN[id](ctx, out, at, 0.94 + 0.12 * Math.random());
      else SYNTH[id](ctx, out, at, rank, lasts);
      return;
    }
    if (id === LOOPED) {
      out.gain.setValueAtTime(0, at);
      out.gain.linearRampToValueAtTime(1, at + 0.5);
    }
    for (const [name, later, speed = 1, loud = 1] of KENNEY[id]) {
      if (!files.has(name)) continue;
      const source = new AudioBufferSourceNode(ctx, {
        buffer: files.get(name),
        playbackRate: speed * 2 ** ((rank * 2) / 12),
        loop: id === LOOPED,
      });
      source.connect(new GainNode(ctx, { gain: loud })).connect(out);
      source.start(at + later);
      if (lasts) source.stop(at + later + lasts);
    }
  }

  ctx.addEventListener('statechange', () => onChange());
  return {
    ready,
    play,
    hush,
    stop,
    /** False until someone has touched the page: the browser's rule. */
    get isOpen() {
      return ctx.state === 'running';
    },
    /** To be called from a click or a key. */
    open: () => ctx.resume(),
    mute: (isMuted) => volume.gain.setTargetAtTime(isMuted ? 0 : 1, ctx.currentTime, 0.02),
  };
}
