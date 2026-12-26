import assert from 'node:assert/strict';
import test from 'node:test';
import { createBot } from '../bots/bot.js';
import { createDoubts } from '../bots/doubts.js';
import { NAMES } from '../bots/names.js';
import { findByway, findPath, isClear, walkingDistance } from '../bots/paths.js';
import { WORK_S } from '../bots/plans.js';
import { createSenses } from '../bots/senses.js';
import { createDice, createTemper } from '../bots/temper.js';
import { cleanName } from '../game.js';
import { BELL, ROOMS, nearestRoom, roomCentre } from '../shared/map.js';
import { TICK_RATE, step } from '../shared/movement.js';
import { BLANK, LOOK, REPORT_RANGE } from '../shared/rules.js';
import { PLACES } from '../shared/sabotage.js';
import { TASKS, stopOf } from '../shared/tasks.js';
import { canSee } from '../shared/vision.js';
import { playRounds } from '../tools/bench/play.js';
import { createWorld, seeded } from '../tools/bench/world.js';
import { followHabits, newHabits } from '../tools/measure/habits.js';
import { median } from '../tools/measure/round.js';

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
      const [x, y] = [world.position.x, world.position.y].map((v) => Math.round(v * 100) / 100); // as the server does
      bot.receive({ t: 'state', players: [[1, x, y, 1, 0, 0, 0], ...world.others], bodies: world.bodies, waves: world.waves });
      bot.tick();
    }
  };
  world.asked = (kind) => world.sent.filter((message) => message.t === kind);
  bot.receive({ t: 'roster', players: [1, 2, 3, 4, 5, 6].map((id) => ({ id, name: `n${id}`, character: `c${id}` })) });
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
    const at = inFrontOf('perimes'); // the longest: time enough to attack before it is done
    const world = lonely({ at, seed, mould: true, mates: [], cooldown: 60_000, sabotageWait: 600_000, tasks: [['perimes', false]] });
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

test('un bot finit sa mission avant d’aller réparer', () => {
  let repairs = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const world = lonely({ at: inFrontOf('perimes'), seed, tasks: [['perimes', false], ['givre', false]] });
    world.run(10, () => world.asked('work').length);
    world.tell({ sabotage: { kind: 'door', held: [] } });
    world.run(40, () => world.asked('fix').length);
    const [work, next] = world.sent.filter((m) => m.t !== 'think');
    assert.deepEqual([work.t, next.t, next.id], ['work', 'done', work.id], `graine ${seed}`);
    repairs += world.asked('fix').length;
  }
  assert.ok(repairs > 5, 'il y va ensuite, le plus souvent');
});

test('un bot laisse le plus souvent une mission à qui est déjà devant, mais pas sa dernière', () => {
  const begun = (seed, tasks) => {
    const stop = inFrontOf('perimes');
    const world = lonely({ at: roomCentre(stopOf('perimes').room), seed, tasks: tasks.map((id) => [id, false]) });
    world.others = [[2, stop.x, stop.y, 1, 0, LOOK.normal, 0]];
    world.run(40, () => world.asked('work').length);
    return world.asked('work')[0]?.id;
  };
  const seeds = Array.from({ length: 20 }, (_, i) => i + 1);
  const elsewhere = seeds.filter((seed) => begun(seed, ['perimes', 'givre']) === 'givre').length;
  assert.ok(elsewhere > 10, `ailleurs ${elsewhere} fois sur 20`);
  for (const seed of seeds.slice(0, 5)) assert.equal(begun(seed, ['perimes']), 'perimes');
});

test('un crochet allonge le trajet comme demandé, sans sortir des pièces', () => {
  const dice = createDice(seeded(3));
  const [from, to] = ['thermostat', 'bocaux'].map((id) => roomCentre(stopOf(id).room));
  for (const stretch of [1.2, 1.5, 2]) {
    const aside = findByway(from, to, dice, stretch);
    const { x, y, w, h } = ROOMS[nearestRoom(aside)];
    assert.ok(aside.x >= x && aside.x <= x + w && aside.y >= y && aside.y <= y + h);
    const length = (walkingDistance(from, aside) + walkingDistance(aside, to)) / walkingDistance(from, to);
    assert.ok(Math.abs(length - stretch) < 0.15, `${length} au lieu de ${stretch}`);
  }
});

/** Those of the people recorded on 26 December 2026 are in docs/bots.md. */
test('les bots marchent et travaillent au rythme mesuré chez des joueurs', () => {
  const habits = newHabits();
  for (const seed of [1, 2, 3]) {
    let follower = null;
    let began = 0;
    let ends = 0;
    const world = createWorld({
      count: 7,
      seed,
      onEvent(kind, data) {
        if (kind === 'start') {
          follower = followHabits({ isMould: (id) => world.game.players.get(id).mould, habitsOf: () => habits });
          began = world.now();
        }
        follower?.event(world.now() - began, kind, data);
        if (kind === 'end') ends += 1;
      },
      onTick: () => follower?.frame(world.now() - began, world.game.inspect()),
    });
    while (ends < 5) world.step();
  }
  const detour = median(habits.detours);
  assert.ok(detour > 1.15 && detour < 1.6, `trajets : ${detour}`);
  for (const [id, aim] of Object.entries(WORK_S)) {
    const seconds = median(habits.tasks[id]) / 1000;
    assert.ok(Math.abs(seconds / aim - 1) < 0.35, `${id} : ${seconds} s au lieu de ${aim}`);
  }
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

test('un bot collé à un angle finit par le contourner', () => {
  // Rounded, this position looks just clear of the jars; it is not.
  for (let seed = 1; seed <= 40; seed++) {
    const world = lonely({ at: { x: 1156.004, y: 373.9 }, seed });
    world.bodies = [[3, 'carotte', 1158, 470]];
    world.run(6, () => world.asked('report').length);
    assert.equal(world.asked('report').length, 1, `graine ${seed} : toujours en ${world.position.x}, ${world.position.y}`);
  }
});

test('un bot prend un nom crédible, que personne n’a déjà', () => {
  assert.equal(new Set(NAMES).size, NAMES.length);
  for (const name of NAMES) assert.equal(cleanName(name), name, `${name} serait coupé`);

  // Everything is taken but one, in capitals for good measure.
  const [last, ...others] = NAMES;
  const sent = [];
  const bot = createBot({ number: 1, now: () => 0, random: seeded(1), send: (message) => sent.push(message) });
  bot.receive({ t: 'roster', players: others.map((name, id) => ({ id, name: name.toUpperCase(), character: `c${id}` })) });
  bot.tick();
  assert.deepEqual(sent.map(({ t, name }) => [t, name]), [['join', last]]);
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

// --- At meetings

/** What a bot has in mind after a minute of play, when 5 of the 6 others are still there. */
function wary({ moulds = 1, seen = {}, body = null, attackers = [] } = {}) {
  let time = 0;
  const self = {
    id: 1,
    me: roomCentre('oeufs'),
    everyone: [1, 2, 3, 4, 5, 6],
    dead: new Set(),
    around: [],
    bodies: [],
    status: { moulds },
    memory: { attackers },
  };
  const doubts = createDoubts({ self, now: () => time });
  doubts.resume(true);
  time = 58_000;
  self.around = Object.entries(seen).map(([id, room]) => ({ id: Number(id), ...roomCentre(room) }));
  self.bodies = body ? [{ id: 6, ...roomCentre(body) }] : [];
  doubts.look();
  time = 60_000;
  doubts.gather([6], 6);
  self.dead.add(6);
  return {
    ...doubts,
    /** Chances of each, once these sentences have been said. */
    after(...lines) {
      doubts.listen(lines.map((line) => ({ yes: [], no: [], ...line })));
      return Object.fromEntries(doubts.weigh());
    },
  };
}

test('sans rien savoir, un bot soupçonne tout le monde autant', () => {
  const chances = wary().after();
  assert.deepEqual(Object.keys(chances), ['2', '3', '4', '5']); // neither itself nor the dead
  for (const share of Object.values(chances)) assert.ok(Math.abs(share - 0.25) < 0.01);
  const pairs = wary({ moulds: 2 }).after();
  for (const share of Object.values(pairs)) assert.ok(Math.abs(share - 0.5) < 0.01);
});

test('un bot croit ses yeux, puis pèse les témoignages', () => {
  assert.ok(wary({ attackers: [3] }).after()[3] > 0.99);

  // Either the witness or the accused: nobody else.
  const told = wary().after({ from: 2, kind: 'attack', player: 3 });
  assert.ok(Math.abs(told[3] - told[2]) < 0.01 && told[3] > 0.45);
  // A second witness, and there is hardly any doubt left.
  const twice = wary().after({ from: 2, kind: 'attack', player: 3, yes: [4] });
  assert.ok(twice[3] > 0.9, `soupçon : ${twice[3]}`);
});

test('un bot soupçonne qui était près du corps, et doute de qui se contredit', () => {
  const near = wary({ body: 'moteur' }).after(
    { from: 2, kind: 'here', room: 'moteur' },
    { from: 3, kind: 'here', room: 'condiments' },
    { from: 4, kind: 'here', room: 'condiments' },
    { from: 5, kind: 'saw', player: 2, room: 'moteur' },
  );
  assert.ok(near[2] > near[3] && near[2] > near[4]);

  // Seen by the eggs two seconds before the bell.
  const doubts = wary({ seen: { 2: 'oeufs' } });
  const lie = { from: 2, kind: 'here', room: 'congelateur' };
  const liar = doubts.after(lie);
  assert.ok(liar[2] > 2 * liar[3]);
  assert.equal(doubts.check(lie), false);
  assert.equal(doubts.check({ from: 2, kind: 'here', room: 'oeufs' }), true);
  assert.equal(doubts.check({ from: 3, kind: 'here', room: 'congelateur' }), null);
});

test('un vote contre un moisi démasqué innocente un peu', () => {
  const doubts = wary({ moulds: 2 });
  doubts.judge({ votes: [[2, 3], [3, BLANK], [4, BLANK], [5, BLANK]], ejected: 3, wasMould: true });
  const chances = doubts.after();
  assert.equal(doubts.mouldsLeft(), 1);
  assert.ok(chances[2] < chances[4] && chances[2] < chances[5]);
});

/** Takes a bot to a meeting about the body of 6. Returns how to tell it what has been said so far. */
function gather(world, speak = {}) {
  world.run(1);
  const meeting = { caller: { name: 'Bot 2', character: 'c2' }, body: { name: 'Bot 6', character: 'c6' }, dead: [6], repairs: [], voted: [], mine: null, verdict: null };
  return (lines, changes = {}) => {
    const said = lines.map((line) => ({ yes: [], no: [], ...line }));
    world.tell({ phase: 'meeting', meeting: { ...meeting, lines: said, speak: { left: 5, wait: 0, asked: false, body: false, ...speak, ...changes } } });
  };
}

/** The same, then lets it speak and vote. */
function summon(world, lines = [], speak = {}) {
  gather(world, speak)(lines);
  world.run(75, () => world.asked('vote').length);
  return { vote: world.asked('vote')[0]?.id, said: world.asked('say').map((m) => m.id), answers: world.asked('answer').map((m) => m.id) };
}

test('en réunion, un bot écoute les témoins et le dit avant de voter', () => {
  const witnessed = [{ from: 2, kind: 'attack', player: 3, yes: [4] }];
  const { vote, said } = summon(lonely({ at: roomCentre('oeufs') }), witnessed);
  assert.equal(vote, 3);
  assert.ok(said.some(({ kind, player }) => kind === 'suspect' && player === 3));

  assert.equal(summon(lonely({ at: roomCentre('oeufs') })).vote, BLANK); // nothing to go by
});

test('en réunion, les bots se laissent la parole, sans répéter ce qui est dit', () => {
  const meetings = [];
  const world = createWorld({
    count: 9,
    seed: 3,
    onEvent(kind, { what, target, room }) {
      if (kind === 'report' || kind === 'bell') meetings.push([]);
      else if (kind === 'say') meetings.at(-1).push({ at: world.now(), words: [what, target, room].join() });
    },
  });
  while (meetings.length < 15) world.step();
  meetings.pop(); // it has only just begun
  const gaps = meetings.flatMap((said) => said.slice(1).map(({ at }, i) => at - said[i].at)).sort((a, b) => a - b);
  assert.ok(gaps[gaps.length >> 1] > 3000, `une phrase toutes les ${gaps[gaps.length >> 1]} ms`);
  // Two of them may begin at the very same moment, as people do.
  assert.ok(gaps.filter((ms) => ms < 2400).length < gaps.length * 0.08, `trop tôt : ${gaps.slice(0, 12)}`);
  const seen = meetings.map((said) => said.map(({ words }) => words).filter((words) => /^(saw|suspect)/.test(words)));
  const repeated = seen.reduce((sum, words) => sum + words.length - new Set(words).size, 0);
  assert.ok(repeated <= 2, `${repeated} phrases répétées`);
});

test('un bot laisse lire la phrase d’un autre, et vote même si on n’arrête pas de parler', () => {
  for (let seed = 1; seed <= 5; seed++) {
    const world = lonely({ at: roomCentre('oeufs'), seed });
    const tell = gather(world);
    const lines = [];
    const opened = world.time;
    while (!world.asked('vote').length && world.time - opened < 75_000) {
      lines.push({ from: 2 + (lines.length % 4), kind: 'nothing' });
      tell(lines);
      world.run(2, () => world.asked('vote').length);
    }
    assert.equal(world.asked('say').length, 0, `graine ${seed} : il coupe la parole`);
    assert.equal(world.asked('vote').length, 1, `graine ${seed} : il ne vote pas`);
  }
});

test('un bot à qui on demande où il était répond avant tout le reste', () => {
  for (let seed = 1; seed <= 5; seed++) {
    const world = lonely({ at: roomCentre('oeufs'), seed });
    const tell = gather(world);
    tell([]);
    tell([{ from: 2, kind: 'ask', player: 1 }], { asked: true });
    const asked = world.time;
    world.run(10, () => world.asked('say').length);
    const [{ id, time }] = world.asked('say');
    assert.deepEqual(id, { kind: 'here', room: 'oeufs' });
    assert.ok(time - asked >= 2500 && time - asked < 3200, `graine ${seed} : après ${time - asked} ms`);
  }
});

test('un bot qui allait dire la même chose dit seulement « C’est vrai »', () => {
  const { x, y } = roomCentre('oeufs');
  let agreed = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const world = lonely({ at: { x, y }, seed });
    world.others = [[3, x + 30, y, 1, 0, LOOK.normal, 0]];
    const { said, answers } = summon(world, [{ from: 2, kind: 'saw', player: 3, room: 'oeufs', yes: [4] }]);
    assert.ok(!said.some(({ kind, player }) => kind === 'saw' && player === 3), `graine ${seed} : il répète`);
    agreed += answers.filter(({ line, yes }) => line === 0 && yes).length;
  }
  assert.ok(agreed >= 6, `${agreed} fois d’accord sur 10`); // the others had chosen to say they saw nothing
});

test('un bot dément qui ment sur l’endroit où il l’a vu', () => {
  let denied = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const world = lonely({ at: roomCentre('oeufs'), seed });
    const { x, y } = roomCentre('oeufs');
    world.others = [[2, x + 30, y, 1, 0, LOOK.normal, 0]];
    const { answers } = summon(world, [{ from: 2, kind: 'here', room: 'congelateur' }]);
    denied += answers.filter(({ line, yes }) => line === 0 && !yes).length;
  }
  assert.ok(denied >= 7, `${denied} démentis sur 10`);
});

test('un moisi n’accuse ni ne contredit son complice', () => {
  for (let seed = 1; seed <= 10; seed++) {
    const world = lonely({ at: roomCentre('oeufs'), seed, mould: true, moulds: 2, mates: [3], cooldown: 60_000, sabotageWait: 600_000 });
    const { x, y } = roomCentre('oeufs');
    world.others = [[3, x + 30, y, 1, 0, LOOK.normal, 0]];
    const { vote, said, answers } = summon(world, [
      { from: 2, kind: 'attack', player: 3 },
      { from: 3, kind: 'here', room: 'congelateur' },
    ]);
    assert.notEqual(vote, 3);
    assert.ok(!said.some(({ player }) => player === 3));
    assert.deepEqual(answers, []);
  }
});

// --- As a mould

const ALONE = { mould: true, mates: [], sabotageWait: 600_000 };

test('un moisi n’attaque pas devant témoin, sauf si c’est le coup gagnant', () => {
  const { x, y } = roomCentre('oeufs');
  const both = [2, 3].map((id) => [id, x + 30 * id, y, 1, 0, LOOK.normal, 0]);
  for (let seed = 1; seed <= 10; seed++) {
    const world = lonely({ at: { x, y }, seed, ...ALONE, cooldown: 0 });
    world.others = both;
    world.run(8);
    assert.equal(world.asked('kill').length, 0, `graine ${seed} : attaque devant témoin`);

    world.tell({ phase: 'meeting', meeting: { dead: [4, 5, 6], body: null, lines: [], speak: null, mine: BLANK } });
    world.tell({ phase: 'play', meeting: null });
    world.position = { x, y };
    world.run(8, () => world.asked('kill').length);
    assert.equal(world.asked('kill').length, 1, `graine ${seed} : n’ose pas finir`);
  }
});

test('règle « sans témoin » : un moisi se retient même pour le coup gagnant', () => {
  const { x, y } = roomCentre('oeufs');
  const world = lonely({ at: { x, y }, ...ALONE, unseen: true, cooldown: 0 });
  world.others = [2, 3].map((id) => [id, x + 30 * id, y, 1, 0, LOOK.normal, 0]);
  world.tell({ phase: 'meeting', meeting: { dead: [4, 5, 6], body: null, lines: [], speak: null, mine: BLANK } });
  world.tell({ phase: 'play', meeting: null });
  world.run(10);
  assert.equal(world.asked('kill').length, 0);
});

test('un bot répond au coucou, une fois, et ne commence jamais', () => {
  const { x, y } = roomCentre('oeufs');
  let replies = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const world = lonely({ at: { x, y }, seed });
    world.others = [[2, x + 30, y, 1, 0, LOOK.normal, 0], [3, x - 30, y, 1, 0, LOOK.normal, 0]];
    world.run(2);
    assert.equal(world.asked('wave').length, 0, 'personne ne l’a salué');
    world.waves = [[3, 2], [2, 0]];
    world.run(1);
    assert.equal(world.asked('wave').length, 0, 'ce n’était pas pour lui');
    world.waves = [[2, 1]];
    world.run(3);
    assert.ok(world.asked('wave').length <= 1);
    assert.ok(world.asked('wave').every(({ id }) => id === 2));
    replies += world.asked('wave').length;
  }
  assert.ok(replies > 10, `${replies} réponses sur 20`);
});

/** A mould attacks by the eggs, walks for a while, then goes to a meeting where someone says they saw it there. */
function strikeThenMeet(seed, seconds) {
  const { x, y } = roomCentre('oeufs');
  const world = lonely({ at: { x, y }, seed, ...ALONE, cooldown: 0 });
  world.others = [[6, x + 30, y, 1, 0, LOOK.normal, 0]];
  world.run(10, () => world.asked('kill').length);
  world.others = [];
  world.tell({ cooldown: 20_000 });
  world.run(seconds);
  const { said, answers } = summon(world, [{ from: 2, kind: 'saw', player: 1, room: 'oeufs' }]);
  return { room: nearestRoom(world.position), claim: said.find(({ kind }) => kind === 'here')?.room, answers };
}

test('un moisi ne ment que s’il est encore là où il a attaqué, et ne dément pas qui l’y a vu', () => {
  const count = { lies: 0, truths: 0 };
  for (let seed = 1; seed <= 20; seed++) {
    for (const seconds of [0, 9]) {
      const { room, claim, answers } = strikeThenMeet(seed, seconds);
      assert.deepEqual(answers, [], `graine ${seed} : il répond`);
      if (!claim) continue; // « Je n’ai rien vu »
      if (room === 'oeufs') assert.notEqual(claim, 'oeufs');
      else assert.equal(claim, room);
      count[room === 'oeufs' ? 'lies' : 'truths'] += 1;
    }
  }
  assert.ok(count.lies >= 5 && count.truths >= 5, JSON.stringify(count));
});
