// What is worth knowing of a round played by bots: who wins, and the oddities a player would notice.
import { BLANK, WARM } from '../../shared/rules.js';
import { createWorld } from './world.js';

const ENDLESS_MS = 20 * 60_000; // no round should last that long
const FROZEN_MS = 1000; // a mould that stays that long where it has just attacked
const STUCK_MS = 2000; // pushing against something for that long
const STILL = 0.5; // units: hardly moved since the last tick; one walks 6

const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

const newRound = (at) => ({
  at,
  duration: 0,
  winner: null, // 'mould', 'healthy', or null for a round that never ends
  byTasks: false,
  temperature: WARM,
  kills: 0,
  seen: 0, // kills with a witness, the other mould aside
  frozen: 0, // moulds that stood by the body
  meetings: 0,
  ejected: { mould: 0, healthy: 0, nobody: 0 },
  votes: { mould: 0, healthy: 0, blank: 0 }, // those of the healthy
  sabotages: 0,
  shut: 0, // doors that nobody closed in time
  works: 0, // tasks begun
  shared: 0, // while someone else was already at the same one
  refused: 0, // tasks said to be finished, and were not
  stuck: 0,
});

/** Plays `rounds` rounds in a row, with the same bots. */
export function playRounds({ count, rounds, seed }) {
  const done = [];
  let round = null;
  let strikes = []; // moulds that have not moved since they attacked: {who, at, x, y}
  let pushes = new Map(); // player -> {x, y, since}: where they are pushing without moving

  function onEvent(kind, data) {
    if (kind === 'start') {
      round = newRound(now());
      strikes = [];
      pushes = new Map();
    }
    if (!round) return;
    if (kind === 'kill') {
      round.kills += 1;
      if (data.witnesses.some((id) => !game.players.get(id).mould)) round.seen += 1;
      const { x, y } = game.players.get(data.who).position;
      strikes.push({ who: data.who, at: now(), x, y });
    } else if (kind === 'report' || kind === 'bell') {
      round.meetings += 1;
      strikes = [];
    } else if (kind === 'verdict') {
      round.ejected[data.ejected === null ? 'nobody' : data.wasMould ? 'mould' : 'healthy'] += 1;
      const isMould = (id) => game.players.get(id)?.mould;
      for (const [voter, target] of data.votes) {
        if (!isMould(voter)) round.votes[target === BLANK ? 'blank' : isMould(target) ? 'mould' : 'healthy'] += 1;
      }
    } else if (kind === 'sabotage') round.sabotages += 1;
    else if (kind === 'shut') round.shut += 1;
    else if (kind === 'work') {
      round.works += 1;
      if ([...game.players.values()].some((p) => p.id !== data.who && !p.ghost && p.work?.id === data.task)) round.shared += 1;
    } else if (kind === 'end') {
      const byTasks = data.winner === 'healthy' && data.reason.includes('°C');
      close({ winner: data.winner, byTasks, temperature: game.inspect().temperature });
    }
  }

  function close(result) {
    done.push(Object.assign(round, result, { duration: now() - round.at }));
    round = null;
  }

  function onAttempt(player, action, id, heeded) {
    if (round && action === 'done' && !heeded) round.refused += 1;
  }

  function onTick() {
    if (!round || game.phase !== 'play') return;
    strikes = strikes.filter((strike) => {
      if (gap(game.players.get(strike.who).position, strike) > STILL) return false;
      if (now() - strike.at < FROZEN_MS) return true;
      round.frozen += 1;
      return false;
    });
    for (const player of game.players.values()) {
      const { x, y } = player.position;
      const push = pushes.get(player);
      if (now() - player.lastMove > 150 || !push || gap(push, player.position) > STILL) pushes.set(player, { x, y, since: now() });
      else if (now() - push.since > STUCK_MS) {
        round.stuck += 1;
        push.since = Infinity; // counted once, until they move again
      }
    }
  }

  const { game, now, step } = createWorld({ count, seed, onEvent, onAttempt, onTick });
  while (done.length < rounds) {
    step();
    if (!round || now() - round.at < ENDLESS_MS) continue;
    close({ winner: null });
    break; // nobody will start another one
  }
  return done;
}
