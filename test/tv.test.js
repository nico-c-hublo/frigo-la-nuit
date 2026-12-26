import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import WebSocket from 'ws';
import { Film } from '../film.js';
import { createReel } from '../public/tv/reel.js';
import { SNAPSHOT_RATE, startServer } from '../server.js';
import { createWorld } from '../tools/bench/world.js';

const TICK_MS = 50;

/** Bots play one round, filmed. `onOverview` gets what the TV is told, each time it may have changed. */
function filmRound({ count = 7, seed = 3, onOverview = () => {} } = {}) {
  let film;
  const { game, step } = createWorld({
    count,
    seed,
    onEvent(kind, data) {
      film.event(kind, data);
      if (kind !== 'end') assert.equal(film.last, null, 'rien ne sort avant la fin');
    },
    onTick() {
      film.frame();
      onOverview(game.overview(), game);
    },
  });
  film = new Film({ game, tickMs: TICK_MS });
  for (let i = 0; i < 60 * 60 * 30 && !film.last; i++) step();
  assert.ok(film.last, 'la partie se termine');
  for (let i = 0; i < 60 / SNAPSHOT_RATE; i++) step(); // it may end between two messages to the TV
  return film.last;
}

test('la télé ne reçoit que ce que tout le monde peut savoir', () => {
  const allowed = new Set(['phase', 'left', 'mode', 'moulds', 'unseen', 'sabotage', 'temperature', 'meeting', 'result']);
  const inMeeting = new Set(['caller', 'body', 'dead', 'repairs', 'lines', 'voted', 'verdict']);
  const phases = new Set();
  filmRound({
    onOverview(overview, game) {
      phases.add(overview.phase);
      for (const key of Object.keys(overview)) assert.ok(allowed.has(key), key);
      for (const key of Object.keys(overview.meeting ?? {})) assert.ok(inMeeting.has(key), key);
      if (overview.phase !== 'over') assert.equal(overview.result, undefined);
      if (overview.phase === 'meeting') assert.equal(overview.meeting.verdict, null, 'les votes restent secrets');
      // Someone killed in the fridge is not announced before a meeting.
      if (overview.phase === 'play') assert.equal(overview.meeting, undefined);
      if (overview.phase === 'play' && overview.sabotage) assert.equal(overview.sabotage.who, undefined);
      assert.equal(typeof overview.moulds, 'number');
      assert.ok(game.players.size);
    },
  });
  assert.deepEqual([...phases].sort(), ['lobby', 'meeting', 'over', 'play', 'verdict']);
});

test('le film garde toute la partie, et raccourcit les longues', () => {
  const film = filmRound();
  assert.equal(film.players.length, 7);
  assert.ok(film.players.some((p) => p.mould) && film.players.some((p) => !p.mould));
  assert.equal(film.step, 200);
  assert.equal(film.events.at(-1).kind, 'end');
  assert.ok(film.events.some((e) => e.kind === 'kill'));
  for (const { n } of film.events) assert.ok(n >= 0 && n <= film.frames.length);
  assert.ok(JSON.stringify(film).length < 1_000_000);

  // A round that never ends, with someone who counts the pictures.
  let x = 0;
  const game = { phase: 'play', players: new Map(), inspect: () => ({ sabotage: null, players: [[1, x++, 0, 1, 0, 0, 0]] }) };
  const long = new Film({ game, tickMs: TICK_MS });
  long.event('start', {});
  for (let i = 0; i < 4 * 7000; i++) {
    if (i === 4 * 5000) long.event('bell', { who: 1 });
    long.frame();
  }
  long.event('end', {});
  const { frames, events, step } = long.last;
  assert.ok(frames.length < 6000);
  assert.equal(step, 400);
  assert.equal(events[0].n * step, 5000 * 200, 'les évènements restent au bon moment');
  assert.equal(frames[events[0].n][1][0][1], 5000);
});

test('le film se déroule en entier, sans rien oublier, avec une pause par réunion', () => {
  const film = filmRound({ seed: 11 });
  const reel = createReel(film);
  const told = [];
  let halts = 0;
  let wasHalted = false;
  let time = 0;
  for (; !reel.isOver && time < 180_000; time += 16) {
    const events = reel.advance(16);
    told.push(...events);
    if (reel.isHalted && !wasHalted) halts += 1;
    wasHalted = reel.isHalted;
    const { players } = reel.state();
    assert.equal(players.length, film.frames[0][1].length);
    for (const { x, y } of players) assert.ok(Number.isFinite(x) && Number.isFinite(y));
    if (wasHalted) assert.deepEqual(reel.bodies(), [], 'une réunion fait disparaître les corps');
  }
  assert.ok(reel.isOver);
  assert.deepEqual(told, film.events);
  assert.equal(halts, film.events.filter((e) => e.kind === 'report' || e.kind === 'bell').length);
  assert.ok(time > 5000 && time < 120_000, `${time} ms`);
});

test('un film vide ne bloque pas la télé', () => {
  const reel = createReel({ step: 200, frames: [], events: [{ n: 0, kind: 'end' }] });
  reel.advance(16);
  assert.ok(reel.isOver);
  assert.deepEqual(reel.state(), { sabotage: null, players: [] });
});

test('une télé se branche au serveur sans prendre de place, et les téléphones le savent', async () => {
  const server = await startServer({ port: 0, host: '127.0.0.1' });
  const open = async () => {
    const socket = new WebSocket(`ws://127.0.0.1:${server.port}`);
    const heard = [];
    socket.on('message', (data) => heard.push(JSON.parse(data)));
    await once(socket, 'open');
    return { socket, heard, send: (message) => socket.send(JSON.stringify(message)) };
  };
  const until = async (check) => {
    for (let i = 0; i < 200; i++) {
      const found = check();
      if (found) return found;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    throw new Error('rien reçu');
  };
  try {
    const phone = await open();
    phone.send({ t: 'join', character: 'carotte', name: 'Ana' });
    await until(() => phone.heard.find((m) => m.t === 'welcome'));
    assert.equal(phone.heard.findLast((m) => m.t === 'roster').tv, false);

    const tv = await open();
    tv.send({ t: 'watch' });
    const overview = await until(() => tv.heard.find((m) => m.t === 'overview'));
    assert.deepEqual(overview, { t: 'overview', phase: 'lobby', left: 0, mode: 'classic', moulds: 0, unseen: false, sabotage: null });
    const roster = await until(() => phone.heard.findLast((m) => m.t === 'roster' && m.tv));
    assert.equal(roster.players.length, 1, 'la télé n’est pas un joueur');

    // A player cannot turn into a screen: that socket is told the player's own secrets, and no more.
    phone.send({ t: 'watch' });
    phone.send({ t: 'unseen', id: true });
    await until(() => phone.heard.find((m) => m.t === 'status' && m.unseen));
    assert.equal(phone.heard.some((m) => m.t === 'overview'), false);

    tv.socket.close();
    await until(() => phone.heard.findLast((m) => m.t === 'roster').tv === false);
    phone.socket.close();
  } finally {
    await server.close();
  }
});

test('la télé souffle une bouffée de froid par mission finie, plus tard et sans dire laquelle', async (t) => {
  const server = await startServer({ port: 0, host: '127.0.0.1' });
  const socket = new WebSocket(`ws://127.0.0.1:${server.port}`);
  const heard = [];
  socket.on('message', (data) => heard.push(JSON.parse(data)));
  await once(socket, 'open');
  socket.send(JSON.stringify({ t: 'watch' }));
  const settle = () => new Promise((resolve) => setImmediate(() => setTimeoutNow(resolve, 60)));
  const setTimeoutNow = setTimeout; // the real one: the others are held below
  while (!heard.some((m) => m.t === 'overview')) await settle();
  const puffs = () => heard.filter((m) => m.t === 'puff');
  t.mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const { game } = server;
    game.phase = 'play';
    game.onEvent('done', { who: 1, task: 'bocaux' }); // the rules say it for a mould that pretends as for the others
    t.mock.timers.tick(1900);
    await settle();
    assert.deepEqual(puffs(), [], 'pas tout de suite : on saurait qui vient de finir');
    t.mock.timers.tick(5200);
    await settle();
    assert.deepEqual(puffs(), [{ t: 'puff' }], 'ni qui, ni quelle mission');

    game.onEvent('done', { who: 1, task: 'bocaux' });
    game.phase = 'lobby'; // the round has been left in the meantime
    t.mock.timers.tick(8000);
    await settle();
    assert.equal(puffs().length, 1, 'rien hors de la partie');
  } finally {
    t.mock.timers.reset();
    socket.terminate();
    await server.close();
  }
});
