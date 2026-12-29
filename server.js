import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import http from 'node:http';
import { networkInterfaces } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { createCrew } from './crew.js';
import { Film } from './film.js';
import { cleanName, Game } from './game.js';
import { Recorder } from './observer/recorder.js';
import { startDashboard } from './observer/server.js';
import { openFolder, roundsFolder, trialsFolder } from './observer/store.js';
import { commitOf, rulesOf } from './observer/version.js';
import { CHARACTERS } from './shared/characters.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const SNAPSHOT_RATE = 20;
const MAX_SOCKETS = 40;
const HEARTBEAT_MS = 5000;
const BREATH_MS = [2000, 7000]; // after a finished task: late enough not to be put down to somebody
const ABRUPT_CLOSE = 1006; // the connection dropped without a goodbye
const FULL_WITH_BOTS = CHARACTERS.length - 1; // the invited bots always leave a character for whoever comes next

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
};
const GAME_FOLDERS = [['public', '/'], ['shared', '/shared/']]; // folder, address
const DASHBOARD_FOLDERS = [...GAME_FOLDERS, ['observer/page', '/dashboard/']];

// What a player can ask for, besides moving. Each receives the player and the `id` of the message.
export const ACTIONS = new Map([
  ['character', (game, player, id) => game.setCharacter(player, id)],
  ['mode', (game, player, id) => game.setMode(player, id)],
  ['unseen', (game, player, on) => game.setUnseen(player, on)],
  ['ready', (game, player, on) => game.setReady(player, on)],
  ['start', (game, player) => game.start(player)],
  ['kill', (game, player, id) => game.kill(player, id)],
  ['wave', (game, player, id) => game.wave(player, id)],
  ['work', (game, player, id) => game.work(player, id)],
  ['done', (game, player, id) => game.finish(player, id)],
  ['report', (game, player, id) => game.report(player, id)],
  ['bell', (game, player) => game.ringBell(player)],
  ['vote', (game, player, id) => game.vote(player, id)],
  ['say', (game, player, id) => game.say(player, id)],
  ['answer', (game, player, id) => game.answer(player, id)],
  ['sabotage', (game, player, id) => game.sabotage(player, id)],
  ['fix', (game, player, id) => game.fix(player, id)],
  ['fixed', (game, player) => game.finishFix(player)],
]);

/**
 * Reads public/ and shared/ once, at the start. The pages then always match the rules this server
 * runs, even if the files change on disk meanwhile; and nothing else can be asked for.
 */
export async function loadFiles(root = HERE, folders = GAME_FOLDERS) {
  const files = new Map(); // URL path -> {type, body}
  for (const [folder, prefix] of folders) {
    const names = await readdir(path.join(root, folder), { recursive: true });
    const served = names.filter((name) => TYPES[path.extname(name)]).sort();
    const bodies = await Promise.all(served.map((name) => readFile(path.join(root, folder, name))));
    served.forEach((name, i) => {
      files.set(prefix + name.split(path.sep).join('/'), { type: TYPES[path.extname(name)], body: bodies[i] });
    });
  }
  const hash = createHash('sha256');
  for (const [url, { body }] of files) hash.update(url).update(body);
  files.set('/', files.get('/index.html'));
  files.set('/qr', files.get('/invite.html')); // short enough to be typed
  files.set('/tv', files.get('/tv.html'));
  return { files, version: hash.digest('hex').slice(0, 12) };
}

function serveFrom(files) {
  return (request, response) => {
    let file;
    try {
      file = files.get(decodeURIComponent(request.url.split('?')[0]));
    } catch {
      // Malformed address: not found.
    }
    response.writeHead(file ? 200 : 404, {
      'Content-Type': file?.type ?? 'text/plain; charset=utf-8',
      'Cache-Control': 'no-cache',
    });
    response.end(file?.body ?? 'Introuvable');
  };
}

// Networks inside this computer, for virtual machines and the like, or to a distant office. Last, but not left out.
const VIRTUAL = /^(virbr|vmnet|vboxnet|vethernet|utun|tun|tap|wg|zt|tailscale)/i;
// Between the containers of this computer: no phone will ever come that way. On a Mac they are named `bridge100`
// and up, as is a shared connection, which we give up: nobody plays through one.
const CONTAINERS = /^(br-|bridge|docker|veth|cni|flannel)/i;

/** Where the others can find us, the most likely address first. */
export const lanUrls = (port, networks = networkInterfaces()) =>
  Object.entries(networks)
    .filter(([name]) => !CONTAINERS.test(name))
    .sort(([a], [b]) => VIRTUAL.test(a) - VIRTUAL.test(b))
    .flatMap(([, addresses]) => addresses)
    .filter((i) => i.family === 'IPv4' && !i.internal)
    .map((i) => `http://${i.address}:${port}`);

/**
 * Does this page come from the server itself, opened on this computer? Its TV leads the evening. A phone does not,
 * nor another site open in the same browser, under its own name or a borrowed one.
 */
function isAtHome({ socket, headers }) {
  const { hostname } = URL.parse(`http://${headers.host}`) ?? {};
  return (
    ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(socket.remoteAddress) &&
    ['localhost', '127.0.0.1'].includes(hostname) &&
    headers.origin === `http://${headers.host}`
  );
}

/**
 * `recorder` is told everything, for the dashboard; without it, nothing is kept. `onQuit`: the TV asks to stop
 * everything; without it, it cannot. `mouldNames`: see Game.
 */
export async function startServer({ port = 3000, host = '0.0.0.0', recorder = null, onQuit = null, mouldNames = [] } = {}) {
  const { files, version } = await loadFiles();
  const server = http.createServer(serveFrom(files));
  const sockets = new WebSocketServer({ server, maxPayload: 2048 });
  sockets.on('error', () => {}); // repeats the HTTP server's errors, already handled at listen()
  const seats = new Map(); // socket -> player
  const screens = new Set(); // sockets of the TVs: they are told what everyone may know, and nothing else
  const breaths = new Set(); // timers
  const leaders = new Set(); // those of them that are plugged into this computer: they prepare the round

  const send = (socket, message) => {
    if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message));
  };
  /** The list of players, for every page. `tv`: a screen is there for all to see. */
  const tellRoster = () => {
    const message = rosterMessage();
    for (const socket of sockets.clients) send(socket, message);
    tellLeaders();
  };
  const rosterMessage = () => ({
    t: 'roster',
    phase: game.phase,
    players: game.roster(),
    tv: screens.size > 0,
    chief: game.chief?.id ?? null,
    ...(game.phase === 'lobby' && { taken: game.taken }),
  });
  const overviewMessage = () => ({ t: 'overview', ...game.overview() });
  const filmMessage = () => ({ t: 'film', ...film.last });
  const game = new Game({
    mouldNames,
    onRoster() {
      makeRoom();
      tellRoster();
      for (const socket of screens) send(socket, overviewMessage());
    },
    onEvent(kind, data) {
      recorder?.event(kind, data);
      film.event(kind, data);
      if (kind === 'end') for (const socket of screens) send(socket, filmMessage());
      if (kind === 'done') breathe();
    },
  });
  /**
   * The TV shows a breath of cold for each finished task, that of a mould or of a ghost like the others: it is told
   * neither who nor which, and the time in between is drawn by lot.
   */
  function breathe() {
    const breath = setTimeout(() => {
      breaths.delete(breath);
      if (game.phase === 'play') for (const socket of screens) send(socket, { t: 'puff' });
    }, BREATH_MS[0] + Math.random() * (BREATH_MS[1] - BREATH_MS[0]));
    breaths.add(breath);
  }
  const film = new Film({ game, tickMs: 1000 / SNAPSHOT_RATE });
  recorder?.watch(game);

  // --- What the TV of this computer can ask for, and the first player for some of it

  const crew = createCrew({ url: () => `ws://127.0.0.1:${server.address().port}`, onChange: tellLeaders });
  const isWaiting = () => game.phase === 'lobby' || game.phase === 'over';
  /** How many bots fit beside the people who are there. */
  const roomForBots = () => Math.max(0, FULL_WITH_BOTS - Math.max(0, game.players.size - crew.size));
  function makeRoom() {
    if (isWaiting() && crew.wanted > roomForBots()) crew.invite(roomForBots());
  }
  function tellLeaders() {
    const { chief } = game;
    const message = { t: 'lead', bots: crew.wanted, most: roomForBots() };
    for (const socket of leaders) send(socket, { ...message, canQuit: Boolean(onQuit) });
    for (const [socket, player] of seats) if (player === chief) send(socket, message);
  }
  function inviteBots(count) {
    if (isWaiting() && Number.isInteger(count)) crew.invite(Math.max(0, Math.min(roomForBots(), count)));
  }
  const LEAD = new Map([
    ['bots', inviteBots],
    ['mode', (id) => game.setMode(null, id)],
    ['unseen', (on) => game.setUnseen(null, on)],
    ['start', () => game.start()],
    ['quit', () => onQuit?.()],
  ]);

  // --- Connections

  function join(socket, message) {
    if (seats.has(socket)) return;
    const player = game.join(message, (m) => send(socket, m));
    if (!player) {
      recorder?.log(`Entrée refusée (personnage demandé : ${String(message.character).slice(0, 20)}, phase : ${game.phase}).`, { level: 'warn' });
      return;
    }
    // The same player on a new connection: the old one no longer speaks for them.
    for (const [other, seated] of seats) if (seated === player) seats.delete(other);
    seats.set(socket, player);
    recorder?.meet(player, message.phone);
    if (player === game.chief) tellLeaders();
  }

  /** A page that shows the round to the whole room, without playing. */
  function watch(socket, request) {
    if (seats.has(socket) || screens.has(socket)) return;
    screens.add(socket);
    if (isAtHome(request)) leaders.add(socket);
    if (film.last) send(socket, filmMessage());
    send(socket, overviewMessage());
    tellRoster();
  }

  /** An enlarged page may hide the two buttons, and nobody would tell us. */
  function noteZoom(player, scale) {
    if (!Number.isFinite(scale) || scale < 0.1 || scale > 20) return;
    recorder?.log(scale > 1 ? `Écran agrandi × ${scale}.` : 'Écran remis à sa taille.', { level: scale > 1 ? 'warn' : 'info', who: player });
  }

  sockets.on('connection', (socket, request) => {
    if (sockets.clients.size > MAX_SOCKETS) {
      recorder?.log(`Connexion refusée : déjà ${MAX_SOCKETS} connexions.`, { level: 'warn' });
      return socket.close(1013, 'Serveur plein');
    }
    recorder?.log(`Connexion depuis ${request.socket.remoteAddress} (${sockets.clients.size} en tout).`, { isPrivate: true });
    socket.alive = true;
    socket.on('pong', () => {
      socket.alive = true;
      if (seats.has(socket)) recorder?.latency(seats.get(socket), performance.now() - socket.pingedAt);
    });
    socket.on('error', () => socket.terminate());
    socket.on('close', (code) => {
      const player = seats.get(socket);
      seats.delete(socket);
      leaders.delete(socket);
      if (screens.delete(socket)) tellRoster();
      recorder?.log(`Connexion fermée (code ${code}).`, { level: code === ABRUPT_CLOSE ? 'warn' : 'info', who: player });
      if (player) game.disconnect(player, code === ABRUPT_CLOSE);
    });
    socket.on('message', (data) => {
      let message;
      try {
        message = JSON.parse(data);
      } catch {
        recorder?.log('Message illisible, ignoré.', { level: 'warn' });
        return;
      }
      const player = seats.get(socket);
      if (message?.t === 'join') join(socket, message);
      else if (message?.t === 'watch') watch(socket, request);
      else if (leaders.has(socket)) LEAD.get(message?.t)?.(message.id);
      else if (!player) return;
      else if (message?.t === 'input') game.input(player, message);
      else if (message?.t === 'bots') player === game.chief && inviteBots(message.id);
      else if (message?.t === 'think') recorder?.think(player, message);
      else if (message?.t === 'zoom') noteZoom(player, message.scale);
      else if (ACTIONS.has(message?.t)) {
        const act = () => ACTIONS.get(message.t)(game, player, message.id);
        if (recorder) recorder.attempt(player, message.t, message.id, act);
        else act();
      }
    });
    send(socket, { t: 'hello', version, urls: lanUrls(server.address().port) });
    send(socket, rosterMessage());
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, resolve);
  });

  const snapshots = setInterval(() => {
    game.tick();
    recorder?.frame();
    film.frame();
    for (const [socket, player] of seats) send(socket, game.snapshot(player));
  }, 1000 / SNAPSHOT_RATE);

  // Notices phones that went to sleep without closing the connection.
  const heartbeat = setInterval(() => {
    for (const socket of sockets.clients) {
      if (!socket.alive) socket.terminate();
      else {
        socket.alive = false;
        socket.pingedAt = performance.now();
        socket.ping();
      }
    }
  }, HEARTBEAT_MS);

  return {
    game,
    port: server.address().port,
    async close() {
      clearInterval(snapshots);
      clearInterval(heartbeat);
      for (const breath of breaths) clearTimeout(breath);
      crew.invite(0);
      for (const socket of sockets.clients) socket.terminate();
      sockets.close();
      await new Promise((resolve) => server.close(resolve));
      await recorder?.close();
    },
  };
}

/** Every round is kept, to balance the game and the bots; null if there is neither a folder nor a dashboard to tell. */
async function createRecorder({ watched, isTrial }) {
  const folder = isTrial ? trialsFolder(roundsFolder()) : roundsFolder();
  try {
    const [machine, commit, rules] = await Promise.all([folder && openFolder(folder), commitOf(HERE), rulesOf(HERE)]);
    if (folder) return new Recorder({ folder, origin: { machine, commit, rules } });
  } catch (error) {
    console.error(`Les parties ne seront pas gardées : ${error.message}`); // no reason not to play
  }
  return watched ? new Recorder() : null;
}

/** FRIGO_MOISI=Nico,Léa: the nicknames of those who are to be moulds. Empty: the draw is a real one. */
const riggedNames = (env = process.env) => (env.FRIGO_MOISI ?? '').split(',').map(cleanName).filter(Boolean);

/** The game, with its dashboard if `watched`, and the addresses said aloud. `script`: the one of package.json that asks for it. */
export async function launch({ script, watched = false, onQuit = null }) {
  const wanted = Number(process.env.PORT) || 3000;
  try {
    const mouldNames = riggedNames();
    const recorder = await createRecorder({ watched, isTrial: mouldNames.length > 0 });
    const server = await startServer({ port: wanted, recorder, onQuit, mouldNames });
    const { port } = server;
    console.log(`Frigo la nuit\n  Sur cet ordinateur : http://localhost:${port}`);
    for (const url of lanUrls(port)) console.log(`  Sur le même Wi-Fi  : ${url}`);
    console.log(`  QR code à scanner  : http://localhost:${port}/qr`);
    console.log(`  Écran pour la télé : http://localhost:${port}/tv`);
    if (mouldNames.length) console.log(`  Tirage truqué      : moisi pour ${mouldNames.join(', ')}`);
    if (recorder?.folder) console.log(`  Parties gardées    : ${recorder.folder}`);
    if (watched) {
      const dashboard = await startDashboard({ port: wanted + 1, recorder, ...(await loadFiles(HERE, DASHBOARD_FOLDERS)) });
      console.log(`  Tableau de bord    : http://localhost:${dashboard.port} (sur cet ordinateur seulement)`);
      recorder.open().catch((error) => console.error(`Parties passées : ${error.message}`));
    }
    return server;
  } catch (error) {
    if (error.code !== 'EADDRINUSE') throw error;
    console.error(`Le port ${error.port} est déjà pris. Essaie : PORT=${wanted + 10} npm run ${script}`);
    process.exit(1);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const watched = process.argv.includes('--dashboard');
  await launch({ script: watched ? 'dashboard' : 'start', watched });
}
