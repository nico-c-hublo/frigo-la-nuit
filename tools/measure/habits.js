// How people play, measured from a recorded round: how long things take them, how straight they walk,
// what they say and how they vote. Next to the same figures for the bots, it tells what to change in bots/.
import { walkingDistance } from '../../bots/paths.js';
import { TILE, nearestRoom } from '../../shared/map.js';
import { BLANK, LOOK, REPORT_RANGE, VISION } from '../../shared/rules.js';
import { ICE, TASKS } from '../../shared/tasks.js';
import { canSee } from '../../shared/vision.js';
import { median, split } from './round.js';

const SETTLE_MS = 300; // someone who has just stopped still counts as moving for a moment
const JUMP = 60; // units: farther than this between two frames, someone was moved, not walking
const SHORT = 5 * TILE; // a way too short to say anything of how straight one walks
const SLIP_MS = 1000; // an alarm that soon after one's own attack was a second tap, not a decision
const LINGER_MS = 4000; // that long within reach of a body, one had time to raise the alarm

/** What is gathered about a group of players. Durations are in ms. */
export const newHabits = () => ({
  tasks: Object.fromEntries(Object.keys(TASKS).map((id) => [id, []])), // from the first gesture to the last
  detours: [], // between two tasks: the way walked, over the shortest one
  still: { yes: 0, no: 0 }, // frames without a task at hand: standing still or not
  alarms: [], // from a body coming into sight to its report
  ignored: { yes: 0, no: 0 }, // bodies a healthy player came within reach of: stayed there without raising the alarm?
  repairs: [], // from a sabotage to a hand on what is broken
  firstWords: [], // from the start of a meeting
  sentences: [], // per meeting
  answers: { yes: 0, no: 0 },
  votes: [], // from the start of a meeting
  ballots: { mould: 0, healthy: 0, blank: 0 }, // of the healthy
  silent: { yes: 0, no: 0 }, // did not vote
  truths: { yes: 0, no: 0 }, // the healthy saying where they are…
  mouldTruths: { yes: 0, no: 0 }, // … and the moulds
  strikes: [], // from being able to attack to doing it
  seen: { yes: 0, no: 0 }, // attacks with a witness
  ownReports: { yes: 0, no: 0 }, // meetings about a victim: called by the one who did it?
  slips: 0, // … and right after the attack
});

/** `habitsOf(id)` gives the group of a player, see newHabits; it is filled as the round goes. */
export function followHabits({ isMould, habitsOf }) {
  const all = new Map(); // id -> what one player is up to
  let phase = '';
  let sabotage = null; // {at, came: ids}
  let meeting = null; // {at, sentences: id -> number, voters}
  let killers = new Map(); // victim -> {who, at}
  const turned = new Set(); // in the contamination mode: with the moulds now, but not the one to be found
  const isHealthy = (id) => !isMould(id) && !turned.has(id);
  const count = (tally, yes) => (tally[yes ? 'yes' : 'no'] += 1);

  const of = (id) => {
    if (!all.has(id)) all.set(id, { place: null, ghost: false, busy: null, work: null, trip: null, sights: new Map(), near: new Map(), readyAt: null, left: null });
    return all.get(id);
  };

  /** Hands on something: standing still is no longer hesitating. */
  const settle = (player, at) => (player.busy = { at });

  function depart(player) {
    player.trip = player.place && !player.ghost ? { from: player.place, walked: 0 } : null;
  }

  function arrive(id) {
    const { trip, place } = of(id);
    const shortest = trip ? walkingDistance(trip.from, place) : 0;
    if (shortest > SHORT) habitsOf(id).detours.push(trip.walked / shortest);
    of(id).trip = null;
  }

  /** The bodies are about to go: who had been standing next to one? `who` is the one that reports `body`, if any. */
  function closeBodies({ who, body } = {}) {
    for (const [id, { near }] of all) {
      for (const [other, { longest }] of near) count(habitsOf(id).ignored, longest >= LINGER_MS && !(id === who && other === body));
      near.clear();
    }
  }

  function meet(at, report) {
    closeBodies(report);
    const alive = [...all].filter(([, p]) => !p.ghost);
    meeting = { at, sentences: new Map(alive.map(([id]) => [id, 0])), voters: new Set() };
    sabotage = null;
    for (const [, player] of all) Object.assign(player, { left: player.place, busy: null, work: null, trip: null, readyAt: null, sights: new Map() });
  }

  /** The meeting is over: time to count those who kept quiet. */
  function closeMeeting(votes) {
    if (!meeting) return;
    for (const [id, sentences] of meeting.sentences) {
      habitsOf(id).sentences.push(sentences);
      count(habitsOf(id).silent, !meeting.voters.has(id));
    }
    for (const [id, target] of votes) if (isHealthy(id)) habitsOf(id).ballots[target === BLANK ? 'blank' : isMould(target) ? 'mould' : 'healthy'] += 1;
    meeting = null;
    killers = new Map();
  }

  const EVENTS = {
    work(at, { who, task }) {
      arrive(who);
      const player = of(who);
      player.work = { task, at };
      settle(player, at);
    },
    ice(at, { who }) {
      arrive(who);
      depart(of(who));
    },
    done(at, { who, task }) {
      const player = of(who);
      if (task === ICE) arrive(who);
      else if (player.work?.task === task) habitsOf(who).tasks[task].push(at - player.work.at);
      Object.assign(player, { work: null, busy: null });
      depart(player);
    },
    kill(at, { who, target, witnesses }) {
      const player = of(who);
      if (player.readyAt !== null) habitsOf(who).strikes.push(at - player.readyAt);
      count(habitsOf(who).seen, witnesses.some((id) => !isMould(id)));
      killers.set(target, { who, at });
      Object.assign(player, { readyAt: null, trip: null });
      Object.assign(of(target), { ghost: true, trip: null, busy: null, work: null });
    },
    sabotage: (at) => (sabotage = { at, came: new Set() }),
    fix(at, { who }) {
      settle(of(who), at);
      if (!sabotage || sabotage.came.has(who)) return;
      sabotage.came.add(who);
      habitsOf(who).repairs.push(at - sabotage.at);
    },
    repaired: () => (sabotage = null),
    shut: () => (sabotage = null),
    report(at, { who, body }) {
      const since = of(who).sights.get(body);
      const killer = killers.get(body);
      if (killer?.who !== who && since !== undefined) habitsOf(who).alarms.push(at - since);
      if (killer) count(habitsOf(killer.who).ownReports, killer.who === who);
      if (killer?.who === who && at - killer.at < SLIP_MS) habitsOf(who).slips += 1;
      meet(at, { who, body });
    },
    bell: (at) => meet(at),
    ring: (at) => meet(at),
    turn: (at, { who }) => turned.add(who),
    end: () => closeBodies(),
    say(at, { who, what, room }) {
      if (!meeting) return;
      if (!meeting.sentences.get(who)) habitsOf(who).firstWords.push(at - meeting.at);
      meeting.sentences.set(who, (meeting.sentences.get(who) ?? 0) + 1);
      const { left } = of(who);
      if (what === 'here' && left) count(habitsOf(who)[isHealthy(who) ? 'truths' : 'mouldTruths'], nearestRoom(left) === room);
    },
    answer: (at, { who, yes }) => count(habitsOf(who).answers, yes),
    vote(at, { who }) {
      if (!meeting) return;
      meeting.voters.add(who);
      habitsOf(who).votes.push(at - meeting.at);
    },
    verdict: (at, { votes }) => closeMeeting(votes),
  };

  function lookAround(id, player, at, frame) {
    const sight = isMould(id) ? VISION.mould : frame.sabotage === 'light' ? VISION.dark : VISION.healthy;
    for (const [body, , x, y] of frame.bodies) {
      if (!player.sights.has(body) && canSee(player.place, { x, y }, sight)) player.sights.set(body, at);
    }
  }

  /** How long they have been where their button raises the alarm. */
  function standBy(player, at, { bodies }) {
    for (const [body, , x, y] of bodies) {
      const stay = player.near.get(body);
      if (!canSee(player.place, { x, y }, REPORT_RANGE)) {
        if (stay) stay.since = null;
      } else if (!stay) player.near.set(body, { since: at, longest: 0 });
      else {
        stay.since ??= at;
        stay.longest = Math.max(stay.longest, at - stay.since);
      }
    }
  }

  return {
    event: (at, kind, data) => EVENTS[kind]?.(at, data),
    frame(at, frame) {
      ({ phase } = frame);
      for (const [id, x, y, , moving, look, , , cooldown] of frame.players) {
        const player = of(id);
        const step = player.place ? Math.hypot(x - player.place.x, y - player.place.y) : 0;
        player.ghost = look === LOOK.ghost;
        if (phase !== 'play') continue; // everyone has been sent back to the centre
        player.place = { x, y };
        if (player.trip && step < JUMP) player.trip.walked += step;
        if (moving && player.busy && at > player.busy.at + SETTLE_MS) player.busy = null;
        if (player.ghost || look === LOOK.frozen) continue;
        if (!player.busy) count(habitsOf(id).still, !moving);
        if (isMould(id) && !cooldown) player.readyAt ??= at;
        lookAround(id, player, at, frame);
        if (isHealthy(id)) standBy(player, at, frame);
      }
    },
  };
}

const seconds = (values) => (values.length ? `${(median(values) / 1000).toFixed(1)} s (${values.length})` : '–');
const often = ({ yes, no }) => (yes + no ? `${Math.round((100 * yes) / (yes + no))} % (${yes + no})` : '–');
const mean = (values) => (values.length ? `${(values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(1)} (${values.length})` : '–');

/** A group in a few lines, for a table. In brackets: how many times it was measured. */
export const describeHabits = (habits) => ({
  'immobile, hors mission': often(habits.still).replace(/ \(.*/, ''),
  'chemin parcouru, 1 = le plus court': habits.detours.length ? `${median(habits.detours).toFixed(2)} (${habits.detours.length})` : '–',
  'voir un corps, puis le signaler': seconds(habits.alarms),
  'sain : reste 4 s près d’un corps sans le dire': often(habits.ignored),
  'aller réparer un sabotage': seconds(habits.repairs),
  'première phrase en réunion': seconds(habits.firstWords),
  'phrases par réunion': mean(habits.sentences),
  'réponses « C’est vrai »': often(habits.answers),
  'moment du vote': seconds(habits.votes),
  'ne vote pas': often(habits.silent),
  'votes des sains : moisi, sain, blanc': split(Object.values(habits.ballots)),
  'sain : dit où il est vraiment': often(habits.truths),
  'moisi : dit où il est vraiment': often(habits.mouldTruths),
  'moisi : attaque prête, puis attaque': seconds(habits.strikes),
  'moisi : attaque vue': often(habits.seen),
  'moisi : signale sa victime': often(habits.ownReports),
  'moisi : attaque, puis alerte en moins d’1 s': often({ yes: habits.slips, no: habits.seen.yes + habits.seen.no - habits.slips }),
});

/** How long each task takes, for a table. */
export const describeTasks = (habits) =>
  Object.fromEntries(Object.keys(TASKS).filter((id) => id !== ICE).map((id) => [TASKS[id].title, seconds(habits.tasks[id])]));
