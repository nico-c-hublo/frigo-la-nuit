import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import WebSocket from 'ws';
import { lanUrls, loadFiles, startServer } from '../server.js';
import { SPEED } from '../shared/movement.js';

let game;
before(async () => {
  game = await startServer({ port: 0, host: '127.0.0.1' });
});
after(() => game.close());

class Client {
  messages = [];
  waiting = [];
  constructor() {
    this.socket = new WebSocket(`ws://127.0.0.1:${game.port}`);
    this.socket.on('message', (data) => {
      const message = JSON.parse(data);
      this.messages.push(message);
      this.waiting = this.waiting.filter(({ match, resolve }) => !match(message) || resolve(message));
    });
  }
  next(match) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('rien reçu')), 2000);
      this.waiting.push({ match, resolve: (m) => (clearTimeout(timer), resolve(m), false) });
    });
  }
  /** Like next(), but also accepts a message that has already arrived. */
  async seen(match) {
    return this.messages.findLast(match) ?? this.next(match);
  }
  send(message) {
    this.socket.send(typeof message === 'string' ? message : JSON.stringify(message));
  }
  async join(character, name = character) {
    if (this.socket.readyState !== WebSocket.OPEN) await new Promise((r) => this.socket.once('open', r));
    const answer = this.next((m) => m.t === 'welcome' || m.t === 'refused');
    this.send({ t: 'join', character, name });
    return answer;
  }
  leave() {
    this.socket.close();
  }
}
const where = (state, id) => state.players.find((p) => p[0] === id);

test('deux joueurs se voient et se voient bouger', async () => {
  const a = new Client();
  const b = new Client();
  const welcome = await a.join('carotte', 'Ana');
  await b.join('maki', 'Bo');
  const roster = await b.seen((m) => m.t === 'roster' && m.players.length === 2);
  assert.ok(roster.players.some((p) => p.name === 'Ana' && p.character === 'carotte'));
  for (let s = 1; s <= 5; s++) a.send({ t: 'input', s, x: 100, y: 0 });
  const seen = await b.next((m) => m.t === 'state' && where(m, welcome.id)?.[1] > welcome.x + 15);
  assert.equal(where(seen, welcome.id)[4], 1);
  a.leave();
  await b.next((m) => m.t === 'roster' && m.players.length === 1);
  b.leave();
});

test('un personnage déjà pris ou inconnu est refusé', async () => {
  const a = new Client();
  const b = new Client();
  assert.equal((await a.join('tomate')).t, 'welcome');
  assert.equal((await b.join('tomate')).t, 'refused');
  assert.equal((await b.join('__proto__')).t, 'refused');
  assert.equal((await b.join('lait')).t, 'welcome');
  a.leave();
  b.leave();
});

test('envoyer mille déplacements d’un coup ne fait pas aller plus vite', async () => {
  const a = new Client();
  const { id, x } = await a.join('oeuf');
  for (let s = 1; s <= 1000; s++) a.send({ t: 'input', s, x: 100, y: 0 });
  const state = await a.next((m) => m.t === 'state' && m.ack === 1000);
  assert.ok(where(state, id)[1] - x < SPEED, `${where(state, id)[1] - x} unités`);
  a.leave();
});

test('les messages invalides sont ignorés et les pseudos nettoyés', async () => {
  const a = new Client();
  await new Promise((r) => a.socket.once('open', r));
  for (const bad of ['', '{', 'null', '[]', '{"t":"input","s":1}', '{"t":"join"}']) a.send(bad);
  await a.join('yaourt', '  \u0000\u202eUn pseudo beaucoup trop long  ');
  const roster = await a.seen((m) => m.t === 'roster' && m.players.some((p) => p.character === 'yaourt'));
  assert.equal(roster.players.find((p) => p.character === 'yaourt').name, 'Un pseudo beau');
  a.leave();
});

/** Status and body, the address being sent as it is: fetch would tidy it up. */
const get = (address) =>
  new Promise((resolve, reject) => {
    const request = http.get({ port: game.port, host: '127.0.0.1', path: address }, (response) => {
      let body = '';
      response.on('data', (chunk) => (body += chunk));
      response.on('end', () => resolve({ status: response.statusCode, body }));
    });
    request.on('error', reject);
  });

test('seuls les fichiers du jeu sont servis', async () => {
  const refused = ['/../package.json', '/..%2fserver.js', '/shared/../server.js', '/server.js', '/%00', '/%', '/shared/', '/x.json', '/__proto__'];
  for (const bad of refused) assert.equal((await get(bad)).status, 404, bad);
  assert.match((await get('/')).body, /Frigo la nuit/);
  assert.match((await get('/qr')).body, /Rejoins le frigo/);
  for (const good of ['/main.js?x=1', '/shared/map.js', '/sprites/decor/minuteur.svg', '/sounds/kenney/twoTone1.mp3']) {
    assert.equal((await get(good)).status, 200, good);
  }
});

test('le serveur garde les fichiers de son démarrage, et sa version change avec eux', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'frigo-'));
  try {
    for (const folder of ['public', 'shared']) await mkdir(path.join(root, folder));
    const page = path.join(root, 'public', 'index.html');
    await writeFile(page, 'avant');
    const before = await loadFiles(root);
    assert.equal((await loadFiles(root)).version, before.version);
    await writeFile(page, 'après');
    assert.equal(String(before.files.get('/').body), 'avant');
    assert.notEqual((await loadFiles(root)).version, before.version);
  } finally {
    await rm(root, { recursive: true });
  }
});

test('l’adresse à donner aux autres est d’abord celle du vrai réseau', () => {
  const at = (address, more) => [{ family: 'IPv6', address: 'fe80::1', internal: false }, { family: 'IPv4', address, internal: false, ...more }];
  const networks = { lo0: at('127.0.0.1', { internal: true }), bridge100: at('192.168.139.3'), utun4: at('10.8.0.2'), en0: at('192.168.1.20') };
  assert.deepEqual(lanUrls(3000, networks), ['http://192.168.1.20:3000', 'http://192.168.139.3:3000', 'http://10.8.0.2:3000']);
  assert.deepEqual(lanUrls(3000, { lo0: networks.lo0 }), []);
});

test('un port déjà pris donne une erreur claire au lieu d’un plantage', async () => {
  await assert.rejects(startServer({ port: game.port, host: '127.0.0.1' }), { code: 'EADDRINUSE' });
});

test('un écran agrandi est noté dans le journal, et rien d’autre ne passe par là', async () => {
  const notes = [];
  const recorder = { watch() {}, event() {}, attempt() {}, frame() {}, latency() {}, meet() {}, close() {}, log: (text, { who }) => who && notes.push([who.name, text]) };
  const watched = await startServer({ port: 0, host: '127.0.0.1', recorder });
  const socket = new WebSocket(`ws://127.0.0.1:${watched.port}`);
  const say = (message) => socket.send(JSON.stringify(message));
  try {
    await new Promise((resolve) => socket.once('open', resolve));
    say({ t: 'zoom', scale: 2 }); // not a player yet
    const joined = new Promise((resolve) => socket.on('message', (data) => JSON.parse(data).t === 'welcome' && resolve()));
    say({ t: 'join', character: 'maki', name: 'Bo' });
    await joined;
    for (const scale of ['<b>', null, 1e9, 1.8, 1]) say({ t: 'zoom', scale });
    await new Promise((resolve) => (socket.once('pong', resolve), socket.ping()));
    assert.deepEqual(notes, [['Bo', 'Écran agrandi × 1.8.'], ['Bo', 'Écran remis à sa taille.']]);
  } finally {
    socket.terminate();
    await watched.close();
  }
});
