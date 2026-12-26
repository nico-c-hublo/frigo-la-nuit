import assert from 'node:assert/strict';
import test from 'node:test';
import { Recorder } from '../observer/recorder.js';
import { roomCentre } from '../shared/map.js';
import { playRounds } from '../tools/bench/play.js';
import { createWorld } from '../tools/bench/world.js';
import { newHabits } from '../tools/measure/habits.js';
import { readRound } from '../tools/stats.js';

const newGroups = () => ({ people: newHabits(), bots: newHabits() });

/** The recording of a round of bots in quick time; the first `people` of them do not say what they are. */
function record({ count, seed, people, unseen }) {
  let text = null;
  const recorder = new Recorder({ now: () => world.now() });
  const world = createWorld({
    count,
    seed,
    unseen,
    onEvent(kind, data) {
      recorder.event(kind, data);
      if (kind === 'end') text = recorder.history();
    },
    onIgnored: (player, action, id) => recorder.attempt(player, action, id, () => {}),
    onThought: (player, message) => player.id > people && recorder.think(player, message),
    onTick: () => recorder.frame(),
  });
  recorder.watch(world.game);
  while (!text) world.step();
  return text;
}

test('une partie enregistrée se compte comme au banc d’essai', () => {
  const [bench] = playRounds({ count: 7, rounds: 1, seed: 3 });
  const groups = newGroups();
  const { tally, players, unseen } = readRound(record({ count: 7, seed: 3, people: 2 }), groups);
  for (const line of ['winner', 'byTasks', 'kills', 'seen', 'meetings', 'ejected', 'votes', 'sabotages', 'works', 'refused']) {
    assert.deepEqual(tally[line], bench[line], line);
  }
  assert.ok(Math.abs(tally.duration - bench.duration) < 1);
  assert.equal(players.filter((p) => !p.bot).length, 2);
  assert.equal(unseen, false);
  assert.ok(Object.values(groups.people.tasks).flat().length > 0 && Object.values(groups.bots.tasks).flat().length > 0);
});

test('la règle « sans témoin » se retrouve dans la partie enregistrée, et y est respectée', () => {
  const { tally, unseen } = readRound(record({ count: 8, seed: 5, people: 0, unseen: true }), newGroups());
  assert.equal(unseen, true);
  assert.ok(tally.kills > 0);
  assert.equal(tally.seen, 0);
});

test('les habitudes de chacun sont relevées, humains et bots à part', () => {
  const [eggs, freezer] = [roomCentre('oeufs'), roomCentre('congelateur')];
  const player = (id, more) => ({ id, name: `n${id}`, character: `c${id}`, bot: false, mould: false, tasks: [], ...more });
  const places = { 1: eggs, 2: eggs, 3: freezer, 4: freezer };
  const lines = [
    { t: 'begin', id: 'x', kind: 'round', started: 0 },
    { t: 'players', players: [player(1), player(2, { mould: true }), player(3), player(4, { bot: true })] },
  ];
  const frame = (at, { phase = 'play', bodies = [], ghost } = {}) =>
    lines.push({
      t: 'frame', at, phase, sabotage: null, bodies,
      players: Object.entries(places).map(([id, { x, y }]) => [Number(id), x, y, 1, 0, Number(id) === ghost ? 2 : 0, 0, 0, at < 5000 ? 1 : 0, 0, 0]),
    });
  const event = (at, kind, data) => lines.push({ t: 'entry', at, source: 'game', kind, ...data });

  frame(1000);
  event(1000, 'work', { who: 1, task: 'bocaux' });
  event(5000, 'done', { who: 1, task: 'bocaux' });
  frame(5000);
  event(8000, 'kill', { who: 2, target: 3, ...freezer, witnesses: [4] });
  frame(8100, { bodies: [[3, 'c3', freezer.x, freezer.y]], ghost: 3 });
  event(9600, 'report', { who: 4, body: 3 });
  frame(9700, { phase: 'meeting', ghost: 3 });
  event(12_600, 'say', { who: 1, what: 'here', room: 'oeufs' });
  event(13_600, 'say', { who: 2, what: 'here', room: 'bac' });
  event(14_600, 'answer', { who: 1, target: 2, yes: false, line: { kind: 'here', room: 'bac' } });
  event(29_600, 'vote', { who: 1, target: 2 });
  event(39_600, 'vote', { who: 4, target: 0 });
  event(84_600, 'verdict', { ejected: null, wasMould: null, votes: [[1, 2], [4, 0]] });

  const groups = newGroups();
  const { tally } = readRound(`${lines.map((line) => JSON.stringify(line)).join('\n')}\n{"t":"fra`, groups);
  const { people, bots } = groups;
  assert.equal(tally.winner, null);
  assert.deepEqual(people.tasks.bocaux, [4000]);
  assert.deepEqual(people.strikes, [3000]);
  assert.deepEqual(people.seen, { yes: 1, no: 0 });
  assert.deepEqual(people.ownReports, { yes: 0, no: 1 });
  assert.deepEqual(bots.alarms, [1500]);
  assert.deepEqual(people.firstWords, [3000, 4000]);
  assert.deepEqual([people.sentences, bots.sentences], [[1, 1], [0]]); // the dead do not count
  assert.deepEqual([people.truths, people.mouldTruths], [{ yes: 1, no: 0 }, { yes: 0, no: 1 }]);
  assert.deepEqual(people.answers, { yes: 0, no: 1 });
  assert.deepEqual([people.votes, bots.votes], [[20_000], [30_000]]);
  assert.deepEqual(people.silent, { yes: 1, no: 1 });
  assert.deepEqual([people.ballots, bots.ballots], [{ mould: 1, healthy: 0, blank: 0 }, { mould: 0, healthy: 0, blank: 1 }]);
});
