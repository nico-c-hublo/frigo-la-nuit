import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import http from 'node:http';
import { networkInterfaces } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { Game } from './game.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SNAPSHOT_RATE = 20;
const MAX_SOCKETS = 40;
const HEARTBEAT_MS = 5000;
const ABRUPT_CLOSE = 1006; // the connection dropped without a goodbye

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
};

/**
 * Reads public/ and shared/ once, at the start. The pages then always match the rules this server
 * runs, even if the files change on disk meanwhile; and nothing else can be asked for.
 */
export async function loadFiles(root = HERE) {
  const files = new Map(); // URL path -> {type, body}
  for (const [folder, prefix] of [['public', '/'], ['shared', '/shared/']]) {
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

const lanUrls = (port) =>
  Object.values(networkInterfaces())
    .flat()
    .filter((i) => i.family === 'IPv4' && !i.internal)
    .map((i) => `http://${i.address}:${port}`);

export async function startServer({ port = 3000, host = '0.0.0.0' } = {}) {
  const { files, version } = await loadFiles();
  const server = http.createServer(serveFrom(files));
  const sockets = new WebSocketServer({ server, maxPayload: 512 });
  sockets.on('error', () => {}); // repeats the HTTP server's errors, already handled at listen()
  const seats = new Map(); // socket -> player

  const send = (socket, message) => {
    if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message));
  };
  const rosterMessage = () => ({ t: 'roster', phase: game.phase, players: game.roster() });
  const game = new Game({
    onRoster() {
      const message = rosterMessage();
      for (const socket of sockets.clients) send(socket, message);
    },
  });

  function join(socket, message) {
    if (seats.has(socket)) return;
    const player = game.join(message, (m) => send(socket, m));
    if (!player) return;
    // The same player on a new connection: the old one no longer speaks for them.
    for (const [other, seated] of seats) if (seated === player) seats.delete(other);
    seats.set(socket, player);
  }

  sockets.on('connection', (socket) => {
    if (sockets.clients.size > MAX_SOCKETS) return socket.close(1013, 'Serveur plein');
    socket.alive = true;
    socket.on('pong', () => (socket.alive = true));
    socket.on('error', () => socket.terminate());
    socket.on('close', (code) => {
      const player = seats.get(socket);
      seats.delete(socket);
      if (player) game.disconnect(player, code === ABRUPT_CLOSE);
    });
    socket.on('message', (data) => {
      let message;
      try {
        message = JSON.parse(data);
      } catch {
        return;
      }
      const player = seats.get(socket);
      if (message?.t === 'join') join(socket, message);
      else if (message?.t === 'ping') send(socket, { t: 'pong', at: message.at });
      else if (!player) return;
      else if (message?.t === 'input') game.input(player, message);
      else if (message?.t === 'start') game.start();
      else if (message?.t === 'kill') game.kill(player, message.id);
      else if (message?.t === 'work') game.work(player, message.id);
      else if (message?.t === 'done') game.finish(player, message.id);
      else if (message?.t === 'report') game.report(player, message.id);
      else if (message?.t === 'bell') game.ringBell(player);
      else if (message?.t === 'vote') game.vote(player, message.id);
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
    for (const [socket, player] of seats) send(socket, game.snapshot(player));
  }, 1000 / SNAPSHOT_RATE);

  // Notices phones that went to sleep without closing the connection.
  const heartbeat = setInterval(() => {
    for (const socket of sockets.clients) {
      if (!socket.alive) socket.terminate();
      else {
        socket.alive = false;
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
  try {
    const { port } = await startServer({ port: wanted });
    console.log(`Frigo la nuit\n  Sur cet ordinateur : http://localhost:${port}`);
    for (const url of lanUrls(port)) console.log(`  Sur le même Wi-Fi  : ${url}`);
  } catch (error) {
    if (error.code !== 'EADDRINUSE') throw error;
    console.error(`Le port ${wanted} est déjà pris. Essaie : PORT=${wanted + 1} npm start`);
    process.exit(1);
  }
}
