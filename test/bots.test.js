import assert from 'node:assert/strict';
import test from 'node:test';
import { createBot } from '../bots/bot.js';
import { findPath, isClear, walkingDistance } from '../bots/paths.js';
import { createSenses } from '../bots/senses.js';
import { createDice, createTemper } from '../bots/temper.js';
import { BELL, ROOMS, roomCentre } from '../shared/map.js';
import { TICK_RATE, step } from '../shared/movement.js';
import { LOOK, REPORT_RANGE } from '../shared/rules.js';
import { PLACES } from '../shared/sabotage.js';
import { TASKS, stopOf } from '../shared/tasks.js';
import { canSee } from '../shared/vision.js';
import { playRounds } from '../tools/bench/tally.js';
import { seeded } from '../tools/bench/world.js';

const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** A bot on its own in the middle of a round, in front of a server that we play ourselves. */
function lonely({ at, seed = 1, ...status }) {
  const world = { time: 0, position: { ...at }, others: [], bodies: [], sent: [] };
  const healthy = { ghost: false, mould: false, moulds: 1, sabotage: null, bell: { left: 1, wait: 0 }, tasks: [], ice: 0 };
  world.status = { t: 'status', phase: 'play', ...healthy, ...status };
  const bot = createBot({
    number: 1,
    now: () => world.time,
    random: seeded(seed),
    send(message) {
      if (message.t === 'input') world.position = step(world.position, message.x, message.y, world.status.ghost);
      else world.sent.push({ ...message, time: world.time, from: world.position });
    },
  });
  world.tell = (changes) => {
    Object.assign(world.status, changes);
    bot.receive({ ...world.status });
  };
  world.run = (seconds, until = () => false) => {
    for (const end = world.time + seconds * 1000; world.time < end && !until(); world.time += 1000 / TICK_RATE) {
      const { x, y } = world.position;
      bot.receive({ t: 'state', players: [[1, x, y, 1, 0, 0, 0], ...world.others], bodies: world.bodies });
      bot.tick();
    }
  };
  world.asked = (kind) => world.sent.filter((message) => message.t === kind);
  bot.receive({ t: 'roster', players: [1, 2, 3, 4].map((id) => ({ id, character: `c${id}` })) });
  bot.receive({ t: 'welcome', id: 1 });
  world.tell({});
  return world;
}

/** The last bit of floor before the object. */
const inFrontOf = (task) => findPath(roomCentre(stopOf(task).room), stopOf(task), createDice(seeded(1))).at(-2);

test('des parties entières entre bots finissent, sans moisi figé ni bot bloqué', () => {
  for (const count of [5, 8]) {
    for (const round of playRounds({ count, rounds: 6, seed: 42 })) {
      assert.ok(round.winner, 'partie sans fin');
      assert.equal(round.stuck, 0);
      assert.equal(round.frozen, 0);
    }
  }
});

test('la même graine redonne exactement les mêmes parties', () => {
  const [first, second, other] = [7, 7, 8].map((seed) => playRounds({ count: 5, rounds: 2, seed }));
  assert.deepEqual(first, second);
  assert.notDeepEqual(first, other);
});

test('un moisi qui attaque pendant une mission s’en va aussitôt', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const at = inFrontOf('givre');
    const world = lonely({ at, seed, mould: true, mates: [], cooldown: 60_000, sabotageWait: 600_000, tasks: [['givre', false]] });
    world.run(10, () => world.asked('work').length);
    assert.equal(world.asked('work').length, 1);
    world.others = [[2, at.x + 30, at.y, 1, 0, LOOK.normal, 0]];
    world.tell({ cooldown: 0 });
    world.run(30, () => world.asked('kill').length);
    assert.equal(world.asked('kill')[0]?.id, 2);
    world.others = [];
    world.tell({ cooldown: 20_000 });
    const { position } = world;
    world.run(1);
    assert.ok(gap(world.position, position) > 5, `graine ${seed} : toujours sur place`);
    assert.equal(world.asked('done').length, 0);
  }
});

test('un bot éliminé en pleine mission la recommence au lieu de prétendre l’avoir finie', () => {
  const world = lonely({ at: inFrontOf('bocaux'), tasks: [['bocaux', false]] });
  world.run(10, () => world.asked('work').length);
  assert.equal(world.asked('work').length, 1);
  world.tell({ ghost: true });
  world.run(30, () => world.asked('done').length);
  assert.deepEqual(world.sent.filter((m) => m.t !== 'think').map((m) => m.t), ['work', 'work', 'done']);
});

test('un bot contourne les objets pour aller signaler un corps', () => {
  // In each of these cases, whoever walks straight ends up pushing against something, too far to report.
  const cases = [
    [{ x: 881, y: 633 }, { x: 828, y: 526 }],
    [{ x: 1214, y: 342 }, { x: 1162, y: 437 }],
    [{ x: 1194, y: 1107 }, { x: 1245, y: 1009 }],
  ];
  for (const [at, body] of cases) {
    const world = lonely({ at });
    world.bodies = [[3, 'carotte', body.x, body.y]];
    world.run(8, () => world.asked('report').length);
    const [report] = world.asked('report');
    assert.equal(report?.id, 3, `toujours loin de ${body.x}, ${body.y}`);
    assert.ok(gap(report.from, body) <= REPORT_RANGE && canSee(report.from, body));
  }
});

test('un bot qui a vu une attaque va convoquer une réunion', () => {
  const world = lonely({ at: roomCentre('etagere') });
  world.others = [[2, 700, 600, 1, 0, LOOK.attacking, 0]];
  world.run(2);
  world.others = [];
  world.run(10, () => world.asked('bell').length);
  assert.equal(world.asked('bell').length, 1);
});

test('on rejoint à pied tout ce qui sert, de n’importe quelle pièce', () => {
  const dice = createDice(seeded(3));
  const goals = [BELL, ...Object.values(PLACES), ...Object.values(TASKS).flatMap((task) => task.stops)];
  for (const room of Object.keys(ROOMS)) {
    const from = roomCentre(room);
    for (const goal of goals) {
      const path = findPath(from, goal, dice);
      const arrival = path.at(-2); // the last point is the goal itself, which may be an object
      assert.ok(gap(arrival, goal) < 35, `${room} : on reste à ${gap(arrival, goal).toFixed(0)} du but`);
      for (let i = 2; i < path.length - 1; i++) assert.ok(isClear(path[i - 1], path[i]));
      assert.ok(walkingDistance(from, goal) < 2500);
    }
  }
});

test('voir n’est pas encore remarquer, surtout pendant une mission', () => {
  const delay = (seed, busy) => {
    let time = 0;
    const dice = createDice(seeded(seed));
    const senses = createSenses({ now: () => time, dice, temper: createTemper(dice) });
    const message = { players: [[1, 0, 0, 1, 0, 0, 0]], bodies: [[2, 'carotte', 10, 0]] };
    while (!senses.look(message, { id: 1, busy }).bodies.length) time += 10;
    return time;
  };
  const median = (busy) => Array.from({ length: 101 }, (_, seed) => delay(seed, busy)).sort((a, b) => a - b)[50];
  assert.ok(median(false) > 300 && median(false) < 600);
  assert.ok(median(true) > 1.5 * median(false));
});
