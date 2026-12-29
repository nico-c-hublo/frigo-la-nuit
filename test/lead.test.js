import assert from 'node:assert/strict';
import test from 'node:test';
import WebSocket from 'ws';
import { createPad } from '../public/tv/pad.js';
import { lanUrls, startServer } from '../server.js';
import { CHARACTERS } from '../shared/characters.js';

const until = async (isTrue, what) => {
  for (const end = performance.now() + 3000; performance.now() < end; await new Promise((r) => setTimeout(r, 10))) {
    if (isTrue()) return;
  }
  assert.fail(what);
};

/**
 * A server for one test. `connect` opens a page, whose `last` keeps the latest message of each kind: it may be a little
 * late on the server, so what it should say is waited for, never read at once.
 */
async function evening(t, options) {
  const server = await startServer({ port: 0, host: '127.0.0.1', ...options });
  t.after(() => server.close());
  const { game, port } = server;
  async function connect({ host = `localhost:${port}`, origin = `http://${host}` } = {}) {
    const socket = new WebSocket(`ws://127.0.0.1:${port}`, { origin, headers: { host } });
    const last = {};
    socket.on('message', (data) => {
      const message = JSON.parse(data);
      last[message.t] = message;
    });
    await new Promise((resolve, reject) => socket.once('open', resolve).once('error', reject));
    return { last, send: (kind, id, more) => socket.send(JSON.stringify({ t: kind, id, ...more })) };
  }
  async function openTv(from) {
    const tv = await connect(from);
    tv.send('watch');
    await until(() => tv.last.overview && (from || tv.last.lead), 'la télé est branchée'); // without `from`, it leads
    return tv;
  }
  return { game, port, connect, openTv, count: () => game.players.size };
}

test('la télé de l’ordinateur invite des bots, choisit la règle et lance la partie', async (t) => {
  let quits = 0;
  const { game, openTv, count } = await evening(t, { onQuit: () => (quits += 1) });
  const tv = await openTv();
  assert.deepEqual(tv.last.lead, { t: 'lead', bots: 0, most: 9, canQuit: true });
  tv.send('start');
  tv.send('bots', 5);
  await until(() => count() === 5 && tv.last.lead.bots === 5, 'cinq bots arrivent');
  assert.equal(game.phase, 'lobby', 'personne n’était là : la partie n’a pas commencé');
  assert.equal(new Set([...game.players.values()].map((p) => p.name)).size, 5, 'chacun son nom');
  tv.send('bots', 4);
  await until(() => count() === 4, 'un bot s’en va');
  tv.send('mode', 'contamination');
  await until(() => tv.last.overview.mode === 'contamination', 'la télé choisit le mode');
  tv.send('mode', 'classic');
  tv.send('unseen', true);
  tv.send('start');
  await until(() => game.phase === 'play', 'la partie commence');
  assert.equal(game.unseen, true);
  tv.send('bots', 0);
  tv.send('quit');
  await until(() => quits === 1, 'la télé arrête tout');
  assert.equal(count(), 4, 'les bots ne quittent pas une partie en cours');
});

test('les bots laissent leur place à ceux qui arrivent', async (t) => {
  const { game, connect, openTv, count } = await evening(t);
  const tv = await openTv();
  for (const bad of [-3, 2.5, '4', null]) tv.send('bots', bad);
  tv.send('quit'); // nobody to hear it
  assert.equal(tv.last.lead.canQuit, false);
  tv.send('bots', 50);
  await until(() => count() === 9, 'neuf bots au plus');
  for (const people of [1, 2, 3]) {
    const free = CHARACTERS.find(({ id }) => ![...game.players.values()].some((p) => p.character === id));
    const phone = await connect();
    phone.send('join', null, { character: free.id });
    await until(() => phone.last.welcome, 'il reste toujours un personnage à prendre');
    // A bot on its way out still has its seat: until it has left, the TV is told of one place too few.
    const isTold = ({ bots, most }) => bots === 9 - people && most === 9 - people;
    await until(() => count() === 9 && isTold(tv.last.lead), 'un bot est parti, un seul, et la télé le sait');
  }
});

test('le premier joueur invite des bots depuis son téléphone, et prend le personnage de l’un d’eux', async (t) => {
  const { game, connect, count } = await evening(t);
  const [first, second] = [await connect(), await connect()];
  first.send('bots', 3); // not a player yet
  first.send('join', null, { character: 'carotte' });
  await until(() => first.last.lead, 'le premier est prévenu');
  assert.deepEqual(first.last.lead, { t: 'lead', bots: 0, most: 8 }, 'il ne peut pas tout arrêter');
  second.send('join', null, { character: 'lait' });
  await until(() => second.last.welcome && first.last.lead.most === 7, 'le second arrive');
  second.send('bots', 5);
  second.send('mode', 'contamination');
  first.send('bots', 4);
  await until(() => count() === 6 && first.last.lead.bots === 4, 'quatre bots arrivent');
  assert.equal(second.last.lead, undefined);
  assert.equal(game.mode.id, 'classic');
  assert.equal(second.last.roster.chief, first.last.welcome.id);
  assert.deepEqual(second.last.roster.taken, ['carotte', 'lait'], 'ceux des bots restent à prendre');

  const bot = [...game.players.values()].find((p) => p.isBot);
  const wanted = bot.character;
  second.send('character', wanted);
  await until(() => second.last.roster.taken.includes(wanted), 'le second change de personnage');
  assert.notEqual(bot.character, wanted);
  assert.equal(new Set(second.last.roster.players.map((p) => p.character)).size, 6);

  const late = () => first.last.roster.players.filter((p) => !p.ready).map((p) => p.id);
  const people = [first, second].map((phone) => phone.last.welcome.id);
  await until(() => late().join() === people.join(), 'les bots se disent prêts tout seuls');
  first.send('start');
  second.send('ready', true);
  await until(() => late().length === 1, 'le second aussi');
  assert.equal(game.phase, 'lobby', 'la première demande est venue trop tôt');
  first.send('start');
  await until(() => second.last.roster.phase === 'play', 'la partie commence');
  assert.equal(second.last.roster.taken, undefined, 'en jeu, rien ne dit qui est un bot');
  assert.equal(second.last.roster.players.some((p) => 'isBot' in p), false);
});

test('un téléphone ou un autre site ne commande rien', async (t) => {
  let quits = 0;
  const { game, port, connect, openTv, count } = await evening(t, { onQuit: () => (quits += 1) });
  const others = [
    { origin: 'http://exemple.fr' },
    { origin: `http://exemple.fr:${port}`, host: `exemple.fr:${port}` },
    { origin: `http://192.168.1.2:${port}`, host: `192.168.1.2:${port}` },
    { origin: `http://localhost.exemple.fr:${port}`, host: `localhost.exemple.fr:${port}` },
    { origin: `http://127.0.0.1:${port}` }, // one of our names, but not the one asked for
    { host: ':' },
  ];
  for (const other of others) {
    const tv = await openTv(other);
    for (const [t, id] of [['bots', 3], ['unseen', true], ['quit']]) tv.send(t, id);
    const player = await connect(other); // answered after what came before
    await until(() => player.last.roster, 'le serveur a tout lu');
    assert.equal(tv.last.lead, undefined);
  }
  const page = await connect(); // from this computer, but not a TV
  page.send('bots', 3);
  await new Promise((r) => setTimeout(r, 150));
  assert.deepEqual([count(), game.unseen, quits], [0, false, 0]);
});

test('les réseaux entre conteneurs ne sont pas proposés aux téléphones', () => {
  const at = (address) => [{ family: 'IPv4', address, internal: false }];
  const networks = { 'flannel.1': at('10.42.0.0'), cni0: at('10.42.0.1'), docker0: at('172.17.0.1'), bridge100: at('192.168.139.3'), eno2: at('192.168.1.2') };
  assert.deepEqual(lanUrls(3000, networks), ['http://192.168.1.2:3000']);
});

/** Plays `moments`, [time, buttons held, x and y of the stick], and returns what the pad said. */
function play(...moments) {
  const said = [];
  const look = createPad((word) => said.push(word));
  for (const [now, held = [], x = 0, y = 0] of moments) {
    const buttons = Array.from({ length: 17 }, (_, i) => ({ pressed: held.includes(i) }));
    look([null, { buttons, axes: [x, y, 0, 0] }], now);
  }
  return said;
}
const [A, B, SELECT, START, UP, RIGHT] = [0, 1, 8, 9, 12, 15];

test('la manette dit chaque appui une fois, et répète une direction tenue', () => {
  assert.deepEqual(play([0], [16, [A]], [32, [A]], [48], [64, [B]], [80, [A, B]]), ['ok', 'back', 'ok']);
  assert.deepEqual(play([0, [RIGHT]], [390, [RIGHT]], [400, [RIGHT]], [520, [RIGHT]], [530, [RIGHT]], [540]), ['right', 'right', 'right']);
  assert.deepEqual(play([0, [], 0.3, 0.2], [16, [], 0.9], [32, [], 0.1], [48, [], 0, -1], [64, [UP]]), ['right', 'up']);
  const look = createPad(() => assert.fail('aucune manette, rien à dire'));
  look([null, null], 0);
});

test('Start lance quand on le relâche, Select + Start quitte dans n’importe quel ordre', () => {
  assert.deepEqual(play([0, [START]], [16, [START]], [32]), ['start']);
  assert.deepEqual(play([0, [SELECT]], [16, [SELECT, START]], [32, [SELECT, START]], [48, [START]], [64]), ['quit']);
  assert.deepEqual(play([0, [START]], [16, [SELECT, START]], [32, [SELECT]], [48]), ['quit']);
  assert.deepEqual(play([0, [SELECT]], [16]), []);
});
