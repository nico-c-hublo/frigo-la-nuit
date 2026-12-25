// Fills the fridge with characters that walk from room to room: npm run bots -- 5
// They all go about their tasks. A mouldy bot goes after anyone it finds alone. The others report
// bodies, and vote against whoever they saw attacking; otherwise they vote at random, or blank.
import WebSocket from 'ws';
import { CHARACTERS } from '../shared/characters.js';
import { CORRIDORS, ROOMS, route } from '../shared/map.js';
import { TICK_RATE } from '../shared/movement.js';
import { BLANK, KILL_RANGE, LOOK, REPORT_RANGE, WORK_RANGE } from '../shared/rules.js';
import { ICE, stopOf } from '../shared/tasks.js';

const count = Math.min(10, Number(process.argv[2]) || 4);
const url = process.argv[3] ?? 'ws://localhost:3000';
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
      suspect = seen.find((p) => p.look === LOOK.attacking && p.id !== id)?.id ?? suspect;
      others = seen.filter((p) => p.id !== id && p.look !== LOOK.ghost && !status.mates?.includes(p.id));
    } else if (message.t === 'status') {
      if (message.phase !== status.phase) {
        path = [];
        job = null;
        waitUntil = 0;
        position = null; // everyone is sent back to the centre: wait to know where we are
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
    send({ t: 'vote', id: sure ? suspect : Math.random() < 0.5 ? BLANK : pick(choices) });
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
      if (distance <= KILL_RANGE) send({ t: 'kill', id: prey.id });
      else walkTowards(prey, distance);
      path = [];
      job = null;
      return;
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
        return;
      }
      path = route(here, pick(roomIds.filter((r) => r !== here)));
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
