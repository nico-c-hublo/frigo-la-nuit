// What is worth knowing of a round: who wins, and the oddities a player would notice. It is told what the
// dashboard's recorder is told, events and frames, so that rounds are counted in the same way whether bots
// have just played them in quick time or people played them last week.
import { BLANK, LOOK } from '../../shared/rules.js';

const FROZEN_MS = 1000; // a mould that stays that long where it has just attacked
const STUCK_MS = 2000; // pushing against something for that long
const STILL = 0.5; // units: hardly moved since the last frame; one walks 6 in a twentieth of a second

const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** `isMould(id)` tells who is who; those who turn on the way are counted here. `round` is up to date at any time. */
export function createTally(isMould) {
  const round = {
    mode: 'classic',
    duration: 0,
    winner: null, // 'mould', 'healthy', or null for a round that does not end
    byTasks: false,
    kills: 0,
    seen: 0, // kills with a witness, the other mould aside
    frozen: 0, // moulds that stood by the body
    meetings: 0,
    ejected: { mould: 0, healthy: 0, nobody: 0 }, // in the contamination mode, « mould » is the source, here and below
    votes: { mould: 0, healthy: 0, blank: 0 }, // those of the healthy
    talks: [], // how long each meeting lasted, until the votes are shown
    sentences: 0,
    gaps: [], // between a sentence and the one before it, whoever said them
    answers: 0, // « C’est vrai » and « C’est faux »
    infected: 0,
    passedOn: 0, // … by someone who had been contaminated themselves
    turned: 0,
    sabotages: 0,
    works: 0, // tasks begun
    shared: 0, // while someone else was already at the same one
    refused: 0, // tasks said to be finished, and were not
    stuck: 0,
  };
  const turned = new Set();
  /** Those to be found: once turned, one is only an accomplice. */
  const isSought = (id) => isMould(id) && !turned.has(id);
  let strikes = []; // moulds that have not moved since they attacked: {who, at, x, y}
  let players = []; // as of the last frame
  let metAt = null;
  let saidAt = null;
  const pushes = new Map(); // id -> {x, y, since}: where they are pushing without moving

  const EVENTS = {
    start: (at, { mode = 'classic' }) => (round.mode = mode),
    infect(at, { who }) {
      round.infected += 1;
      if (turned.has(who)) round.passedOn += 1;
    },
    turn(at, { who }) {
      round.turned += 1;
      turned.add(who);
    },
    kill(at, { who, witnesses }) {
      round.kills += 1;
      if (witnesses.some((id) => !isMould(id))) round.seen += 1;
      strikes.push({ who, at });
    },
    report: (at) => meet(at),
    bell: (at) => meet(at),
    ring: (at) => meet(at),
    say(at) {
      round.sentences += 1;
      if (saidAt !== null) round.gaps.push(at - saidAt);
      saidAt = at;
    },
    answer: () => (round.answers += 1),
    verdict(at, { ejected, votes }) {
      if (metAt !== null) round.talks.push(at - metAt);
      round.ejected[ejected === null ? 'nobody' : isSought(ejected) ? 'mould' : 'healthy'] += 1;
      for (const [voter, target] of votes) {
        if (!isMould(voter) && !turned.has(voter)) round.votes[target === BLANK ? 'blank' : isSought(target) ? 'mould' : 'healthy'] += 1;
      }
    },
    sabotage: () => (round.sabotages += 1),
    work(at, { who, task }) {
      round.works += 1;
      if (players.some((p) => p.id !== who && p.work === task && !p.ghost)) round.shared += 1;
    },
    ignored(at, { action }) {
      if (action === 'done') round.refused += 1;
    },
    end(at, { winner, reason }) {
      Object.assign(round, { winner, byTasks: winner === 'healthy' && reason.includes('°C'), duration: at });
    },
  };

  function meet(at) {
    round.meetings += 1;
    strikes = [];
    metAt = at;
    saidAt = null;
  }

  return {
    round,
    /** `at` counts from the start of the round, in ms. */
    event: (at, kind, data) => EVENTS[kind]?.(at, data),
    /** `frame` is what Game.inspect() returns. */
    frame(at, frame) {
      players = frame.players.map(([id, x, y, , moving, look, , work]) => ({ id, x, y, moving, ghost: look === LOOK.ghost, work }));
      if (frame.phase !== 'play') return;
      const now = new Map(players.map((p) => [p.id, p]));
      strikes = strikes.filter((strike) => {
        const place = now.get(strike.who);
        if (!place) return false;
        if (strike.x === undefined) Object.assign(strike, { x: place.x, y: place.y });
        if (gap(place, strike) > STILL) return false;
        if (at - strike.at < FROZEN_MS) return true;
        round.frozen += 1;
        return false;
      });
      for (const { id, x, y, moving } of players) {
        const push = pushes.get(id);
        if (!moving || !push || gap(push, { x, y }) > STILL) pushes.set(id, { x, y, since: at });
        else if (at - push.since > STUCK_MS) {
          round.stuck += 1;
          push.since = Infinity; // counted once, until they move again
        }
      }
    },
  };
}

const FEW = 30; // rounds: with fewer, a percentage would look more certain than it is

const total = (values) => values.reduce((sum, value) => sum + value, 0);
const share = (part, whole) => (whole ? Math.round((100 * part) / whole) : 0);
/** « 50, 20, 30 % » */
export const split = (values) => (total(values) ? `${values.map((n) => share(n, total(values))).join(', ')} %` : '–');
export const median = (values) => values.toSorted((a, b) => a - b)[values.length >> 1];

/** Several rounds of the same mode in a few lines, for a table: name of the line -> text or number. */
export function summary(rounds) {
  const over = rounds.filter((r) => r.winner);
  const sum = (value) => total(rounds.map(value));
  const each = (value) => (sum(value) / rounds.length).toFixed(1);
  const per100 = (value) => Math.round((100 * sum(value)) / rounds.length);
  const wins = over.filter((r) => r.winner === 'mould').length;
  const won = wins / over.length;
  const margin = Math.round(196 * Math.sqrt((won * (1 - won)) / over.length));
  const byTasks = over.filter((r) => r.byTasks).length;
  const isFew = over.length < FEW;
  const middle = (value) => {
    const times = rounds.flatMap(value);
    return times.length ? `${(median(times) / 1000).toFixed(1)} s` : '–';
  };
  const perMeeting = (value) => (sum((r) => r.meetings) ? (sum(value) / sum((r) => r.meetings)).toFixed(1) : '–');
  const isSpreading = rounds[0].mode === 'contamination';
  const quiet = rounds.filter((r) => !r.meetings).length;
  return {
    'moisis gagnants': isFew ? `${wins} sur ${over.length}` : `${Math.round(100 * won)} % ± ${margin}`,
    'par missions': isFew ? `${byTasks} sur ${over.length}` : `${share(byTasks, over.length)} %`,
    'durée médiane': over.length ? `${Math.round(median(over.map((r) => r.duration)) / 1000)} s` : '–',
    ...(isSpreading
      ? { contaminations: each((r) => r.infected), 'dont par un converti': each((r) => r.passedOn), 'dont devenus moisis': each((r) => r.turned) }
      : { éliminations: each((r) => r.kills), 'dont vues': `${share(sum((r) => r.seen), sum((r) => r.kills))} %` }),
    réunions: each((r) => r.meetings),
    ...(!isSpreading && { 'sans aucune réunion': isFew ? `${quiet} sur ${rounds.length}` : `${share(quiet, rounds.length)} %` }),
    'durée d’une réunion': middle((r) => r.talks),
    'phrases par réunion': perMeeting((r) => r.sentences),
    'entre deux phrases': middle((r) => r.gaps),
    'vrai ou faux par réunion': perMeeting((r) => r.answers),
    [isSpreading ? 'congelés : souche, autre, personne' : 'exclus : moisi, sain, personne']: split(['mould', 'healthy', 'nobody'].map((who) => sum((r) => r.ejected[who]))),
    [`votes des sains : ${isSpreading ? 'souche, autre' : 'moisi, sain'}, blanc`]: split(['mould', 'healthy', 'blank'].map((who) => sum((r) => r.votes[who]))),
    sabotages: each((r) => r.sabotages),
    'missions en double': `${share(sum((r) => r.shared), sum((r) => r.works))} %`,
    ...(!isSpreading && { 'figé après une attaque *': per100((r) => r.frozen) }),
    'fausse fin de mission *': per100((r) => r.refused),
    'bloqué contre un mur *': per100((r) => r.stuck),
    'sans fin': rounds.length - over.length,
  };
}

/** Prints columns, [title, {line: value}], side by side. */
export function printTable(columns) {
  const lines = [...new Set(columns.flatMap(([, column]) => Object.keys(column)))];
  const row = (line) => Object.fromEntries(columns.map(([title, column]) => [title, column[line] ?? '–']));
  console.table(Object.fromEntries(lines.map((line) => [line, row(line)])));
}
