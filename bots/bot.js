// A bot is a player like any other: it is told what its character sees, and answers with the same
// messages as a browser. It knows nothing of the network: time, chance and `send` are given to it.
//   temper.js   who it is             senses.js   what it notices
//   plans.js    what it is up to      hands.js    how it walks, along the ways of paths.js
//   doubts.js   who it suspects       meeting.js  what it says, and its vote
//   traces.js   the same, in the contamination mode
//   greetings.js   how it waves back
// It says what it decides and why: the dashboard shows it, the game ignores it.
import { CHARACTERS } from '../shared/characters.js';
import { nearestRoom } from '../shared/map.js';
import { createMemory } from '../shared/memory.js';
import { MIN_PLAYERS } from '../shared/rules.js';
import { createDoubts } from './doubts.js';
import { createGreetings } from './greetings.js';
import { createHands } from './hands.js';
import { createMeeting } from './meeting.js';
import { freeNames } from './names.js';
import { createPlans } from './plans.js';
import { createSenses } from './senses.js';
import { createDice, createTemper } from './temper.js';
import { createTraces } from './traces.js';

const AUTO_START_MS = 3000;
const READY_MS = [500, 2000]; // after having come into the lobby, or back to it
const RETRY_MS = 500; // when the character has just been taken, or a round is under way

/**
 * `receive` is to be given each message, `tick` called TICK_RATE times per second. With `auto`, the
 * first bot starts a round as soon as `count` players are in the lobby, unless a human is there to do it.
 * `leave`: there is no room left.
 */
export function createBot({ number, count = 1, auto = false, now, random, send, leave = () => {} }) {
  const dice = createDice(random);
  const temper = createTemper(dice);
  const memory = createMemory();
  /** All this player knows. The other files read it; only this one writes it, but for `prey`. */
  const self = {
    id: null,
    me: null, // where we are; null until we are told
    status: {}, // the last one received
    everyone: [], // ids
    faces: new Map(), // character -> id
    names: [], // everyone's
    dead: new Set(), // those we were told of
    fallen: new Set(), // those we saw lying, since the last meeting
    around: [], // the players we are aware of
    bodies: [],
    lastSeen: new Map(), // id -> {x, y, at}, since the last meeting
    memory,
    prey: null, // id of the last player attacked
    struck: null, // a mould's last attack, until the next meeting is over: {at, x, y, victim, room, before: the rooms it had been in}
    readyAt: 0,
    sabotageAt: 0,
    bellAt: 0,
    /** In the contamination mode, where nobody is seen attacking and nobody is out for good. */
    get isSpreading() {
      return self.status.mode === 'contamination';
    },
    /** Someone alive that we saw attacking. */
    culprit: () => memory.attackers.findLast((id) => !self.dead.has(id)),
  };

  let sequence = 0;
  let thought = '';
  let joinAt = null; // null until the first list of players
  let startAt = Infinity;
  let sayReadyAt = Infinity;
  let isLed = false; // by a human: they start the rounds, and wait for us to be ready

  /**
   * `kind` is task, wander, hunt, fix, report, bell or vote for what the bot is now up to; hold, suspect,
   * sabotage, near and lie are remarks made along the way. Remarks are not repeated.
   */
  function think(kind, { target, why, options, way = [] }) {
    const key = `${kind} ${target}`;
    if (key === thought && !way.length) return;
    thought = key;
    send({ t: 'think', kind, target, why, options, path: way.map(({ x, y }) => [Math.round(x), Math.round(y)]) });
  }

  const senses = createSenses({ now, dice, temper });
  const hands = createHands({ self, now, dice, temper, push: (x, y) => send({ t: 'input', s: ++sequence, x, y }) });
  const plans = createPlans({ self, now, dice, temper, hands, send, think });
  const doubts = createDoubts({ self, now });
  const traces = createTraces({ self, now, dice });
  const mind = () => (self.isSpreading ? traces : doubts);
  const greetings = createGreetings({ self, now, dice, temper, send });
  const meeting = createMeeting({ self, now, dice, temper, mind, traces, send, think });

  // --- Coming in

  function join() {
    joinAt = Infinity;
    const free = CHARACTERS.filter((c) => !self.faces.has(c.id));
    if (free.length) send({ t: 'join', name: dice.pick(freeNames(self.names)), character: dice.pick(free).id, bot: true });
    else leave();
  }

  function start() {
    startAt = now() + AUTO_START_MS;
    if (!isLed && self.everyone.length >= Math.max(count, MIN_PLAYERS)) send({ t: 'start' });
  }

  function getReady({ phase, players, chief }) {
    isLed = Boolean(chief);
    const me = players.find((p) => p.id === self.id);
    if (phase !== 'lobby' || !isLed || !me || me.ready) sayReadyAt = Infinity;
    else if (sayReadyAt === Infinity) sayReadyAt = now() + dice.between(...READY_MS);
  }

  // --- What we are told

  function look(message) {
    const { status } = self;
    const { me, around, bodies } = senses.look(message, { id: self.id, busy: plans.busy });
    self.me = me ?? self.me;
    if (message.waves) greetings.look(message.waves);
    if (status.phase !== 'play' || status.ghost) return;
    Object.assign(self, { around, bodies });
    for (const { id, x, y } of around) self.lastSeen.set(id, { x, y, at: now() });
    for (const { id } of bodies) {
      self.lastSeen.delete(id);
      self.fallen.add(id);
    }
    mind().look();
    const known = memory.attackers.length;
    memory.look({ me: self.me, others: around, lying: bodies });
    if (memory.attackers.length === known || status.mould) return;
    think('suspect', { target: memory.attackers.at(-1), why: 'l’a vu attaquer, de ses yeux' });
  }

  function update(status) {
    const t = now();
    const before = self.status;
    const wait = Math.max(0, self.readyAt - t);
    self.status = status;
    if (status.meeting) mind().listen(status.meeting.lines);
    if (status.phase !== before.phase) changePhase(before.phase);
    else if (status.phase === 'play') {
      if (self.isSpreading) {
        if (status.sick && !before.sick) think('near', { why: 'vient d’apprendre qu’il est contaminé', options: [...traces.fallSick()] });
      } else if (status.mould && status.cooldown > wait + 1000) strike(); // the attack went through
      if (status.ghost && !before.ghost) {
        Object.assign(self, { around: [], bodies: [] });
        plans.drop(dice.about(1800, 0.4));
      }
      if (status.sabotage && !before.sabotage) plans.alert();
    }
    self.readyAt = status.cooldown === null ? Infinity : t + (status.cooldown ?? 0);
    self.sabotageAt = t + (status.sabotageWait ?? 0);
    self.bellAt = t + (status.bell?.wait ?? 0);
  }

  function strike() {
    self.struck = { at: now(), x: self.me.x, y: self.me.y, victim: self.prey, room: nearestRoom(self.me), before: memory.rooms };
    self.lastSeen.delete(self.prey);
  }

  function changePhase(before) {
    const { phase, meeting: debate } = self.status;
    Object.assign(self, { me: null, around: [], bodies: [] }); // everyone is sent back to the centre
    senses.forget();
    plans.drop();
    thought = '';
    if (phase === 'lobby') {
      self.dead.clear();
      if (auto && number === 1) startAt = now() + AUTO_START_MS;
    } else if (phase === 'play') {
      memory.forget({ everything: before === 'lobby' });
      self.struck = null;
      self.lastSeen.clear();
      self.fallen.clear();
      mind().resume(before === 'lobby');
      plans.drop(dice.about(before === 'lobby' ? 1700 : 650, 0.4));
    } else if (phase === 'meeting') {
      if (self.isSpreading) self.dead.clear();
      mind().gather(debate.dead.filter((id) => !self.dead.has(id)), self.faces.get(debate.body?.character));
      for (const id of debate.dead) self.dead.add(id);
      meeting.open();
    } else if (phase === 'verdict') {
      mind().judge(debate.verdict);
      if (debate.verdict.ejected !== null) self.dead.add(debate.verdict.ejected);
    }
  }

  return {
    receive(message) {
      if (message.t === 'roster') {
        self.everyone = message.players.map((p) => p.id);
        self.faces = new Map(message.players.map((p) => [p.character, p.id]));
        self.names = message.players.map((p) => p.name);
        joinAt ??= now();
        getReady(message);
      } else if (message.t === 'refused') joinAt = now() + RETRY_MS;
      else if (message.t === 'welcome') self.id = message.id;
      else if (message.t === 'state') look(message);
      else if (message.t === 'status') update(message);
    },
    tick() {
      const { phase } = self.status;
      if (self.id === null) {
        if (joinAt !== null && now() >= joinAt) join();
        return;
      }
      if (phase === 'lobby' && now() >= startAt) start();
      if (now() >= sayReadyAt) {
        sayReadyAt = Infinity;
        send({ t: 'ready', id: true });
      }
      if (phase === 'meeting') meeting.tick();
      else if (self.me && phase !== 'verdict' && !self.status.frozen) {
        greetings.tick();
        plans.tick();
      }
    },
  };
}
