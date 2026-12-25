// Fills the fridge with characters that walk from room to room: npm run bots -- 5
// They all go about their tasks. A mouldy bot goes after anyone it finds alone, and sabotages when it
// can; most of the others go and repair, without knowing who else does. The others report bodies, and
// vote against whoever they saw attacking; otherwise they vote at random, or blank.
// At meetings they say what they remember, with the same sentences as everybody. A mould that has just
// attacked lies about where it was. They answer what is said of them, but do not reason about the rest.
// With --auto, they start a round by themselves as soon as they are all in the lobby.
// They tell the server what they decide and why: the dashboard shows it, the game ignores it.
import WebSocket from 'ws';
import { CHARACTERS } from '../shared/characters.js';
import { CORRIDORS, ROOMS, TILE, atRoom, nearestRoom, route } from '../shared/map.js';
import { createMemory } from '../shared/memory.js';
import { TICK_RATE } from '../shared/movement.js';
import { BLANK, KILL_RANGE, LOOK, MIN_PLAYERS, REPORT_RANGE, SAY_GAP_MS, VISION, WORK_RANGE } from '../shared/rules.js';
import { BULB, PLACES, SABOTAGES } from '../shared/sabotage.js';
import { ICE, stopOf } from '../shared/tasks.js';

const auto = process.argv.includes('--auto');
const [wanted, address] = process.argv.slice(2).filter((argument) => !argument.startsWith('--'));
const count = Math.min(10, Number(wanted) || 4);
const url = address ?? 'ws://localhost:3000';
const AUTO_START_MS = 3000;
const FRESH_MS = 12_000; // an attack this recent is worth an alibi
const tiles = (distance) => `${Math.round(distance / TILE)} case${distance >= 1.5 * TILE ? 's' : ''}`;
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const between = (low, high) => low + Math.random() * (high - low);
const away = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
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
  let sabotageAt = 0;
  let others = []; // the players this bot can see
  let bodies = [];
  let everyone = [];
  let suspect = null;
  let voteAt = 0;
  let taken = new Set();
  let path = [];
  let waitUntil = 0;
  let job = null; // the task we are walking to: {id, stop, started}
  let repair = null; // the bulb or the handle we are walking to: {place, since, patience}
  let decideAt = 0; // when to make up our mind about the sabotage under way
  let plot = null; // what a mould is about to break: {kind, at}
  let prey = null; // id of the last player attacked
  let struck = null; // a mould's last attack: {at, victim, room, before: the rooms it had been in}
  let speech = null; // at a meeting: {lines: left to say, claim: where we pretend to have been, nextAt, saidAt, heard, answers}
  const memory = createMemory();
  let sequence = 0;
  let thought = '';

  /**
   * For the dashboard. `kind` is task, wander, hunt, report or vote for what the bot is now up to;
   * hold, suspect, sabotage and lie are remarks made along the way. Said once, however long it lasts.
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
      bodies = message.bodies.map(([body, character, x, y]) => ({ id: body, character, x, y }));
      if (status.phase === 'play' && !status.ghost) {
        const met = seen.filter((p) => p.id !== id && p.look !== LOOK.ghost);
        memory.look({ me: position, others: met.map((p) => ({ ...p, attacking: p.look === LOOK.attacking })), lying: bodies });
      }
      const attacker = seen.find((p) => p.look === LOOK.attacking && p.id !== id)?.id;
      if (attacker && attacker !== suspect && !status.mould && !status.ghost) {
        think('suspect', { target: attacker, why: 'l’a vu attaquer, de ses yeux' });
      }
      suspect = attacker ?? suspect;
      others = seen.filter((p) => p.id !== id && p.look !== LOOK.ghost && !status.mates?.includes(p.id));
    } else if (message.t === 'status') {
      const changed = message.phase !== status.phase;
      if (changed) {
        if (message.phase === 'play') {
          memory.forget({ everything: status.phase === 'lobby' });
          struck = null;
        }
        path = [];
        job = null;
        waitUntil = 0;
        thought = '';
        position = null; // everyone is sent back to the centre: wait to know where we are
        if (auto && number === 1 && message.phase === 'lobby') startWhenReady();
        if (message.phase === 'lobby') suspect = null;
        voteAt = Date.now() + between(20_000, 35_000); // the time to talk
      } else if (message.mould && message.phase === 'play' && message.cooldown > Math.max(0, readyAt - Date.now()) + 1000) {
        struck = { at: Date.now(), victim: prey, room: nearestRoom(position), before: memory.rooms }; // the attack went through
      }
      if (message.sabotage && !status.sabotage) decideAt = Date.now() + between(700, 2000); // the time to notice
      if (!message.sabotage && repair) {
        repair = null;
        path = [];
      }
      if (message.phase !== 'play' || message.sabotage) plot = null;
      status = message;
      readyAt = Date.now() + (message.cooldown ?? 0);
      sabotageAt = Date.now() + (message.sabotageWait ?? 0);
      if (changed && message.phase === 'meeting') prepareSpeech();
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

  /** Where to say we were: the truth, unless we have just attacked. */
  function alibi() {
    const here = memory.rooms[0] ?? 'etagere';
    if (!struck || Date.now() - struck.at > FRESH_MS) return here;
    return struck.before.find((room) => room !== struck.room) ?? pick(roomIds.filter((room) => room !== struck.room));
  }

  function prepareSpeech() {
    const { body, dead, speak } = status.meeting;
    const now = Date.now();
    speech = { lines: [], claim: alibi(), nextAt: now + between(3000, 10_000), saidAt: 0, heard: 0, answers: [] };
    if (!speak) return;
    const { lines, claim } = speech;
    const living = everyone.filter((p) => p !== id && !dead.includes(p) && !status.mates?.includes(p));
    if (speak.body && memory.bodyRoom(body.character)) lines.push({ kind: 'body', room: memory.bodyRoom(body.character) });
    if (!status.mould && living.includes(suspect)) lines.push({ kind: 'attack', player: suspect });
    if (Math.random() < 0.3) lines.push(Math.random() < 0.5 || !living.length ? { kind: 'nothing' } : { kind: 'ask', player: pick(living) });
    else {
      lines.push({ kind: 'here', room: claim });
      const met = memory.met.filter((p) => p !== struck?.victim && !status.mates?.includes(p));
      for (const player of met.slice(0, 2)) lines.push({ kind: 'saw', player, room: memory.roomOf(player) });
    }
    if (status.mould && living.length && Math.random() < 0.3) lines.push({ kind: Math.random() < 0.3 ? 'attack' : 'suspect', player: pick(living) });
  }

  /** Reacts to what is said of us. The rest is heard, and forgotten. */
  function listen() {
    const now = Date.now();
    const { lines } = status.meeting;
    for (; speech.heard < lines.length; speech.heard++) {
      const { from, kind, player, room } = lines[speech.heard];
      if (from === id || player !== id) continue;
      if (kind === 'ask') {
        speech.lines = [{ kind: 'here', room: speech.claim }, ...speech.lines.filter((line) => line.kind !== 'here')];
        speech.nextAt = Math.max(speech.saidAt + SAY_GAP_MS + 200, now + between(1500, 4000));
      } else if (kind !== 'trust') {
        const lying = speech.claim !== (memory.rooms[0] ?? 'etagere');
        const yes = kind === 'saw' && (lying ? room !== struck.room : memory.rooms.includes(room));
        speech.answers.push({ at: now + between(1500, 5000), line: speech.heard, yes });
      }
    }
  }

  function talk() {
    if (!status.meeting.speak) return;
    listen();
    const now = Date.now();
    if (speech.answers.length && now >= speech.answers[0].at) {
      const { line, yes } = speech.answers.shift();
      send({ t: 'answer', id: { line, yes } });
    }
    if (!speech.lines.length || now < speech.nextAt) return;
    const line = speech.lines.shift();
    if (line.kind === 'here' && struck && line.room !== memory.rooms[0]) {
      think('lie', { target: line.room, why: `a attaqué ${atRoom(struck.room)}, et dira qu’il était ${atRoom(line.room)}` });
    }
    send({ t: 'say', id: line });
    speech.saidAt = now;
    speech.nextAt = now + between(3000, 7000);
  }

  function vote() {
    const { dead, mine } = status.meeting;
    if (status.ghost || mine !== null || Date.now() < voteAt || speech.lines.length) return;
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

  const stand = () => send({ t: 'input', s: ++sequence, x: 0, y: 0 });

  /** Walks along `path`; true once there. */
  function follow() {
    if (!path.length) return true;
    const distance = away(path[0], position);
    if (distance >= 10) walkTowards(path[0], distance);
    else path.shift();
    return false;
  }

  /** The light just before being able to attack, the door as soon as possible. */
  function plotSabotage() {
    if (status.sabotage || Date.now() < sabotageAt) return;
    plot ??= { kind: pick(Object.keys(SABOTAGES)), at: Date.now() + between(1000, 9000) };
    if (Date.now() < plot.at || (plot.kind === 'light' && readyAt - Date.now() > 4000)) return;
    think('sabotage', { target: plot.kind, why: plot.kind === 'light' ? 'il va pouvoir attaquer dans le noir' : 'pour séparer les autres' });
    send({ t: 'sabotage', id: plot.kind });
    plot = null;
  }

  /** Nobody knows who else is going: the closer, the likelier. */
  function chooseRepair() {
    const { kind, held } = status.sabotage;
    const steps = (place) => route(roomAt(position), PLACES[place].room).length;
    const free = SABOTAGES[kind].places.filter((place) => !held.includes(place));
    const [place] = (free.length ? free : SABOTAGES[kind].places).sort((a, b) => steps(a) - steps(b) + between(-3, 3));
    const chance = status.mould ? 0.3 : kind === 'door' ? 0.85 : steps(place) < 6 ? 0.8 : 0.4;
    if (Math.random() > chance) {
      decideAt = Date.now() + between(4000, 7000);
      return;
    }
    goRepair(place, status.mould ? 'moisi, il répare pour se couvrir' : kind === 'light' ? 'on n’y voit plus rien' : 'personne n’y est encore');
  }

  function goRepair(place, why) {
    repair = { place, since: 0, patience: between(5000, 9000) };
    path = route(roomAt(position), PLACES[place].room);
    job = null;
    waitUntil = 0;
    think('fix', { target: place, why, way: [...path, PLACES[place]] });
  }

  function doRepair() {
    if (!follow()) return;
    const { place, since, patience } = repair;
    const distance = away(PLACES[place], position);
    if (!since) {
      if (distance > WORK_RANGE - 5) return walkTowards(PLACES[place], distance);
      stand();
      send({ t: 'fix', id: place });
      repair.since = Date.now();
      return;
    }
    if (Date.now() - since < patience) return;
    if (place === BULB) {
      send({ t: 'fixed' });
      repair.since = Date.now();
      return;
    }
    // Two at the same handle, or nobody at the other one: someone has to go round.
    const other = place === 'haute' ? 'basse' : 'haute';
    const company = others.some((p) => away(p, PLACES[place]) < 5 * TILE);
    if (!status.sabotage.held.includes(other) && Math.random() < (company ? 0.5 : 0.15)) goRepair(other, 'personne à l’autre poignée');
    else Object.assign(repair, { since: Date.now(), patience: between(2000, 4000) });
  }

  const timer = setInterval(() => {
    if (status.phase === 'meeting') {
      talk();
      return vote();
    }
    if (!position || status.phase === 'verdict') return;
    if (status.phase === 'play' && !status.mould && !status.ghost && bodies.length) {
      const [body] = bodies;
      const distance = Math.hypot(body.x - position.x, body.y - position.y);
      think('report', { target: body.id, why: `corps en vue à ${tiles(distance)}`, way: [body] });
      if (distance <= REPORT_RANGE) send({ t: 'report', id: body.id });
      else walkTowards(body, distance);
      path = [];
      job = null;
      repair = null;
      return;
    }
    if (status.phase === 'play' && status.mould && !status.ghost) plotSabotage();
    const hunting = status.phase === 'play' && status.mould && !status.ghost && Date.now() >= readyAt;
    // In the dark, whoever stands a little farther sees nothing.
    const sight = status.sabotage?.kind === 'light' ? VISION.dark + TILE : Infinity;
    const [alone] = others.filter((p) => !others.some((o) => o !== p && away(o, p) < sight)).sort((a, b) => away(a, position) - away(b, position));
    if (hunting && alone) {
      const distance = away(alone, position);
      think('hunt', { target: alone.id, why: `${others.length > 1 ? 'isolé dans le noir' : 'seul en vue'}, à ${tiles(distance)}, et l’attaque est prête` });
      if (distance <= KILL_RANGE) {
        prey = alone.id;
        send({ t: 'kill', id: prey });
      } else walkTowards(alone, distance);
      path = [];
      job = null;
      repair = null;
      return;
    }
    if (hunting && others.length > 1) {
      think('hold', { why: `attaque prête, mais ${others.length} personnages en vue`, options: others.map((p) => p.id) });
    }
    if (status.sabotage && !status.ghost) {
      if (!repair && Date.now() >= decideAt) chooseRepair();
      if (repair) return doRepair();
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
