// A fridge without network nor waiting: the real rules and the real bots, on a clock that jumps from
// one step to the next. The same seed always gives the same rounds.
import { createBot } from '../../bots/bot.js';
import { Game } from '../../game.js';
import { ACTIONS, SNAPSHOT_RATE } from '../../server.js';
import { TICK_RATE } from '../../shared/movement.js';

const STEPS = 60; // per second: enough for both the bots and the server to fall on a step
const BOT_EVERY = STEPS / TICK_RATE;
const GAME_EVERY = STEPS / SNAPSHOT_RATE;

export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * `mode` and `unseen` are those of the lobby. `onEvent(kind, data)` hears what the game announces, `onIgnored(player, action, id)` what a bot asks for
 * in vain, `onThought(player, message)` what it says of itself, and `onTick()` comes after each tick of the game.
 */
export function createWorld({ count, seed, mode = 'classic', unseen = false, onEvent = () => {}, onIgnored = () => {}, onThought = () => {}, onTick = () => {} }) {
  const random = seeded(seed);
  let steps = 0;
  let events = 0;
  const now = () => (steps * 1000) / STEPS;
  const seats = [];

  const roster = () => ({ t: 'roster', phase: game.phase, players: game.roster() });
  const game = new Game({
    now,
    random,
    onRoster: () => seats.forEach((seat) => seat.post(roster())),
    onEvent(kind, data) {
      events += 1;
      onEvent(kind, data);
    },
  });

  game.setMode(null, mode);
  game.unseen = unseen;

  /** Like the server: what a bot sends is obeyed at once, what it is told arrives at the next step. */
  function hear(seat, message) {
    if (message.t === 'join') seat.player ??= game.join(message, seat.post);
    else if (!seat.player) return;
    else if (message.t === 'input') game.input(seat.player, message);
    else if (message.t === 'think') onThought(seat.player, message);
    else if (ACTIONS.has(message.t)) {
      const before = events;
      ACTIONS.get(message.t)(game, seat.player, message.id);
      if (events === before) onIgnored(seat.player, message.t, message.id);
    }
  }

  for (let number = 1; number <= count; number++) {
    const seat = { player: null, mail: [] };
    // Copied, because the game goes on changing its own; but for the most frequent, made anew each time.
    seat.post = (message) => seat.mail.push(message.t === 'state' ? message : JSON.parse(JSON.stringify(message)));
    seat.bot = createBot({ number, count, auto: true, now, random, send: (message) => hear(seat, message) });
    seat.post(roster());
    seats.push(seat);
  }

  return {
    game,
    now,
    step() {
      steps += 1;
      for (const seat of seats) for (const message of seat.mail.splice(0)) seat.bot.receive(message);
      if (steps % BOT_EVERY === 0) for (const { bot } of seats) bot.tick();
      if (steps % GAME_EVERY) return;
      game.tick();
      onTick();
      for (const { player, post } of seats) if (player) post(game.snapshot(player));
    },
  };
}
