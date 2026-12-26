import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import http from 'node:http';
import { networkInterfaces } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { Film } from './film.js';
import { Game } from './game.js';
import { Recorder } from './observer/recorder.js';
import { startDashboard } from './observer/server.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const SNAPSHOT_RATE = 20;
const MAX_SOCKETS = 40;
const HEARTBEAT_MS = 5000;
const ABRUPT_CLOSE = 1006; // the connection dropped without a goodbye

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
  ['unseen', (game, player, on) => game.setUnseen(player, on)],
  ['start', (game) => game.start()],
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

// Networks inside this computer, for virtual machines and the like, or to a distant office. Last, but not
// left out: a Mac that shares its connection talks to phones through a bridge.
const VIRTUAL = /^(bridge|br-|docker|veth|virbr|vmnet|vboxnet|vethernet|utun|tun|tap|wg|zt|tailscale)/i;

/** Where the others can find us, the most likely address first. */
export const lanUrls = (port, networks = networkInterfaces()) =>
  Object.entries(networks)
    .sort(([a], [b]) => VIRTUAL.test(a) - VIRTUAL.test(b))
    .flatMap(([, addresses]) => addresses)
    .filter((i) => i.family === 'IPv4' && !i.internal)
    .map((i) => `http://${i.address}:${port}`);

/** `recorder` is told everything, for the dashboard; without it, nothing is kept. */
export async function startServer({ port = 3000, host = '0.0.0.0', recorder = null } = {}) {
  const { files, version } = await loadFiles();
  const server = http.createServer(serveFrom(files));
  const sockets = new WebSocketServer({ server, maxPayload: 2048 });
  sockets.on('error', () => {}); // repeats the HTTP server's errors, already handled at listen()
  const seats = new Map(); // socket -> player
  const screens = new Set(); // sockets of the TVs: they are told what everyone may know, and nothing else

  const send = (socket, message) => {
    if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message));
  };
  /** The list of players, for every page. `tv`: a screen is there for all to see. */
  const tellRoster = () => {
    const message = rosterMessage();
    for (const socket of sockets.clients) send(socket, message);
  };
  const rosterMessage = () => ({ t: 'roster', phase: game.phase, players: game.roster(), tv: screens.size > 0 });
  const overviewMessage = () => ({ t: 'overview', ...game.overview() });
  const filmMessage = () => ({ t: 'film', ...film.last });
  const game = new Game({
    onRoster() {
      tellRoster();
      for (const socket of screens) send(socket, overviewMessage());
    },
    onEvent(kind, data) {
      recorder?.event(kind, data);
      film.event(kind, data);
      if (kind === 'end') for (const socket of screens) send(socket, filmMessage());
    },
  });
  const film = new Film({ game, tickMs: 1000 / SNAPSHOT_RATE });
  recorder?.watch(game);

  function join(socket, message) {
    if (seats.has(socket)) return;
    const player = game.join(message, (m) => send(socket, m));
    if (!player) {
      recorder?.log(`Entrée refusée (personnage demandé : ${String(message.character).slice(0, 20)}, phase : ${game.phase}).`, 'warn');
      return;
    }
    // The same player on a new connection: the old one no longer speaks for them.
    for (const [other, seated] of seats) if (seated === player) seats.delete(other);
    seats.set(socket, player);
  }

  /** A page that shows the round to the whole room, without playing. */
  function watch(socket) {
    if (seats.has(socket) || screens.has(socket)) return;
    screens.add(socket);
    if (film.last) send(socket, filmMessage());
    send(socket, overviewMessage());
    tellRoster();
  }

  sockets.on('connection', (socket, request) => {
    if (sockets.clients.size > MAX_SOCKETS) {
      recorder?.log(`Connexion refusée : déjà ${MAX_SOCKETS} connexions.`, 'warn');
      return socket.close(1013, 'Serveur plein');
    }
    recorder?.log(`Connexion depuis ${request.socket.remoteAddress} (${sockets.clients.size} en tout).`);
    socket.alive = true;
    socket.on('pong', () => {
      socket.alive = true;
      if (seats.has(socket)) recorder?.latency(seats.get(socket), performance.now() - socket.pingedAt);
    });
    socket.on('error', () => socket.terminate());
    socket.on('close', (code) => {
      const player = seats.get(socket);
      seats.delete(socket);
      if (screens.delete(socket)) tellRoster();
      recorder?.log(`Connexion fermée${player ? ` : ${player.name}` : ''} (code ${code}).`, code === ABRUPT_CLOSE ? 'warn' : 'info');
      if (player) game.disconnect(player, code === ABRUPT_CLOSE);
    });
    socket.on('message', (data) => {
      let message;
      try {
        message = JSON.parse(data);
      } catch {
        recorder?.log('Message illisible, ignoré.', 'warn');
        return;
      }
      const player = seats.get(socket);
      if (message?.t === 'join') join(socket, message);
      else if (message?.t === 'watch') watch(socket);
      else if (!player) return;
      else if (message?.t === 'input') game.input(player, message);
      else if (message?.t === 'think') recorder?.think(player, message);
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
      for (const socket of sockets.clients) socket.terminate();
      sockets.close();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const wanted = Number(process.env.PORT) || 3000;
  const watched = process.argv.includes('--dashboard');
  try {
    const recorder = watched ? new Recorder({ folder: path.join(HERE, 'logs') }) : null;
    await recorder?.open();
    const { port } = await startServer({ port: wanted, recorder });
    console.log(`Frigo la nuit\n  Sur cet ordinateur : http://localhost:${port}`);
    for (const url of lanUrls(port)) console.log(`  Sur le même Wi-Fi  : ${url}`);
    console.log(`  QR code à scanner  : http://localhost:${port}/qr`);
    console.log(`  Écran pour la télé : http://localhost:${port}/tv`);
    if (watched) {
      const dashboard = await startDashboard({ port: wanted + 1, recorder, ...(await loadFiles(HERE, DASHBOARD_FOLDERS)) });
      console.log(`  Tableau de bord    : http://localhost:${dashboard.port} (sur cet ordinateur seulement)`);
    }
  } catch (error) {
    if (error.code !== 'EADDRINUSE') throw error;
    console.error(`Le port ${error.port} est déjà pris. Essaie : PORT=${wanted + 10} npm ${watched ? 'run dashboard' : 'start'}`);
    process.exit(1);
  }
}
