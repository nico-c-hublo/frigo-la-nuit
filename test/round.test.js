import assert from 'node:assert/strict';
import test from 'node:test';
import { Game } from '../game.js';
import { CHARACTERS } from '../shared/characters.js';
import { route } from '../shared/map.js';
import { TICK_RATE } from '../shared/movement.js';
import { WORK_RANGE } from '../shared/rules.js';
import { ICE, stopOf } from '../shared/tasks.js';

const WORK_MS = 7000;

/** Plays a whole round on foot with a clock of its own; returns how long it took, in seconds. */
function playRound(count, seed) {
  let time = 0;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const game = new Game({ now: () => time, random });
  const walkers = CHARACTERS.slice(0, count).map(({ id }) => {
    const walker = { room: 'etagere', path: [], sequence: 0, status: null, busyUntil: 0 };
    walker.player = game.join({ name: id, character: id }, (m) => m.t === 'status' && (walker.status = m));
    return walker;
  });
  for (const { player } of walkers) player.ready = true;
  game.start();

  function act(walker) {
    const { player, status } = walker;
    if (game.phase !== 'play' || time < walker.busyUntil) return;
    if (walker.working) {
      game.finish(player, walker.working);
      walker.working = null;
    }
    if (!walker.path.length) {
      const next = status.ice ? ICE : status.tasks.find(([, done]) => !done)?.[0];
      if (!next) return;
      const stop = stopOf(next, status.ice > 0);
      walker.goal = { id: next, ...stop };
      walker.path = [...route(walker.room, stop.room), stop];
      walker.room = stop.room;
    }
    const [target] = walker.path;
    const { x, y } = player.position;
    const distance = Math.hypot(target.x - x, target.y - y);
    if (distance < (walker.path.length > 1 ? 5 : WORK_RANGE - 5)) {
      walker.path.shift();
      if (walker.path.length) return;
      const { id } = walker.goal;
      if (id === ICE && status.ice) return game.finish(player, id);
      game.work(player, id);
      if (id !== ICE) Object.assign(walker, { working: id, busyUntil: time + WORK_MS });
      return;
    }
    const push = (d) => Math.round((d / distance) * 100);
    game.input(player, { s: ++walker.sequence, x: push(target.x - x), y: push(target.y - y) });
  }

  while (game.phase === 'play') {
    time += 1000 / TICK_RATE;
    assert.ok(time < 300_000, `partie sans fin : ${JSON.stringify(walkers.map((w) => [w.player.position, w.goal?.id]))}`);
    for (const walker of walkers) act(walker);
    game.tick();
  }
  assert.equal(game.result.winner, 'healthy');
  assert.equal(walkers[0].status.temperature, 4);
  return time / 1000;
}

test('des parties entières, à pied et sans attaque, se gagnent par les missions', () => {
  const times = Array.from({ length: 40 }, (_, i) => playRound(4 + (i % 7), 1000 + i * 77));
  const [shortest, longest] = [Math.min(...times), Math.max(...times)];
  assert.ok(shortest > 60 && longest < 180, `entre ${shortest.toFixed(0)} et ${longest.toFixed(0)} s`);
  if (process.env.SHOW) console.log(`de ${shortest.toFixed(0)} à ${longest.toFixed(0)} s`);
});
