import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import http from 'node:http';
import { registerHooks } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import WebSocket from 'ws';
import { Game } from '../game.js';
import { Recorder, cleanThought } from '../observer/recorder.js';
import { startDashboard } from '../observer/server.js';
import { listRounds, openFolder, readLines, roundsFolder, trialsFolder } from '../observer/store.js';
import { parse, summarize } from '../observer/summary.js';
import { commitOf, rulesOf } from '../observer/version.js';
import { startServer } from '../server.js';
import { CHARACTERS } from '../shared/characters.js';
import { roomCentre } from '../shared/map.js';
import { DOOR_PUSH_MS, DOOR_WARMS_MS, FIRST_COOLDOWN_MS, FIRST_SABOTAGE_MS, MIN_WORK_MS, RESULT_MS } from '../shared/rules.js';
import { PLACES } from '../shared/sabotage.js';
import { stopOf } from '../shared/tasks.js';
import { createWorld } from '../tools/bench/world.js';

// The page asks for /shared/…, as served to the browser.
registerHooks({
  resolve: (name, context, next) => next(name.startsWith('/shared/') ? new URL(`..${name}`, import.meta.url).href : name, context),
});
const { Recording } = await import('../observer/page/recording.js');
const { describe } = await import('../observer/page/words.js');

/** A round of five under observation, with a clock we move by hand. */
function setup(folder = null) {
  const clock = { time: 1000 };
  const now = () => clock.time;
  const recorder = new Recorder({ folder, now });
  const lines = [];
  recorder.onLine = (line) => lines.push(line);
  const game = new Game({ now, onEvent: (kind, data) => recorder.event(kind, data) });
  recorder.watch(game);
  const players = CHARACTERS.slice(0, 5).map(({ id }) => game.join({ name: id, character: id }, () => {}));
  for (const p of players) p.ready = true;
  game.start();
  const [mould] = players.filter((p) => p.mould);
  const healthy = players.filter((p) => !p.mould);
  for (const p of players) p.position = { ...roomCentre('bouteilles') };
  return {
    recorder,
    game,
    lines,
    mould,
    healthy,
    wait(ms) {
      for (const end = clock.time + ms; clock.time < end; ) {
        clock.time += 50;
        game.tick();
        recorder.frame();
      }
    },
    /** The mould attacks, alone with its prey unless there is a witness. */
    attack(prey, ...witnesses) {
      [mould, prey, ...witnesses].forEach((p, i) => (p.position = { x: 640 + 20 * i, y: 640 }));
      game.kill(mould, prey.id);
    },
  };
}

test('une partie relue raconte ce qui s’est passé, moment par moment', () => {
  const s = setup();
  s.wait(FIRST_COOLDOWN_MS);
  const [prey, witness] = s.healthy;
  s.recorder.think(s.mould, { kind: 'hunt', target: prey.id, why: 'seul en vue' });
  s.recorder.think(s.healthy[1], { kind: 'bell', target: s.mould.id, why: 'pour dire qui il a vu attaquer' });
  s.wait(500);
  s.attack(prey, witness);
  s.wait(500);

  const recording = Recording.from(s.recorder.history());
  assert.equal(recording.kind, 'round');
  const kill = recording.entries.find((e) => e.kind === 'kill');
  assert.deepEqual([kill.who, kill.target, kill.witnesses], [s.mould.id, prey.id, [witness.id]]);

  const before = recording.stateAt(kill.at - 200);
  const after = recording.stateAt(kill.at + 200);
  const [hunterBefore, hunterAfter] = [before, after].map((state) => state.players.find((p) => p.id === s.mould.id));
  assert.deepEqual([before.healthy, before.moulds, before.bodies.length], [4, 1, 0]);
  assert.deepEqual([after.healthy, after.moulds, after.bodies.length], [3, 1, 1]);
  assert.equal(hunterBefore.plan.kind, 'hunt');
  assert.equal(hunterAfter.plan, null, 'la chasse s’arrête avec la proie');
  assert.ok(hunterBefore.mould && hunterBefore.bot);
  for (const entry of recording.entries) assert.ok(describe(entry, recording).title, entry.kind);
});

test('une mission abandonnée ou finie n’est plus en cours', () => {
  const s = setup();
  const [worker] = s.healthy;
  const [task, other] = [...worker.tasks.keys()].filter((id) => id !== 'glacons');
  const stateOf = () => {
    const recording = Recording.from(s.recorder.history());
    return recording.stateAt(recording.end).players.find((p) => p.id === worker.id);
  };
  worker.ghost = true; // works through walls: no need to walk there
  const begin = (id) => {
    const { x, y } = stopOf(id, false);
    worker.position = { x, y };
    s.game.work(worker, id);
  };
  begin(task);
  s.wait(MIN_WORK_MS);
  assert.equal(stateOf().work, task);
  s.game.finish(worker, task);
  s.wait(200);
  assert.equal(stateOf().work, null);
  assert.ok(stateOf().tasks.find((t) => t.id === task).done);

  begin(other);
  s.wait(1000);
  assert.equal(stateOf().work, other);
  for (let i = 1; i <= 5; i++) {
    s.game.input(worker, { s: i, x: 100, y: 0 });
    s.wait(100);
  }
  assert.equal(stateOf().work, null, 'partir, c’est abandonner');
});

test('un sabotage relu : ses bornes, la mission défaite, et ceux qui ont réparé', () => {
  const s = setup();
  const [worker, helper] = s.healthy;
  const task = [...worker.tasks.keys()].find((id) => id !== 'glacons');
  worker.ghost = true; // works through walls: no need to walk there
  const { x, y } = stopOf(task, false);
  worker.position = { x, y };
  s.game.work(worker, task);
  s.wait(MIN_WORK_MS);
  s.game.finish(worker, task);
  worker.ghost = false;
  s.wait(FIRST_SABOTAGE_MS);
  s.game.sabotage(s.mould, 'door');
  s.wait(DOOR_WARMS_MS + 200);
  for (const [player, place] of [[worker, 'haute'], [helper, 'basse']]) {
    player.position = { x: PLACES[place].x - 30, y: PLACES[place].y };
    s.game.fix(player, place);
  }
  s.wait(DOOR_PUSH_MS + 200);

  const recording = Recording.from(s.recorder.history());
  const warm = recording.entries.find((e) => e.kind === 'warm');
  const doneAt = (at) => recording.stateAt(at).players.find((p) => p.id === worker.id).tasks.find((t) => t.id === task).done;
  assert.deepEqual([doneAt(warm.at - 200), doneAt(warm.at + 200), doneAt(warm.at - 200)], [true, false, true]);
  assert.equal(recording.stateAt(warm.at).sabotage, 'door');
  assert.equal(recording.stateAt(recording.end).sabotage, null);
  const [sabotage] = recording.sabotages;
  const repaired = recording.entries.find((e) => e.kind === 'repaired');
  assert.deepEqual([sabotage.kind, sabotage.to], ['door', repaired.at]);
  assert.deepEqual(repaired.by.sort(), [worker.id, helper.id].sort());
  for (const entry of recording.entries) assert.ok(describe(entry, recording).title, entry.kind);
});

test('les phrases de la réunion sont racontées, avec leurs réponses', () => {
  const s = setup();
  const [prey, finder, other] = s.healthy;
  s.wait(FIRST_COOLDOWN_MS);
  s.attack(prey, finder);
  s.game.report(finder, prey.id);
  s.game.say(finder, { kind: 'attack', player: s.mould.id });
  s.game.say(other, { kind: 'here', room: 'moteur' });
  s.game.answer(s.mould, { line: 0, yes: false });
  const recording = Recording.from(s.recorder.history());
  const told = recording.entries.filter((e) => ['say', 'answer'].includes(e.kind)).map((e) => describe(e, recording));
  assert.deepEqual(told.map((t) => t.title), [
    `${finder.name} : « J’ai vu ${s.mould.name} attaquer ! »`,
    `${other.name} : « Quand ça a sonné, j’étais au moteur. »`,
    `${s.mould.name} répond « C’est faux » à ${finder.name}`,
  ]);
  assert.equal(told[2].detail, `J’ai vu ${s.mould.name} attaquer !`);
});

test('une demande que les règles refusent est signalée, une seule fois', () => {
  const s = setup();
  const [prey] = s.healthy;
  const ignored = () => s.lines.map((l) => JSON.parse(l)).filter((l) => l.kind === 'ignored');
  const ask = () => s.recorder.attempt(s.mould, 'kill', prey.id, () => s.game.kill(s.mould, prey.id));
  for (let i = 0; i < 10; i++) ask();
  assert.equal(ignored().length, 1);
  assert.equal(ignored()[0].cooldown, FIRST_COOLDOWN_MS);
  s.wait(FIRST_COOLDOWN_MS);
  ask();
  assert.equal(ignored().length, 1, 'l’attaque a réussi');
  assert.ok(prey.ghost);
});

test('ce que dit un bot est nettoyé avant d’être gardé', () => {
  assert.equal(cleanThought({}), null);
  assert.equal(cleanThought({ kind: { a: 1 } }), null);
  const thought = cleanThought({ kind: 'task', target: {}, why: 'x'.repeat(999), options: [1, null, 'joint', {}], path: [[1.4, 2.6], ['a', 1], 3, [1, 2, 3]] });
  assert.deepEqual(thought, { kind: 'task', why: 'x'.repeat(160), options: [1, 'joint'], path: [[1, 3]] });
});

test('chaque partie est gardée sur le disque et retrouvée au démarrage suivant', async () => {
  const folder = await mkdtemp(path.join(tmpdir(), 'frigo-logs-'));
  try {
    const s = setup(folder);
    await s.recorder.open();
    s.wait(FIRST_COOLDOWN_MS);
    s.attack(s.healthy[0]);
    s.recorder.think(s.healthy[1], { kind: 'report', target: s.healthy[0].id }); // meant to, never did
    for (const player of s.healthy.slice(1)) s.game.disconnect(player, false); // the mould wins
    s.wait(RESULT_MS + 100);
    assert.equal(s.game.phase, 'lobby');
    const [round] = s.recorder.rounds;
    assert.deepEqual([round.winner, round.kills, round.meetings, round.players], ['mould', 1, 0, 5]);

    await s.recorder.close();
    assert.deepEqual(await readdir(folder), [`${round.id}.jsonl.gz`], 'compressée, sans rien laisser derrière');
    assert.ok((await readLines(folder, round.id)).includes('"kind":"lobby"'), 'entière');
    await writeFile(path.join(folder, 'coupee.jsonl'), '{"t":"begin","id":"coupee","kind":"round","started":1}\n{"t":"fra');
    const later = new Recorder({ folder });
    await later.open();
    assert.deepEqual(later.rounds.map((r) => [r.id, r.winner]), [[round.id, 'mould'], ['coupee', null]]);
    assert.deepEqual(summarize(await later.read(round.id)), round);
    for (const bad of ['../package', 'inconnue', '']) assert.equal(await later.read(bad), null);
  } finally {
    await rm(folder, { recursive: true });
  }
});

test('une partie gardée dit d’où elle vient, et rien de qui a joué', async () => {
  const folder = await mkdtemp(path.join(tmpdir(), 'frigo-parties-'));
  const origin = { machine: 'salon', commit: 'abcdef1', rules: '12345678' };
  const recorder = new Recorder({ folder, origin });
  const heard = [];
  recorder.onLine = (line) => heard.push(line);
  const { game, port, close } = await startServer({ port: 0, host: '127.0.0.1', recorder });
  const phones = [];
  const until = async (test) => {
    while (!test()) await new Promise((resolve) => setTimeout(resolve, 5));
  };
  const come = async (name, character, phone) => {
    const socket = new WebSocket(`ws://127.0.0.1:${port}`);
    phones.push(socket);
    await new Promise((resolve) => socket.once('open', resolve));
    const say = (message) => socket.send(JSON.stringify(message));
    say({ t: 'join', name, character, phone });
    await until(() => [...game.players.values()].some((p) => p.name === name));
    return say;
  };
  try {
    const first = await come('Zénobie', 'carotte', '0123456789ab');
    const others = [await come('Barnabé', 'lait', '<b>Barnabé</b>'), await come('Philomène', 'maki'), await come('Anatole', 'oeuf', 'ffffffffffff')];
    game.setUnseen(game.chief, true);
    for (const say of others) say({ t: 'ready', id: true });
    await until(() => [...game.players.values()].filter((p) => p.ready).length === 3);
    first({ t: 'start' });
    await until(() => game.phase === 'play');
    first({ t: 'zoom', scale: 2 });
    await come('Zénobie', 'carotte'); // turned away: a round is under way
    phones[1].terminate();
    await until(() => heard.some((line) => line.includes('Connexion fermée')) && heard.some((line) => line.includes('agrandi')));
  } finally {
    for (const phone of phones) phone.terminate();
    await close();
  }
  try {
    const [id] = await listRounds(folder);
    const text = await readLines(folder, id);
    const lines = text.trim().split('\n').map(parse);
    const { started, ...begin } = lines[0];
    assert.match(id, /^\d{4}-\d\d-\d\d_\d\d-\d\d-\d\d_[0-9a-f]{4}$/);
    assert.deepEqual(begin, { t: 'begin', format: 2, id, kind: 'round', ...origin, mode: 'classic', unseen: true });
    const { players } = lines.findLast((line) => line.t === 'players');
    assert.deepEqual(players.map((p) => [p.name, p.phone]), [['La carotte', '0123456789ab'], ['Le lait', null], ['Le maki', null], ['L’œuf', 'ffffffffffff']]);
    for (const secret of ['Zénobie', 'Barnabé', 'Philomène', 'Anatole', '127.0.0.1']) {
      assert.ok(heard.some((line) => line.includes(secret)), `${secret} : le tableau de bord le sait`);
      assert.equal(text.includes(secret), false, `${secret} n’est pas écrit`);
    }
    const said = lines.filter((line) => line.source === 'server').map((line) => describe(line, Recording.from(text)).title);
    assert.ok(said.includes('La carotte : écran agrandi × 2.'), said.join(' | '));
  } finally {
    await rm(folder, { recursive: true });
  }
});

test('un seul dossier par ordinateur, avec un nom de machine qui ne change plus', async () => {
  assert.equal(roundsFolder({ XDG_DATA_HOME: '/donnees' }), path.join('/donnees', 'frigo-la-nuit', 'parties'));
  assert.equal(roundsFolder({ FRIGO_PARTIES: '/ailleurs', XDG_DATA_HOME: '/donnees' }), '/ailleurs');
  assert.equal(roundsFolder({ FRIGO_PARTIES: '' }), null, 'vide : on ne garde rien');
  const folder = await mkdtemp(path.join(tmpdir(), 'frigo-parties-'));
  try {
    const inside = path.join(folder, 'une', 'fois');
    const [name, again] = [await openFolder(inside), await openFolder(inside)];
    assert.match(name, /^[0-9a-f]{4}$/);
    assert.equal(again, name);
    await writeFile(path.join(inside, 'machine.txt'), 'salon\n');
    assert.equal(await openFolder(inside), 'salon');
    assert.deepEqual(await listRounds(inside), []);
    const trials = trialsFolder(inside);
    await openFolder(trials);
    await writeFile(path.join(trials, 'une-partie.jsonl'), '');
    assert.deepEqual(await listRounds(trials), ['une-partie']);
    assert.deepEqual(await listRounds(inside), [], 'les essais ne se mêlent pas aux vraies parties');
    assert.equal(trialsFolder(null), null);
    assert.deepEqual(await listRounds(path.join(folder, 'absent')), []);
  } finally {
    await rm(folder, { recursive: true });
  }
});

test('l’empreinte des règles ne change qu’avec les règles ou les bots', async () => {
  const root = new URL('..', import.meta.url);
  const folder = await mkdtemp(path.join(tmpdir(), 'frigo-regles-'));
  try {
    for (const name of ['game.js', 'modes', 'shared', 'bots']) await cp(new URL(name, root), path.join(folder, name), { recursive: true });
    const here = await rulesOf(folder);
    assert.equal(here, await rulesOf(new URL('.', root).pathname));
    await writeFile(path.join(folder, 'shared', 'notes.md'), 'rien');
    assert.equal(await rulesOf(folder), here);
    await writeFile(path.join(folder, 'bots', 'plans.js'), `${await readFile(path.join(folder, 'bots', 'plans.js'), 'utf8')}\n`);
    assert.notEqual(await rulesOf(folder), here);
    assert.equal(await commitOf(folder), null, 'pas de git ici');
  } finally {
    await rm(folder, { recursive: true });
  }
});

test('le salon ne garde que ses dernières minutes', () => {
  const recorder = new Recorder({ now: () => 0 });
  recorder.watch(new Game());
  for (let i = 0; i < 10_000; i++) recorder.frame();
  assert.ok(recorder.history().split('\n').length < 1500);
});

test('le tableau de bord suit le jeu en direct, et refuse les autres sites', async () => {
  const recorder = new Recorder();
  const game = await startServer({ port: 0, host: '127.0.0.1', recorder });
  const files = new Map([['/dashboard/index.html', { type: 'text/html', body: 'page' }]]);
  const dashboard = await startDashboard({ port: 0, recorder, files, version: 'v' });
  const address = `127.0.0.1:${dashboard.port}`;
  const status = (headers) =>
    new Promise((resolve) => http.get(`http://${address}/`, { headers }, (r) => resolve(r.resume().statusCode)));
  try {
    assert.equal(await status({}), 200);
    assert.equal(await status({ host: 'ailleurs.example' }), 403);
    assert.equal(await status({ origin: 'http://ailleurs.example' }), 403);
    const stranger = new WebSocket(`ws://${address}`, { origin: 'http://ailleurs.example' });
    await new Promise((resolve) => stranger.once('error', resolve));

    const page = new WebSocket(`ws://${address}`);
    const heard = (match) =>
      new Promise((resolve) => page.on('message', (data) => {
        for (const line of String(data).split('\n')) if (match(JSON.parse(line))) resolve(JSON.parse(line));
      }));
    const joined = heard((m) => m.kind === 'join');
    const thought = heard((m) => m.source === 'bot');
    await heard((m) => m.t === 'begin');
    const player = new WebSocket(`ws://127.0.0.1:${game.port}`);
    await new Promise((resolve) => player.once('open', resolve));
    player.send(JSON.stringify({ t: 'join', name: 'Ana', character: 'maki' }));
    player.send(JSON.stringify({ t: 'think', kind: 'wander', target: 'bac', why: 'pour voir' }));
    const { who } = await joined;
    assert.deepEqual({ ...(await thought), at: 0 }, { t: 'entry', at: 0, source: 'bot', kind: 'wander', who, target: 'bac', why: 'pour voir' });
    player.terminate();
    page.terminate();
  } finally {
    await Promise.all([game.close(), dashboard.close()]);
  }
});

test('une partie du mode Contamination se relit : qui était moisi, et depuis quand', () => {
  const recorder = new Recorder({ folder: null, now: () => world.now() });
  let world = { now: () => 0 };
  let recording = null;
  world = createWorld({
    count: 7,
    seed: 1,
    mode: 'contamination',
    onEvent(kind, data) {
      if (kind === 'lobby') recording ??= Recording.from(recorder.history());
      recorder.event(kind, data);
    },
    onTick: () => recorder.frame(),
  });
  recorder.watch(world.game);
  for (let i = 0; i < 60 * 60 * 30 && !recording; i++) world.step();

  const happened = (kind) => recording.events.filter((e) => e.kind === kind);
  assert.equal(recording.mode, 'contamination');
  assert.equal([...recording.players.values()].filter((p) => p.mould).length, 1, 'la souche seulement');
  const [turn] = happened('turn');
  const at = (time) => recording.stateAt(time).players.find((p) => p.id === turn.who);
  assert.ok(turn);
  assert.deepEqual([at(turn.at - 1000).mould, at(turn.at - 1000).sick], [false, true]);
  assert.deepEqual([at(turn.at + 1000).mould, at(turn.at + 1000).sick, at(turn.at + 1000).isSource], [true, false, false]);
  for (const entry of recording.entries) {
    const { title, detail = '' } = describe(entry, recording);
    assert.ok(title && !/undefined|null/.test(title + detail), `${entry.kind} : ${title}`);
    assert.ok(!title.startsWith(`${entry.kind} (`), `« ${entry.kind} » n’est pas raconté`);
  }
  const summary = recorder.rounds.at(-1);
  assert.equal(summary.mode, 'contamination');
  assert.equal(summary.infections, happened('infect').length);
  assert.equal(summary.meetings, happened('ring').length);
  assert.equal(summary.moulds.length, 1);
});
