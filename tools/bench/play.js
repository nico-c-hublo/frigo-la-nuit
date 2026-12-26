// Rounds of bots in quick time, one after the other.
import { createTally } from '../measure/round.js';
import { createWorld } from './world.js';

const ENDLESS_MS = 20 * 60_000; // no round should last that long

/** Plays `rounds` rounds in a row, with the same bots. */
export function playRounds({ count, rounds, seed, mode, unseen }) {
  const done = [];
  let tally = null;
  let began = 0;

  function onEvent(kind, data) {
    if (kind === 'start') {
      tally = createTally((id) => game.players.get(id).mould);
      began = now();
    }
    tally?.event(now() - began, kind, data);
    if (kind === 'end') close();
  }

  function close() {
    done.push(tally.round);
    tally = null;
  }

  const { game, now, step } = createWorld({
    count,
    seed,
    mode,
    unseen,
    onEvent,
    onIgnored: (player, action) => tally?.event(now() - began, 'ignored', { who: player.id, action }),
    onTick: () => tally?.frame(now() - began, game.inspect()),
  });
  while (done.length < rounds) {
    step();
    if (!tally || now() - began < ENDLESS_MS) continue;
    close();
    break; // nobody will start another one
  }
  return done;
}
