import assert from 'node:assert/strict';
import test from 'node:test';
import { Recorder } from '../observer/recorder.js';
import { roomCentre } from '../shared/map.js';
import { playRounds } from '../tools/bench/play.js';
import { createWorld } from '../tools/bench/world.js';
import { describeHabits, newHabits } from '../tools/measure/habits.js';
import { findVersion, readRound, sortRounds } from '../tools/stats.js';

const newGroups = () => ({ people: newHabits(), bots: newHabits() });

/** The recording of a round of bots in quick time; the first `people` of them pass for humans once it has begun. */
function record({ count, seed, people, mode, unseen, origin }) {
  let text = null;
  let world = null; // the mode is announced while it is being made
  const recorder = new Recorder({ now: () => world?.now() ?? 0, origin });
  world = createWorld({
    count,
    seed,
    mode,
    unseen,
    onEvent(kind, data) {
      if (kind === 'start') for (const player of world.game.players.values()) player.isBot = player.id > people;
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

test('le bilan ne mélange pas des parties jouées avec d’autres règles', () => {
  const play = (seed, origin) => record({ count: 5, seed, people: 1, origin });
  const before = play(1, { commit: 'aaaaaaa', rules: '11111111' });
  const after = [play(2, { commit: 'bbbbbbb', rules: '22222222' }), play(3, { commit: 'ccccccc', rules: '22222222' })]; // only the drawings changed
  const old = play(4, {}).replace(/"started":\d+/, '"started":5');
  const versions = sortRounds([old, before, ...after]);
  assert.deepEqual(versions.map(({ name, rounds }) => [name, rounds]), [['inconnue', 1], ['aaaaaaa', 1], ['ccccccc', 2]]);
  assert.deepEqual([...versions[2].sizes].map(([size, played]) => [size, played.length]), [['5 joueurs', 2]]);
  assert.deepEqual(['aaa', 'bbbbbbb', '2222', 'zzz'].map((asked) => findVersion(versions, asked)?.name), ['aaaaaaa', 'ccccccc', 'ccccccc', undefined]);
  assert.deepEqual(sortRounds([old, before, ...after], { isMixed: true }).map(({ name, rounds }) => [name, rounds]), [['toutes', 4]]);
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

test('un corps ignoré se compte, comme l’alerte que le moisi donne d’un second appui sur sa propre victime', () => {
  const [eggs, freezer] = [roomCentre('oeufs'), roomCentre('congelateur')];
  const player = (id, more) => ({ id, name: `n${id}`, character: `c${id}`, bot: false, mould: false, tasks: [], ...more });
  const lines = [
    { t: 'begin', id: 'x', kind: 'round', started: 0 },
    { t: 'players', players: [player(1), player(2, { mould: true }), player(3), player(4), player(5)] },
  ];
  const event = (at, kind, data) => lines.push({ t: 'entry', at, source: 'game', kind, ...data });
  /** `near` are those who stand next to the body of `dead`; the others are in another room. */
  const frames = (from, to, dead, near) => {
    for (let at = from; at <= to; at += 100) {
      const place = (id) => (near.includes(id) ? freezer : eggs);
      lines.push({
        t: 'frame', at, phase: 'play', sabotage: null, bodies: [[dead, `c${dead}`, freezer.x, freezer.y]],
        players: [1, 2, 3, 4, 5].map((id) => [id, place(id).x, place(id).y, 1, 0, id === dead ? 2 : 0, 0, 0, 0, 0, 0]),
      });
    }
  };
  event(1000, 'kill', { who: 2, target: 3, ...freezer, witnesses: [] });
  frames(1100, 5500, 3, [1, 2, 4]); // the mould does not count
  event(5600, 'report', { who: 4, body: 3 }); // slow, but they did it
  event(80_000, 'verdict', { ejected: null, wasMould: null, votes: [] });
  event(100_000, 'kill', { who: 2, target: 1, ...freezer, witnesses: [] });
  frames(100_100, 100_300, 1, [2, 5]); // only passing by
  event(100_350, 'report', { who: 2, body: 1 });
  event(180_000, 'verdict', { ejected: null, wasMould: null, votes: [] });
  event(200_000, 'kill', { who: 2, target: 4, ...freezer, witnesses: [] });
  frames(200_100, 202_500, 4, [2, 5]);
  frames(202_600, 202_700, 4, [2]); // comes back: two short stays do not make a long one
  frames(202_800, 205_000, 4, [2, 5]);
  event(205_100, 'end', { winner: 'mould', reason: '' });

  const groups = newGroups();
  readRound(lines.map((line) => JSON.stringify(line)).join('\n'), groups);
  const { people } = groups;
  assert.deepEqual(people.ignored, { yes: 1, no: 3 });
  assert.equal(people.slips, 1);
  assert.deepEqual(people.ownReports, { yes: 1, no: 1 });
  assert.equal(describeHabits(people)['moisi : attaque, puis alerte en moins d’1 s'], '33 % (3)');
});

test('en mode Contamination, la sonnerie de la nuit ouvre une réunion, et ceux qui ont tourné ne votent plus en sains', () => {
  const groups = newGroups();
  const text = record({ count: 7, seed: 1, people: 0, mode: 'contamination' });
  const { tally } = readRound(text, groups);
  assert.equal(tally.mode, 'contamination');
  assert.ok(tally.meetings > 0 && tally.turned > 0);
  const { silent, votes, ballots, ignored } = groups.bots;
  assert.equal(silent.yes + silent.no, 7 * tally.meetings);
  assert.ok(votes.length > 0);
  assert.deepEqual(ballots, tally.votes);
  assert.deepEqual(ignored, { yes: 0, no: 0 }, 'personne ne tombe dans ce mode');
});
