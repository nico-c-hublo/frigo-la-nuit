// The dashboard shows who the mould is: it only answers this computer, never the rest of the network.
import http from 'node:http';
import { WebSocketServer } from 'ws';

const HOST = '127.0.0.1';
const PAGE = '/dashboard/index.html';
const ROUNDS = '/rounds/';

/**
 * `files` and `version` come from loadFiles(). Each message to the page is one or several JSON lines:
 * those of the recorder, plus {t: 'hello', version} and {t: 'rounds', rounds}.
 */
export async function startDashboard({ port, recorder, files, version }) {
  // Another site open in the same browser could try to read us, under its own name or a borrowed one.
  const isOurs = ({ headers }) => {
    const own = [`localhost:${server.address().port}`, `${HOST}:${server.address().port}`];
    return own.includes(headers.host) && (!headers.origin || own.some((name) => headers.origin === `http://${name}`));
  };

  const server = http.createServer(async (request, response) => {
    const answer = (status, type, body) => {
      response.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-cache' });
      response.end(body);
    };
    if (!isOurs(request)) return answer(403, 'text/plain; charset=utf-8', 'Réservé à cet ordinateur');
    const address = request.url.split('?')[0];
    if (address.startsWith(ROUNDS)) {
      const lines = await recorder.read(address.slice(ROUNDS.length)).catch(() => null);
      if (lines) return answer(200, 'text/plain; charset=utf-8', lines);
    }
    const file = files.get(address === '/' ? PAGE : address);
    if (file) answer(200, file.type, file.body);
    else answer(404, 'text/plain; charset=utf-8', 'Introuvable');
  });

  const sockets = new WebSocketServer({ server, maxPayload: 512, verifyClient: ({ req }) => isOurs(req) });
  sockets.on('error', () => {}); // repeats the HTTP server's errors, already handled at listen()
  const send = (socket, text) => socket.readyState === socket.OPEN && socket.send(text);
  const rounds = () => JSON.stringify({ t: 'rounds', rounds: recorder.rounds });

  sockets.on('connection', (socket) => {
    socket.on('error', () => socket.terminate());
    send(socket, JSON.stringify({ t: 'hello', version }));
    send(socket, rounds());
    send(socket, recorder.history());
  });
  recorder.onLine = (line) => {
    for (const socket of sockets.clients) send(socket, line);
  };
  recorder.onRounds = () => {
    for (const socket of sockets.clients) send(socket, rounds());
  };

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, HOST, resolve);
  });
  return {
    port: server.address().port,
    async close() {
      for (const socket of sockets.clients) socket.terminate();
      sockets.close();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}
