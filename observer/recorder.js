// Writes down everything that happens, secrets included, for the dashboard: one recording per round,
// and a short one for the lobby. A recording is a list of JSON lines, the same ones whether they are
// sent live, sent again to someone who arrives late, or read back from the disk days later:
//   {t: 'begin', format, id, kind: 'lobby' | 'round', started, machine, commit, rules, mode, unseen}
//   {t: 'players', players: [{id, name, character, bot, mould, tasks}]}, everyone seen so far
//   {t: 'entry', at, source: 'game' | 'bot' | 'server', kind, who, ...}
//   {t: 'frame', at, phase, left, temperature, shown, players, bodies}
// Only the dashboard hears the nicknames and the network addresses. On the disk, a player has the name of their
// character, and `phone`: the number their phone has drawn, which tells a regular from a beginner.
import { randomBytes } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { CHARACTERS } from '../shared/characters.js';
import { TILE } from '../shared/map.js';
import { PLACES } from '../shared/sabotage.js';
import { stopOf } from '../shared/tasks.js';
import { listRounds, plainFile, readLines, seal } from './store.js';
import { summarize } from './summary.js';

const FORMAT = 2; // 1 had nothing but `id`, `kind` and `started` at its beginning, and nicknames
const LOBBY_LINES = 900; // the lobby may last for hours: only its last minute or so matters
const REPEAT_MS = 2000; // the same useless request, thirty times per second, is said once
const LATE_MS = 250; // the game ticks every 50 ms
const PHONE = /^[0-9a-f]{12}$/;

const FOODS = new Map(CHARACTERS.map(({ id, name }) => [id, name]));

const isId = (v) => Number.isSafeInteger(v) || (typeof v === 'string' && v.length <= 20);
const text = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');

/** What a bot says of itself comes from the network: keep only what we know how to draw. */
export function cleanThought({ kind, target, why, options, path: way }) {
  if (typeof kind !== 'string' || !kind) return null;
  const thought = { kind: text(kind, 20), why: text(why, 160) };
  if (isId(target)) thought.target = target;
  if (Array.isArray(options)) thought.options = options.filter(isId).slice(0, 12);
  if (Array.isArray(way)) {
    thought.path = way
      .filter((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))
      .slice(0, 60)
      .map((p) => p.map(Math.round));
  }
  return thought;
}

export class Recorder {
  rounds = []; // summaries, oldest first
  #game = null;
  #kind = 'lobby';
  #begin = '';
  #players = '';
  #lines = [];
  #known = new Map(); // id -> what is said of them in `players`
  #bots = new Set();
  #phones = new Map(); // id -> the number of their phone
  #latency = new Map();
  #started = 0;
  #file = null;
  #sealing = Promise.resolve(); // the rounds being compressed
  #frames = 0;
  #lastFrame = null;
  #events = 0;
  #ignored = new Map(); // request -> when it was last mentioned

  /**
   * `onLine` receives each new line, `onRounds` is called when `rounds` changes. No `folder`: nothing on disk.
   * `origin` is {machine, commit, rules}: where the rounds are played, and which version of the game.
   */
  constructor({ folder = null, origin = {}, now = () => performance.now() } = {}) {
    this.folder = folder;
    this.origin = origin;
    this.now = now;
    this.onLine = () => {};
    this.onRounds = () => {};
  }

  /** Reads the rounds of the previous runs. There may be many: the game does not have to wait. */
  async open() {
    if (!this.folder) return;
    const past = [];
    for (const id of await listRounds(this.folder)) {
      const summary = summarize((await readLines(this.folder, id)) ?? '');
      if (summary) past.push(summary);
    }
    this.rounds.unshift(...past.filter(({ id }) => !this.rounds.some((round) => round.id === id)));
    this.onRounds();
  }

  /** Resolves once everything is on the disk. */
  async close() {
    this.#putAway();
    await this.#sealing;
  }

  watch(game) {
    this.#game = game;
    this.#startOver('lobby');
  }

  /** The recording under way, from its beginning. */
  history() {
    return [this.#begin, this.#players, ...this.#lines].join('\n');
  }

  /** A past round, or null. Only ids we listed ourselves are looked for. */
  async read(id) {
    if (!this.folder || !this.rounds.some((r) => r.id === id)) return null;
    return readLines(this.folder, id);
  }

  // --- What is recorded

  event(kind, data) {
    this.#events += 1;
    if (kind === 'start') this.#startOver('round', data);
    if (kind === 'join' || kind === 'character') this.#listPlayers();
    this.#entry('game', kind, data);
    if (kind === 'end') this.#endRound();
    if (kind === 'lobby') this.#startOver('lobby');
  }

  /** What the server says, of the player `who` if any. `isPrivate`: only for the dashboard, never on the disk. */
  log(message, { level = 'info', who, isPrivate = false } = {}) {
    this.#entry('server', level, { message, ...(who && { who: who.id }) }, isPrivate);
  }

  /** `phone` comes from the network. */
  meet(player, phone) {
    if (typeof phone !== 'string' || !PHONE.test(phone)) return;
    this.#phones.set(player.id, phone);
    this.#listPlayers();
  }

  think(player, message) {
    const thought = cleanThought(message);
    if (!thought) return;
    if (!this.#bots.has(player.id)) {
      this.#bots.add(player.id);
      this.#listPlayers();
    }
    const { kind, ...rest } = thought;
    this.#entry('bot', kind, { who: player.id, ...rest });
  }

  latency(player, ms) {
    this.#latency.set(player.id, Math.round(ms));
  }

  /** Runs what a player asked for. The rules turn down some requests without a word: say so here. */
  attempt(player, action, target, run) {
    const before = this.#events;
    run();
    if (this.#events !== before) return;
    const key = `${player.id} ${action} ${target}`;
    const now = this.now();
    const repeated = now - (this.#ignored.get(key) ?? -Infinity) < REPEAT_MS;
    this.#ignored.set(key, now);
    if (repeated) return;
    const goal = this.#placeOf(player, action, target);
    this.#entry('game', 'ignored', {
      who: player.id,
      action,
      ...(isId(target) && { target }),
      phase: this.#game.phase,
      ...(goal && { tiles: Math.round((Math.hypot(goal.x - player.position.x, goal.y - player.position.y) / TILE) * 10) / 10 }),
      ...(action === 'kill' && player.readyAt !== Infinity && { cooldown: Math.max(0, Math.round(player.readyAt - this.#game.now())) }),
    });
  }

  #placeOf(player, action, target) {
    if (action === 'kill' || action === 'wave') return this.#game.players.get(target)?.position;
    if (action === 'report') return this.#game.bodies.find((b) => b.id === target);
    if (action === 'fix') return Object.hasOwn(PLACES, target) ? PLACES[target] : null;
    if (action === 'work' || action === 'done') return player.tasks.has(target) ? stopOf(target, player.iceUntil > 0) : null;
    return null;
  }

  /** Called at each tick of the server; one out of two is kept, that is ten per second. */
  frame() {
    const now = this.now();
    if (this.#lastFrame !== null && now - this.#lastFrame > LATE_MS) {
      this.log(`Le serveur a pris du retard : ${Math.round(now - this.#lastFrame)} ms sans calcul au lieu de 50.`, { level: 'warn' });
    }
    this.#lastFrame = now;
    if (this.#frames++ % 2) return;
    const state = this.#game.inspect();
    for (const player of state.players) player.push(this.#latency.get(player[0]) ?? 0);
    this.#write({ t: 'frame', at: this.#at(), ...state });
  }

  // --- Lines

  #at() {
    return Math.round(this.now() - this.#started);
  }

  #entry(source, kind, data, isPrivate = false) {
    this.#write({ t: 'entry', at: this.#at(), source, kind, ...data }, isPrivate);
  }

  #write(message, isPrivate = false) {
    const line = JSON.stringify(message);
    this.#lines.push(line);
    if (this.#kind === 'lobby' && this.#lines.length > LOBBY_LINES * 1.5) this.#lines = this.#lines.slice(-LOBBY_LINES);
    if (!isPrivate) this.#file?.write(`${line}\n`);
    this.onLine(line);
  }

  /** Those who left stay listed: the recording still speaks of them. */
  #listPlayers() {
    for (const p of this.#game.players.values()) {
      this.#known.set(p.id, {
        id: p.id,
        name: p.name,
        character: p.character,
        bot: p.isBot || this.#bots.has(p.id),
        mould: this.#known.get(p.id)?.mould ?? p.mould, // at the start: « turn » says who changes side on the way
        tasks: [...p.tasks.keys()],
      });
    }
    const players = [...this.#known.values()];
    this.#players = JSON.stringify({ t: 'players', players });
    const nameless = players.map((p) => ({ ...p, name: FOODS.get(p.character), phone: this.#phones.get(p.id) ?? null }));
    this.#file?.write(`${JSON.stringify({ t: 'players', players: nameless })}\n`);
    this.onLine(this.#players);
  }

  /** `settings` is {mode, unseen}: what was chosen in the lobby. */
  #startOver(kind, settings = {}) {
    this.#endRound();
    this.#putAway();
    this.#kind = kind;
    const date = new Date();
    // 2026-12-25_21-04-37_9f3c: the end is drawn, the rounds of several machines will be put together.
    const id = `${date.toLocaleString('sv-SE').replace(' ', '_').replaceAll(':', '-')}_${randomBytes(2).toString('hex')}`;
    this.#started = this.now();
    this.#known.clear();
    this.#ignored.clear();
    this.#lines = [];
    const { mode, unseen } = settings;
    this.#begin = JSON.stringify({ t: 'begin', format: FORMAT, id: kind === 'round' ? id : 'lobby', kind, started: date.getTime(), ...this.origin, mode, unseen });
    if (kind === 'round' && this.folder) {
      this.#file = createWriteStream(plainFile(this.folder, id), { flags: 'a' });
      // A full disk must not stop the game.
      this.#file.on('error', (error) => console.error(`Journal de partie : ${error.message}`));
      this.#file.write(`${this.#begin}\n`);
    }
    this.onLine(this.#begin);
    this.#listPlayers();
  }

  #putAway() {
    const file = this.#file;
    this.#file = null;
    if (!file) return;
    this.#sealing = this.#sealing
      .then(() => seal(file))
      .catch((error) => file.errored || console.error(`Journal de partie, resté non compressé : ${error.message}`));
  }

  /** Listed as soon as the winner is known; the file goes on until everyone is back in the lobby. */
  #endRound() {
    const summary = this.#begin && summarize(this.history());
    if (!summary) return;
    const known = this.rounds.findIndex((r) => r.id === summary.id);
    if (known >= 0) this.rounds[known] = summary;
    else this.rounds.push(summary);
    this.onRounds();
  }
}
