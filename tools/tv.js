// The whole evening from one command: the game, its dashboard, and a browser that fills the TV. It is over when
// someone leaves with the controller, or when the browser closes. For the launcher of a computer without a desktop.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import { launch } from '../server.js';

const BROWSER = process.env.TV_BROWSER || 'chromium'; // or any other of the same family
// Its own settings: an everyday window left open would take the page, and we would never know when it is closed.
const PROFILE = path.join(process.env.XDG_CACHE_HOME || path.join(homedir(), '.cache'), 'frigo-la-nuit');
const LAST_WORDS_MS = 3000;

let browser = null;
let isLeaving = false;
function leave() {
  isLeaving = true;
  browser?.kill();
  setTimeout(() => browser?.kill('SIGKILL'), LAST_WORDS_MS).unref();
}
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, leave);

await mkdir(PROFILE, { recursive: true });
const server = await launch({ script: 'tv', watched: true, onQuit: leave });
browser = spawn(
  BROWSER,
  [
    '--kiosk',
    '--autoplay-policy=no-user-gesture-required', // the sound, without touching the page first
    '--no-first-run',
    '--noerrdialogs',
    `--user-data-dir=${PROFILE}`,
    ...(process.env.WAYLAND_DISPLAY ? ['--ozone-platform=wayland'] : []),
    `http://localhost:${server.port}/tv`,
  ],
  { stdio: ['ignore', 'inherit', 'inherit'] },
);
let isFine = false;
try {
  const [code] = await once(browser, 'exit');
  isFine = isLeaving || code === 0;
} catch (error) {
  console.error(`Impossible d’ouvrir le navigateur « ${BROWSER} » : ${error.message}. Pour en prendre un autre : TV_BROWSER=…`);
}
await server.close();
process.exit(isFine ? 0 : 1); // the launcher tells when something went wrong
