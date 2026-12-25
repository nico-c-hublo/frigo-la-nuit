// Fills the fridge with characters that walk from room to room: npm run bots -- 5
// They all go about their tasks. A mouldy bot goes after anyone it finds alone. The others report
// bodies, and vote against whoever they saw attacking; otherwise they vote at random, or blank.
// With --auto, they start a round by themselves as soon as they are all in the lobby.
// They tell the server what they decide and why: the dashboard shows it, the game ignores it.
import WebSocket from 'ws';
import { CHARACTERS } from '../shared/characters.js';
import { CORRIDORS, ROOMS, TILE, route } from '../shared/map.js';
import { TICK_RATE } from '../shared/movement.js';
import { BLANK, KILL_RANGE, LOOK, MIN_PLAYERS, REPORT_RANGE, WORK_RANGE } from '../shared/rules.js';
import { ICE, stopOf } from '../shared/tasks.js';

const auto = process.argv.includes('--auto');
const [wanted, address] = process.argv.slice(2).filter((argument) => !argument.startsWith('--'));
const count = Math.min(10, Number(wanted) || 4);
const url = address ?? 'ws://localhost:3000';
const AUTO_START_MS = 3000;
const tiles = (distance) => `${Math.round(distance / TILE)} case${distance >= 1.5 * TILE ? 's' : ''}`;
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const roomIds = Object.keys(ROOMS);
const contains = (r, { x, y }) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
/** The room we are in, or one at the end of our corridor. Ghosts may be anywhere. */
const roomAt = (position) =>
  roomIds.find((id) => contains(ROOMS[id], position)) ??
  CORRIDORS.find((c) => contains(c, position))?.a ??
  'etagere';

function startBot(number) {
  const socket = new WebSocket(url);
  const send = (message) => socket.readyState === WebSocket.OPEN && socket.send(JSON.stringify(message));
  let id = null;
  let position = null;
  let status = {};
  let readyAt = 0;
  let others = []; // the players this bot can see
  let bodies = [];
  let everyone = [];
  let suspect = null;
  let voteAt = 0;
  let taken = new Set();
  let path = [];
  let waitUntil = 0;
  let job = null; // the task we are walking to: {id, stop, started}
  let sequence = 0;
  let thought = '';

  /**
   * For the dashboard. `kind` is task, wander, hunt, report or vote for what the bot is now up to;
   * hold and suspect are remarks made along the way. Said once, however long it lasts.
   */
  const think = (kind, { target, why, options, way = [] }) => {
    if (thought === `${kind} ${target}`) return;
    thought = `${kind} ${target}`;
    send({ t: 'think', kind, target, why, options, path: way.map(({ x, y }) => [Math.round(x), Math.round(y)]) });
  };

  const tryJoin = () => {
    const free = CHARACTERS.filter((c) => !taken.has(c.id));
    if (!free.length) return socket.close();
    send({ t: 'join', name: `Bot ${number}`, character: pick(free).id });
  };
  socket.on('message', (data) => {
    const message = JSON.parse(data);
    if (message.t === 'roster') {
      const first = !taken.size && id === null;
      everyone = message.players.map((p) => p.id);
      taken = new Set(message.players.map((p) => p.character));
      if (first) tryJoin();
    } else if (message.t === 'refused') tryJoin();
    else if (message.t === 'welcome') id = message.id;
    else if (message.t === 'state') {
      const seen = message.players.map(([who, x, y, , , look]) => ({ id: who, x, y, look }));
      position = seen.find((p) => p.id === id);
      bodies = message.bodies.map(([body, , x, y]) => ({ id: body, x, y }));
      const attacker = seen.find((p) => p.look === LOOK.attacking && p.id !== id)?.id;
      if (attacker && attacker !== suspect && !status.mould && !status.ghost) {
        think('suspect', { target: attacker, why: 'l’a vu attaquer, de ses yeux' });
      }
      suspect = attacker ?? suspect;
      others = seen.filter((p) => p.id !== id && p.look !== LOOK.ghost && !status.mates?.includes(p.id));
    } else if (message.t === 'status') {
      if (message.phase !== status.phase) {
        path = [];
        job = null;
        waitUntil = 0;
        thought = '';
        position = null; // everyone is sent back to the centre: wait to know where we are
        if (auto && number === 1 && message.phase === 'lobby') startWhenReady();
        if (message.phase === 'lobby') suspect = null;
        voteAt = Date.now() + 4000 + Math.random() * 8000;
      }
      status = message;
      readyAt = Date.now() + (message.cooldown ?? 0);
    }
  });
  socket.on('error', (error) => {
    console.error(`Bot ${number} : ${error.message}. Le serveur est-il lancé ?`);
  });

  function startWhenReady() {
    setTimeout(() => {
      if (status.phase !== 'lobby') return;
      if (everyone.length >= Math.max(count, MIN_PLAYERS)) send({ t: 'start' });
      else startWhenReady();
    }, AUTO_START_MS);
  }

  const walkTowards = ({ x, y }, distance) =>
    send({
      t: 'input',
      s: ++sequence,
      x: Math.round(((x - position.x) / distance) * 100),
      y: Math.round(((y - position.y) / distance) * 100),
    });

  function vote() {
    const { dead, mine } = status.meeting;
    if (status.ghost || mine !== null || Date.now() < voteAt) return;
    voteAt = Date.now() + 1000;
    const choices = everyone.filter((p) => p !== id && !dead.includes(p) && !status.mates?.includes(p));
    const sure = !status.mould && choices.includes(suspect);
    const choice = sure ? suspect : Math.random() < 0.5 ? BLANK : pick(choices);
    let why = 'n’a rien vu : pile ou face entre blanc et un nom au hasard, c’est blanc';
    if (sure) why = 'l’a vu attaquer';
    else if (choice !== BLANK) why = `${status.mould ? 'moisi, il accuse' : 'n’a rien vu, il accuse'} au hasard`;
    think('vote', { target: choice, why, options: [BLANK, ...choices] });
    send({ t: 'vote', id: choice });
  }

  function doJob() {
    const { id: task, stop, started } = job;
    const distance = Math.hypot(stop.x - position.x, stop.y - position.y);
    if (distance > WORK_RANGE - 5) return walkTowards(stop, distance);
    if (!started) {
      send({ t: 'input', s: ++sequence, x: 0, y: 0 });
      if (task === ICE) {
        send({ t: status.ice ? 'done' : 'work', id: task });
        waitUntil = Date.now() + 300;
        job = null;
        return;
      }
      send({ t: 'work', id: task });
      job.started = true;
      waitUntil = Date.now() + 5000 + Math.random() * 5000;
    } else {
      send({ t: 'done', id: task });
      waitUntil = Date.now() + 300;
      job = null;
    }
  }

  const timer = setInterval(() => {
    if (status.phase === 'meeting') return vote();
    if (!position || status.phase === 'verdict') return;
    if (status.phase === 'play' && !status.mould && !status.ghost && bodies.length) {
      const [body] = bodies;
      const distance = Math.hypot(body.x - position.x, body.y - position.y);
      think('report', { target: body.id, why: `corps en vue à ${tiles(distance)}`, way: [body] });
      if (distance <= REPORT_RANGE) send({ t: 'report', id: body.id });
      else walkTowards(body, distance);
      path = [];
      job = null;
      return;
    }
    const hunting = status.phase === 'play' && status.mould && !status.ghost && Date.now() >= readyAt;
    if (hunting && others.length === 1) {
      const [prey] = others;
      const distance = Math.hypot(prey.x - position.x, prey.y - position.y);
      think('hunt', { target: prey.id, why: `seul en vue, à ${tiles(distance)}, et l’attaque est prête` });
      if (distance <= KILL_RANGE) send({ t: 'kill', id: prey.id });
      else walkTowards(prey, distance);
      path = [];
      job = null;
      return;
    }
    if (hunting && others.length > 1) {
      think('hold', { why: `attaque prête, mais ${others.length} personnages en vue`, options: others.map((p) => p.id) });
    }
    if (Date.now() < waitUntil) return;
    if (job && !path.length) return doJob();
    if (!path.length) {
      const here = roomAt(position);
      const left = (status.tasks ?? []).filter(([, done]) => !done);
      if (left.length) {
        const [task] = status.ice ? [ICE] : pick(left);
        job = { id: task, stop: stopOf(task, status.ice > 0), started: false };
        path = route(here, job.stop.room);
        let why = left.length > 1 ? `tirée au hasard parmi les ${left.length} qui restent` : 'c’est la dernière qui reste';
        if (status.ice) why = 'a les glaçons en main : droit au moteur avant qu’ils fondent';
        else if (status.mould) why += ', pour faire semblant';
        thought = ''; // the same task again, after an interruption, is a new decision
        think('task', { target: task, why, options: left.map(([other]) => other), way: [...path, job.stop] });
        return;
      }
      const room = pick(roomIds.filter((r) => r !== here));
      path = route(here, room);
      const why = status.phase === 'play' ? 'plus de mission à faire, pièce au hasard' : 'attend la partie, pièce au hasard';
      think('wander', { target: room, why, way: path });
    }
    const distance = Math.hypot(path[0].x - position.x, path[0].y - position.y);
    if (distance < 10) {
      path.shift();
      if (!path.length) {
        if (job) return;
        waitUntil = Date.now() + 1000 + Math.random() * 3000;
        send({ t: 'input', s: ++sequence, x: 0, y: 0 });
      }
      return;
    }
    walkTowards(path[0], distance);
  }, 1000 / TICK_RATE);
  socket.on('close', () => clearInterval(timer));
}

for (let i = 1; i <= count; i++) setTimeout(startBot, i * 60, i);
