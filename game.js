// The rules, without any network: players are given a `send` function, time and chance are injected.
// What depends on the mode (who attacks how, who wins) is in modes/.
import { randomUUID } from 'node:crypto';
import { classic } from './modes/classic.js';
import { RULES } from './modes/index.js';
import { CHARACTERS, isCharacter } from './shared/characters.js';
import { awaited } from './shared/lobby.js';
import { BELL, FROST, ROOMS, SPAWNS, TILE } from './shared/map.js';
import { TICK_RATE, cleanAxis, step } from './shared/movement.js';
import { plainName } from './shared/names.js';
import { BULB, PLACES, SABOTAGES } from './shared/sabotage.js';
import { PHRASES, canAnswer, phrasesOf } from './shared/speech.js';
import { ICE, TASKS, stopOf } from './shared/tasks.js';
import {
  ANSWER_GAP_MS,
  BELL_DELAY_MS,
  BELL_RANGE,
  BLANK,
  COLD,
  COOLDOWN_MS,
  DOOR_AGAIN_MS,
  DOOR_PUSH_MS,
  DOOR_SHUTS_MS,
  DOOR_WARMS_MS,
  FIRST_COOLDOWN_MS,
  FIRST_SABOTAGE_MS,
  ICE_MS,
  KILL_RANGE,
  LIVE_TEMPERATURE,
  LOOK,
  MEETING_MS,
  MIN_PLAYERS,
  MIN_WORK_MS,
  REPORT_RANGE,
  RESULT_MS,
  REVEAL_MS,
  SABOTAGE_MS,
  SAY_EACH,
  SAY_GAP_MS,
  TASKS_EACH,
  VERDICT_MS,
  VISION,
  WARM,
  WAVE_MS,
  WAVE_RANGE,
  WORK_RANGE,
} from './shared/rules.js';
import { canSee, canSeeCharacter } from './shared/vision.js';

const MAX_NAME = 14;
// A client may catch up after a network hiccup, but never move faster than the clock.
const INPUT_BURST = 15;
const INPUT_RATE = TICK_RATE * 1.1;
// Players see the world slightly in the past: be a little generous with distances.
const TOLERANCE = TILE;
// During a round, a dropped connection has this long to come back.
export const RETURN_MS = 20_000;

const round = (v) => Math.round(v * 100) / 100;

export function cleanName(value) {
  if (typeof value !== 'string') return '';
  return [...value.replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').trim()].slice(0, MAX_NAME).join('');
}

export class Game {
  players = new Map(); // id -> player
  bodies = [];
  phase = 'lobby'; // lobby -> play -> over -> lobby, with play -> meeting -> verdict -> play in between
  endsAt = 0;
  result = null;
  meeting = null; // {caller: null when the egg timer rang by itself, body, lines, voices: id -> {left, readyAt, answerAt, asked}, votes: voter id -> target id, verdict}
  unseen = false; // chosen in the lobby: a mould only attacks when no healthy player sees it
  broken = null; // the sabotage under way: {kind, since, warmsAt, heldSince, held}
  #repairs = []; // since the last meeting: {kind, by: [{name, character}]}
  #sabotageAt = 0; // next possible sabotage
  #bellAt = 0; // next possible meeting without a body
  #temperature = WARM; // as last shown to everyone
  #nextId = 1;
  #ranks = new Map(); // token -> order of arrival, kept for those who come back to the lobby

  /**
   * `mode` is one of modes/: classic.js says what each must have. It may also have `isSilent` (nobody can see an
   * attack), `start`, `tick`, `meet` and `resume`, told what happens, `about`, what one player alone may know, and
   * `unmask`, what is said of each mould at the end. `onRoster` is called whenever the public list of players or the phase changes.
   * `onEvent` hears everything that happens, secrets included: it is for the dashboard only.
   * `mouldNames`: the nicknames of the humans who are drawn first as moulds, to try that side out without waiting for one's turn.
   * There are never more moulds than the mode wants: chance decides between them, or completes them.
   */
  constructor({ mode = classic, mouldNames = [], now = () => performance.now(), random = Math.random, onRoster = () => {}, onEvent = () => {} } = {}) {
    this.mode = mode;
    this.mouldNames = new Set(mouldNames.map((name) => plainName(cleanName(name))));
    this.now = now;
    this.random = random;
    this.onRoster = onRoster;
    this.onEvent = onEvent;
  }

  // --- Coming and going

  /** Returns the player, or null after having told `send` why not. `bot`: what the bots say of themselves. */
  join({ name, character, token, bot }, send) {
    const back = typeof token === 'string' && [...this.players.values()].find((p) => p.token === token);
    if (back) {
      back.send = send;
      back.goneAt = null;
      back.ack = 0; // the client starts counting its inputs again
      this.onEvent('back', { who: back.id });
      this.#welcome(back);
      return back;
    }
    const refuse = (reason) => (send({ t: 'refused', reason }), null);
    if (this.phase !== 'lobby') return refuse('Une partie est en cours. Tu pourras entrer dès qu’elle se termine.');
    if (!isCharacter(character)) return refuse('Personnage inconnu.');
    const isBot = bot === true;
    if (!this.#obtain(character, { isBot })) return refuse('Ce personnage vient d’être pris.');
    const used = new Set([...this.players.values()].map((p) => p.spawn));
    const spawn = SPAWNS.findIndex((_, i) => !used.has(i));
    const id = this.#nextId++;
    const player = {
      id,
      token: randomUUID(),
      isBot,
      rank: this.#ranks.get(token) ?? id, // a phone that went to sleep in the lobby comes back where it was
      name: cleanName(name) || 'Anonyme',
      character,
      send,
      goneAt: null,
      spawn,
      position: { ...SPAWNS[spawn] },
      ready: false, // said in the lobby, before each round
      facing: 1,
      lastMove: -Infinity,
      ack: 0,
      credit: INPUT_BURST,
      creditAt: this.now(),
      mould: false,
      ghost: false, // out of the round
      frozen: false, // … but only until the next meeting, and there for all to see
      readyAt: 0, // next possible attack
      revealedUntil: 0,
      wave: null, // {to: id, until}: the hand they are holding up
      bells: 0,
      tasks: new Map(), // id -> done; those of the mould are only for show
      work: null, // {id, since}: the task in front of them
      iceUntil: 0, // carrying ice until it melts; 0: empty-handed
      fixing: null, // {place, since}: the bulb being changed, or the handle being pushed
    };
    this.players.set(player.id, player);
    this.#ranks.set(player.token, player.rank);
    this.onEvent('join', { who: player.id });
    this.#welcome(player);
    this.onRoster();
    return player;
  }

  /** May `asker` have this character? A bot gives its own up to a human, and takes another one. */
  #obtain(character, asker) {
    const players = [...this.players.values()];
    const holder = players.find((p) => p.character === character);
    if (!holder) return true;
    if (!holder.isBot || asker.isBot) return false;
    const taken = new Set(players.filter((p) => p !== asker).map((p) => p.character));
    const [other] = this.#shuffle(CHARACTERS.filter(({ id }) => !taken.has(id)));
    if (!other) return false; // someone new, when the ten of them are there
    holder.character = other.id;
    this.onEvent('character', { who: holder.id, character: other.id });
    return true;
  }

  /** In the lobby, one can still become someone else. */
  setCharacter(player, character) {
    if (this.phase !== 'lobby' || !isCharacter(character) || character === player.character) return;
    if (!this.#obtain(character, player)) return;
    player.character = character;
    this.onEvent('character', { who: player.id, character });
    this.onRoster();
  }

  /** `abrupt`: the connection dropped, as opposed to the player leaving the page. */
  disconnect(player, abrupt) {
    if (this.players.get(player.id) !== player) return;
    if (abrupt && this.phase !== 'lobby' && this.phase !== 'over') {
      player.goneAt = this.now();
      player.fixing = null;
      player.send = () => {};
      this.onEvent('drop', { who: player.id });
    } else this.#remove(player);
  }

  #remove(player) {
    this.players.delete(player.id);
    this.onEvent('leave', { who: player.id });
    this.meeting?.votes.delete(player.id);
    this.#checkEnd();
    this.onRoster();
  }

  #welcome(player) {
    const { x, y } = player.position;
    player.send({ t: 'welcome', id: player.id, token: player.token, x, y });
    this.#sendStatus(player);
  }

  get moulds() {
    return [...this.players.values()].filter((p) => p.mould);
  }

  /** Who prepares the rounds, besides the TV: the first human to have come in. null when there are only bots. */
  get chief() {
    const people = [...this.players.values()].filter((p) => !p.isBot);
    return people.sort((a, b) => a.rank - b.rank)[0] ?? null;
  }

  /** The characters that nobody else can have, those of the humans. It tells them from the bots: only for the lobby. */
  get taken() {
    return [...this.players.values()].filter((p) => !p.isBot).map((p) => p.character);
  }

  roster() {
    const isLobby = this.phase === 'lobby';
    return [...this.players.values()].map(({ id, name, character, ready }) => ({ id, name, character, ...(isLobby && { ready }) }));
  }

  // --- What each player is allowed to know

  /** What everyone may know, moulds included: all that a screen in the middle of the room ever gets. */
  overview() {
    return {
      phase: this.phase,
      left: this.phase === 'play' || this.phase === 'lobby' ? 0 : Math.max(0, Math.round(this.endsAt - this.now())),
      mode: this.mode.id,
      unseen: this.unseen,
      sabotage: this.#alarm(),
      ...(this.phase !== 'lobby' && { temperature: this.#temperature }),
      ...this.mode.overview(this),
      ...(this.meeting && { meeting: this.#openMeeting() }),
      ...(this.phase === 'over' && { result: this.result }),
    };
  }

  #sendStatus(player) {
    const now = this.now();
    const shared = this.overview();
    player.send({
      t: 'status',
      ...shared,
      ghost: player.ghost && !player.frozen,
      ...(player.frozen && { frozen: true }),
      mould: player.mould,
      ...(player.mould && {
        mates: this.moulds.filter((p) => p !== player).map((p) => p.id),
        cooldown: this.#cooldownOf(player),
        sabotageWait: Math.max(0, Math.round(this.#sabotageAt - now)),
      }),
      ...(this.phase !== 'lobby' && this.phase !== 'over' && this.mode.about?.(this, player)),
      ...(this.phase === 'play' && {
        ...(this.mode.bells && { bell: { left: player.bells, wait: Math.max(0, Math.round(this.#bellAt - now)) } }),
        tasks: [...player.tasks],
        ice: Math.max(0, Math.round(player.iceUntil - now)),
      }),
      ...(this.meeting && {
        meeting: { ...shared.meeting, speak: this.#speechOf(player), mine: this.meeting.votes.get(player.id) ?? null },
      }),
    });
  }

  /** null for a mould that never attacks. */
  #cooldownOf({ readyAt }) {
    return readyAt === Infinity ? null : Math.max(0, Math.round(readyAt - this.now()));
  }

  /** Everyone hears about a sabotage, and which handles are held; never who did it. */
  #alarm() {
    if (!this.broken) return null;
    const { kind, since, warmsAt, held } = this.broken;
    if (kind !== 'door') return { kind, held };
    // `warms`: until the next task is undone, or null when the door will have closed by then.
    return { kind, held, warms: warmsAt < since + DOOR_SHUTS_MS ? Math.max(0, Math.round(warmsAt - this.now())) : null };
  }

  /** Who has voted is public, for whom stays secret until the verdict. */
  #openMeeting() {
    const { caller, body, lines, votes, verdict } = this.meeting;
    return {
      caller: caller && { name: caller.name, character: caller.character },
      body,
      dead: [...this.players.values()].filter((p) => p.ghost && p.id !== verdict?.ejected).map((p) => p.id),
      repairs: this.#repairs,
      lines,
      voted: [...votes.keys()],
      verdict,
    };
  }

  /** What this player may still say; null for those who can only listen. */
  #speechOf(player) {
    const voice = this.meeting.voices.get(player.id);
    if (this.phase !== 'meeting' || player.ghost || !voice) return null;
    const { left, readyAt, asked } = voice;
    return { left, wait: Math.max(0, Math.round(readyAt - this.now())), asked, body: this.#found(player) };
  }

  /** Did they report the body this meeting is about? */
  #found(player) {
    const { caller, body } = this.meeting;
    return Boolean(body) && caller.id === player.id;
  }

  #sees(viewer, other) {
    if (viewer === other || (viewer.ghost && !viewer.frozen) || this.phase === 'lobby' || this.phase === 'over') return true;
    if (other.ghost && !other.frozen) return false;
    if (this.phase !== 'play') return true;
    const sight = this.broken?.kind === 'light' ? VISION.dark : VISION.healthy;
    return canSeeCharacter(viewer.position, other.position, viewer.mould ? VISION.mould : sight);
  }

  #appearance(player) {
    const now = this.now();
    return [
      player.id,
      round(player.position.x),
      round(player.position.y),
      player.facing,
      now - player.lastMove < 150 ? 1 : 0,
      player.frozen ? LOOK.frozen : player.ghost ? LOOK.ghost : now < player.revealedUntil ? LOOK.attacking : LOOK.normal,
      player.iceUntil ? 1 : 0,
    ];
  }

  snapshot(viewer) {
    const players = [...this.players.values()].filter((p) => this.#sees(viewer, p)).map((p) => this.#appearance(p));
    const bodies = this.bodies
      .filter((b) => this.#sees(viewer, { ghost: false, position: b }))
      .map((b) => [b.id, b.character, round(b.x), round(b.y)]);
    const waves = this.#wavesFor(viewer);
    return { t: 'state', ack: viewer.ack, players, bodies, ...(waves.length && { waves }) };
  }

  /** [who, to whom] for each hand this player sees; 0 when the other one is out of sight. */
  #wavesFor(viewer) {
    const now = this.now();
    return [...this.players.values()]
      .filter((p) => p.wave?.until > now && this.#sees(viewer, p))
      .map(({ id, wave }) => {
        const other = this.players.get(wave.to);
        return [id, other && this.#sees(viewer, other) ? wave.to : 0];
      });
  }

  /** The whole truth, for the dashboard: never to be sent to a player. */
  inspect() {
    const now = this.now();
    return {
      phase: this.phase,
      left: this.phase === 'play' || this.phase === 'lobby' ? 0 : Math.max(0, Math.round(this.endsAt - now)),
      temperature: this.#realTemperature(),
      shown: this.#temperature,
      sabotage: this.broken?.kind ?? null,
      players: [...this.players.values()].map((p) => [
        ...this.#appearance(p),
        p.work?.id ?? 0,
        p.mould ? (this.#cooldownOf(p) ?? 0) : 0,
        p.goneAt === null ? 0 : 1,
      ]),
      bodies: this.bodies.map((b) => [b.id, b.character, round(b.x), round(b.y)]),
    };
  }

  // --- Actions

  input(player, { s, x, y }) {
    if (!Number.isSafeInteger(s) || s <= player.ack) return;
    player.ack = s;
    const now = this.now();
    player.credit = Math.min(INPUT_BURST, player.credit + ((now - player.creditAt) / 1000) * INPUT_RATE);
    player.creditAt = now;
    if (player.credit < 1) return;
    player.credit -= 1;
    if (this.phase === 'meeting' || this.phase === 'verdict' || player.frozen) return; // everyone is seated
    const dx = cleanAxis(x);
    const dy = cleanAxis(y);
    if (!dx && !dy) {
      player.lastMove = -Infinity;
      return;
    }
    player.fixing = null; // walking away is letting go
    player.position = step(player.position, dx, dy, player.ghost);
    player.lastMove = now;
    if (dx) player.facing = dx > 0 ? 1 : -1;
  }

  /** `player` is null when the TV asks. */
  #mayPrepare(player) {
    return this.phase === 'lobby' && (player === null || player === this.chief);
  }

  /** The mode of the rounds to come, that may change until the next one starts. */
  setMode(player, id) {
    if (!this.#mayPrepare(player) || typeof id !== 'string' || !Object.hasOwn(RULES, id) || id === this.mode.id) return;
    this.mode = RULES[id]();
    this.onEvent('mode', { who: player?.id ?? null, mode: id });
    this.#announce();
  }

  /** A rule, chosen in the same way. */
  setUnseen(player, on) {
    if (!this.#mayPrepare(player) || typeof on !== 'boolean' || on === this.unseen) return;
    this.unseen = on;
    this.onEvent('rule', { who: player?.id ?? null, unseen: on });
    this.#announce();
  }

  setReady(player, on) {
    if (this.phase !== 'lobby' || typeof on !== 'boolean' || on === player.ready) return;
    player.ready = on;
    this.onEvent('ready', { who: player.id, ready: on });
    this.onRoster();
  }

  /** The first player or the TV starts, once the others are ready. When there are only bots, any of them can. */
  start(player = null) {
    const { chief } = this;
    if (this.phase !== 'lobby' || this.players.size < MIN_PLAYERS) return;
    if (chief && (!this.#mayPrepare(player) || awaited(this.players.values(), chief.id).length)) return;
    const now = this.now();
    const players = this.#shuffle([...this.players.values()]);
    const isNamed = (p) => !p.isBot && this.mouldNames.has(plainName(p.name)); // a bot may have drawn the same name
    players.sort((a, b) => isNamed(b) - isNamed(a)); // otherwise they stay as drawn
    const moulds = new Set(players.slice(0, this.mode.mouldCount(players.length)));
    this.phase = 'play';
    this.#temperature = WARM;
    this.#bellAt = now + BELL_DELAY_MS;
    this.#sabotageAt = now + FIRST_SABOTAGE_MS;
    this.#repairs = [];
    for (const player of players) {
      this.#reset(player);
      player.bells = this.mode.bells;
      player.mould = moulds.has(player);
      player.readyAt = now + FIRST_COOLDOWN_MS;
      player.tasks = new Map(this.#shuffle(Object.keys(TASKS)).slice(0, TASKS_EACH).map((id) => [id, false]));
    }
    this.mode.start?.(this);
    this.onEvent('start', { mode: this.mode.id, unseen: this.unseen && !this.mode.isSilent });
    this.#announce();
  }

  #shuffle(list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  kill(player, targetId) {
    const now = this.now();
    const target = this.players.get(targetId);
    if (this.phase !== 'play' || !player.mould || player.ghost || now < player.readyAt) return;
    if (!target || target.mould || target.ghost) return;
    if (!canSee(player.position, target.position, KILL_RANGE + TOLERANCE)) return;
    // Someone may have come in while the page still showed the way as clear: the button does what it does before witnesses.
    if (this.unseen && !this.mode.isSilent && this.#onlookers(player, target).some((p) => !p.mould)) return this.wave(player, targetId);
    this.mode.attack(this, player, target);
    this.#checkEnd();
  }

  /** Those who would see `player` attack `target`. */
  #onlookers(player, target) {
    return [...this.players.values()].filter(
      (p) => p !== player && p !== target && !p.ghost && p.goneAt === null && this.#sees(p, player),
    );
  }

  /** Says hello. It has no effect on the round: it is what the button does when it cannot do anything else. */
  wave(player, targetId) {
    const now = this.now();
    const target = this.players.get(targetId);
    if (this.phase !== 'play' && this.phase !== 'lobby') return;
    if (!target || target === player || player.ghost !== target.ghost || player.wave?.until > now) return;
    if (!this.#reaches(player, target.position, WAVE_RANGE)) return;
    player.wave = { to: target.id, until: now + WAVE_MS };
    this.onEvent('wave', { who: player.id, target: target.id });
  }

  /** For the modes: `target` falls where they stand, and whoever is watching sees who did it. */
  eliminate(player, target) {
    const now = this.now();
    const witnesses = this.#onlookers(player, target);
    Object.assign(target, { ghost: true, wave: null, work: null, iceUntil: 0, fixing: null });
    this.bodies.push({ id: target.id, name: target.name, character: target.character, ...target.position });
    player.readyAt = now + COOLDOWN_MS;
    player.revealedUntil = now + REVEAL_MS;
    this.onEvent('kill', {
      who: player.id,
      target: target.id,
      x: round(target.position.x),
      y: round(target.position.y),
      witnesses: witnesses.map((p) => p.id),
    });
    this.#sendStatus(target);
    this.#sendStatus(player);
  }

  /** For the modes: out of the round until the next meeting, in a block of ice. */
  freeze(player) {
    Object.assign(player, { ghost: true, frozen: true });
  }

  /** For the modes: what this player knows has changed. */
  tell(player) {
    this.#sendStatus(player);
  }

  /** For the modes: a meeting that nobody has called. */
  gather() {
    this.onEvent('ring', {});
    this.#meet(null, null);
  }

  // --- Tasks

  /** The mould may do everything the others do: only its result does not count. */
  #canWork(player, id) {
    if (this.phase !== 'play' || player.frozen || player.tasks.get(id) !== false) return false;
    return this.#reaches(player, stopOf(id, player.iceUntil > 0), WORK_RANGE);
  }

  /** Walls do not stop ghosts. */
  #reaches(player, place, range) {
    const reach = range + TOLERANCE;
    if (!player.ghost) return canSee(player.position, place, reach);
    return Math.hypot(place.x - player.position.x, place.y - player.position.y) <= reach;
  }

  /** Stands in front of a task, or takes the ice that will have to be carried. */
  work(player, id) {
    if (!this.#canWork(player, id)) return;
    player.fixing = null;
    if (id === ICE) {
      if (player.iceUntil) return;
      player.iceUntil = this.now() + ICE_MS;
      this.onEvent('ice', { who: player.id });
      this.#sendStatus(player);
    } else {
      player.work = { id, since: this.now() };
      this.onEvent('work', { who: player.id, task: id });
    }
  }

  finish(player, id) {
    if (!this.#canWork(player, id)) return;
    if (id === ICE) {
      if (!player.iceUntil) return;
      player.iceUntil = 0;
    } else {
      if (player.work?.id !== id || this.now() - player.work.since < MIN_WORK_MS) return;
      player.work = null;
    }
    player.tasks.set(id, true);
    this.onEvent('done', { who: player.id, task: id });
    if (LIVE_TEMPERATURE) {
      this.#readThermometer();
      this.#announce();
    } else this.#sendStatus(player);
    this.#checkEnd();
  }

  /** From 0 to 1, ghosts included, but only with those who are still in the game. */
  #progress() {
    return this.mode.progress([...this.players.values()]);
  }

  #realTemperature() {
    return Math.round((WARM - (WARM - COLD) * this.#progress()) * 10) / 10;
  }

  #readThermometer() {
    this.#temperature = this.#realTemperature();
  }

  // --- Sabotage

  /** From afar, by any mould still alive, one at a time. */
  sabotage(player, kind) {
    const now = this.now();
    if (this.phase !== 'play' || !player.mould || player.ghost || !Object.hasOwn(SABOTAGES, kind)) return;
    if (this.broken || now < this.#sabotageAt) return;
    this.broken = { kind, since: now, warmsAt: now + DOOR_WARMS_MS, heldSince: null, held: [] };
    this.onEvent('sabotage', { who: player.id, what: kind });
    this.#announce();
  }

  /** Starts changing the bulb, or leans on a handle. The mould may do it too. */
  fix(player, place) {
    if (this.phase !== 'play' || player.ghost || !this.broken || player.fixing?.place === place) return;
    if (!SABOTAGES[this.broken.kind].places.includes(place)) return;
    if (!canSee(player.position, PLACES[place], WORK_RANGE + TOLERANCE)) return;
    Object.assign(player, { work: null, fixing: { place, since: this.now() } });
    this.onEvent('fix', { who: player.id, place });
  }

  /** The new bulb is in. The door closes by itself once it has been pushed long enough. */
  finishFix(player) {
    if (player.fixing?.place !== BULB || this.now() - player.fixing.since < MIN_WORK_MS) return;
    this.#repaired([player]);
  }

  #watchDoor() {
    const now = this.now();
    const { broken } = this;
    const pushing = [...this.players.values()].filter((p) => p.fixing);
    const held = SABOTAGES.door.places.filter((place) => pushing.some((p) => p.fixing.place === place));
    broken.heldSince = held.length === SABOTAGES.door.places.length ? (broken.heldSince ?? now) : null;
    if (broken.heldSince !== null && now - broken.heldSince >= DOOR_PUSH_MS) return this.#repaired(pushing);
    if (now - broken.since >= DOOR_SHUTS_MS) {
      this.onEvent('shut', {});
      return this.#mended();
    }
    const changed = held.join() !== broken.held.join();
    broken.held = held;
    if (now >= broken.warmsAt) this.#warmUp();
    else if (changed) this.#announce();
  }

  /** Those of the mould are undone too, or its list would betray it. */
  #warmUp() {
    this.broken.warmsAt += DOOR_AGAIN_MS;
    const undone = [];
    for (const player of this.players.values()) {
      const [id] = this.#shuffle([...player.tasks.keys()].filter((task) => player.tasks.get(task)));
      if (id === undefined) continue;
      player.tasks.set(id, false);
      undone.push([player.id, id]);
    }
    this.onEvent('warm', { undone });
    this.#announce();
  }

  #repaired(by) {
    this.#repairs.push({ kind: this.broken.kind, by: by.map(({ name, character }) => ({ name, character })) });
    this.onEvent('repaired', { what: this.broken.kind, by: by.map((p) => p.id) });
    this.#mended();
  }

  #mended() {
    this.#stopSabotage();
    this.#sabotageAt = this.now() + SABOTAGE_MS;
    this.#announce();
    this.#checkEnd(); // the last task may have been done while the door was open
  }

  #stopSabotage() {
    this.broken = null;
    for (const player of this.players.values()) player.fixing = null;
  }

  // --- Meetings

  report(player, bodyId) {
    if (this.phase !== 'play' || player.ghost) return;
    const body = this.bodies.find((b) => b.id === bodyId);
    if (!body || !canSee(player.position, body, REPORT_RANGE + TOLERANCE)) return;
    this.onEvent('report', { who: player.id, body: body.id });
    this.#meet(player, body);
  }

  ringBell(player) {
    if (this.phase !== 'play' || player.ghost || !player.bells || this.broken || this.now() < this.#bellAt) return;
    if (!canSee(player.position, BELL, BELL_RANGE + TOLERANCE)) return;
    player.bells -= 1;
    this.onEvent('bell', { who: player.id });
    this.#meet(player, null);
  }

  #meet(caller, body) {
    this.mode.meet?.(this);
    for (const player of this.players.values()) if (player.frozen) Object.assign(player, { frozen: false, ghost: false });
    this.phase = 'meeting';
    this.endsAt = this.now() + MEETING_MS;
    this.#stopSabotage();
    this.#readThermometer();
    this.meeting = {
      caller: caller && { id: caller.id, name: caller.name, character: caller.character }, // they may leave before the end
      body: body && { name: body.name, character: body.character },
      lines: [], // {from, kind, player, room, yes: ids, no: ids}, player and room when the sentence has one
      voices: new Map(),
      votes: new Map(),
      verdict: null,
    };
    this.bodies = [];
    for (const player of this.players.values()) {
      Object.assign(player, { wave: null, work: null, iceUntil: 0 });
      if (player.ghost) continue;
      this.meeting.voices.set(player.id, { left: SAY_EACH, readyAt: 0, answerAt: 0, asked: false });
      Object.assign(player, { position: { ...SPAWNS[player.spawn] }, lastMove: -Infinity, revealedUntil: 0 });
    }
    this.#announce();
  }

  /** A ready-made sentence, true or not: the game does not check it, and gives no sign of it. */
  say(player, said) {
    if (this.phase !== 'meeting' || player.ghost || !phrasesOf(this.mode.id).includes(said?.kind)) return;
    const { kind } = said;
    const { needs } = PHRASES[kind];
    const line = { from: player.id, kind };
    if (needs.includes('player')) {
      const about = this.players.get(said.player);
      if (!about || about === player || (about.ghost && kind !== 'saw')) return; // the dead were seen somewhere too
      line.player = about.id;
    }
    if (needs.includes('room')) {
      if (typeof said.room !== 'string' || !Object.hasOwn(ROOMS, said.room)) return;
      line.room = said.room;
    }
    if (kind === 'body' && !this.#found(player)) return;

    const voice = this.meeting.voices.get(player.id);
    const asked = kind === 'here' && voice.asked;
    if (this.now() < voice.readyAt || (!asked && !voice.left)) return;
    if (asked) voice.asked = false;
    else voice.left -= 1;
    voice.readyAt = this.now() + SAY_GAP_MS;
    if (kind === 'ask') this.meeting.voices.get(line.player).asked = true;
    this.meeting.lines.push({ ...line, yes: [], no: [] });
    this.onEvent('say', { who: player.id, what: kind, target: line.player, room: line.room });
    this.#announce();
  }

  /** « C’est vrai » or « C’est faux » to the sentence of someone else. One may change their mind. */
  answer(player, reply) {
    if (this.phase !== 'meeting' || player.ghost || typeof reply?.yes !== 'boolean') return;
    const line = Number.isSafeInteger(reply.line) ? this.meeting.lines[reply.line] : undefined;
    if (!line || line.from === player.id || !canAnswer(line.kind)) return;
    const voice = this.meeting.voices.get(player.id);
    const [side, other] = reply.yes ? ['yes', 'no'] : ['no', 'yes'];
    if (this.now() < voice.answerAt || line[side].includes(player.id)) return;
    voice.answerAt = this.now() + ANSWER_GAP_MS;
    line[other] = line[other].filter((id) => id !== player.id);
    line[side].push(player.id);
    const { from, kind, player: about, room } = line;
    this.onEvent('answer', { who: player.id, target: from, yes: reply.yes, line: { kind, player: about, room } });
    this.#announce();
  }

  vote(player, targetId) {
    if (this.phase !== 'meeting' || player.ghost || this.meeting.votes.has(player.id)) return;
    const target = this.players.get(targetId);
    if (targetId !== BLANK && (!target || target.ghost)) return;
    this.meeting.votes.set(player.id, targetId);
    this.onEvent('vote', { who: player.id, target: targetId });
    this.#announce();
  }

  #everyoneVoted() {
    const { votes } = this.meeting;
    const expected = [...this.players.values()].filter((p) => !p.ghost && p.goneAt === null);
    return votes.size > 0 && expected.every((p) => votes.has(p.id));
  }

  /** The most votes wins; a tie, or as many blanks, and nobody leaves. */
  #closeVote() {
    const { votes } = this.meeting;
    const tally = new Map([[BLANK, 0]]);
    for (const id of votes.values()) tally.set(id, (tally.get(id) ?? 0) + 1);
    const most = Math.max(...tally.values());
    const leaders = [...tally.keys()].filter((id) => tally.get(id) === most);
    const ejected = leaders.length === 1 ? this.players.get(leaders[0]) : undefined;
    if (ejected) this.mode.throwOut(this, ejected);
    const learnt = this.mode.reveal(this, ejected);
    this.meeting.verdict = {
      votes: [...votes],
      ejected: ejected?.id ?? null,
      name: ejected?.name, // they may close the page before the verdict is shown
      character: ejected?.character,
      ...learnt,
    };
    this.onEvent('verdict', { ejected: ejected?.id ?? null, ...learnt, wasMould: ejected?.mould ?? null, votes: [...votes] });
    this.phase = 'verdict';
    this.endsAt = this.now() + VERDICT_MS;
    this.#announce();
  }

  #backToPlay() {
    const now = this.now();
    this.phase = 'play';
    this.meeting = null;
    this.#repairs = [];
    this.#bellAt = now + BELL_DELAY_MS;
    this.#sabotageAt = now + FIRST_SABOTAGE_MS;
    for (const mould of this.moulds) mould.readyAt = now + FIRST_COOLDOWN_MS;
    for (const player of this.players.values()) if (player.frozen) player.position = { ...FROST };
    this.mode.resume?.(this);
    this.#checkEnd();
    if (this.phase !== 'play') return;
    this.onEvent('resume', {});
    this.#announce();
  }

  /** Called regularly; everything that depends on the clock happens here. */
  tick() {
    const now = this.now();
    for (const player of [...this.players.values()]) {
      if (player.goneAt !== null && now - player.goneAt > RETURN_MS) this.#remove(player);
    }
    if (this.phase === 'play') {
      this.#meltIce();
      if (this.broken?.kind === 'door') this.#watchDoor();
      if (this.phase === 'play') this.mode.tick?.(this);
    } else if (this.phase === 'meeting' && (now >= this.endsAt || this.#everyoneVoted())) this.#closeVote();
    else if (this.phase === 'verdict' && now >= this.endsAt) this.#backToPlay();
    else if (this.phase === 'over' && now >= this.endsAt) this.#backToLobby();
  }

  #meltIce() {
    for (const player of this.players.values()) {
      if (!player.iceUntil || this.now() < player.iceUntil) continue;
      player.iceUntil = 0;
      this.onEvent('melt', { who: player.id });
      this.#sendStatus(player);
    }
  }

  // --- Phases

  #reset(player) {
    Object.assign(player, {
      ready: false,
      mould: false,
      ghost: false,
      frozen: false,
      revealedUntil: 0,
      wave: null,
      tasks: new Map(),
      work: null,
      iceUntil: 0,
      fixing: null,
      position: { ...SPAWNS[player.spawn] },
    });
  }

  /** Not during the verdict: it is read first, and checked right after. */
  #checkEnd() {
    if (this.phase !== 'play' && this.phase !== 'meeting') return;
    const alive = [...this.players.values()].filter((p) => !p.ghost);
    const moulds = alive.filter((p) => p.mould).length;
    const outcome = this.mode.outcome({
      game: this,
      healthy: alive.length - moulds,
      moulds,
      progress: this.#progress(),
      isDoorOpen: this.broken?.kind === 'door',
    });
    if (outcome) this.#end(outcome.winner, outcome.reason);
  }

  #end(winner, reason) {
    this.phase = 'over';
    this.meeting = null;
    this.#stopSabotage();
    this.#readThermometer();
    this.endsAt = this.now() + RESULT_MS;
    this.result = {
      winner,
      reason,
      moulds: this.moulds.map((p) => ({ name: p.name, character: p.character, ...this.mode.unmask?.(p) })),
    };
    this.onEvent('end', { winner, reason });
    for (const player of [...this.players.values()]) if (player.goneAt !== null) this.players.delete(player.id);
    this.#announce();
  }

  #backToLobby() {
    this.phase = 'lobby';
    this.bodies = [];
    this.result = null;
    for (const player of this.players.values()) this.#reset(player);
    this.onEvent('lobby', {});
    this.#announce();
  }

  #announce() {
    for (const player of this.players.values()) this.#sendStatus(player);
    this.onRoster();
  }
}
