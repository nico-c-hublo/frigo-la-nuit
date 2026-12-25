import { CHARACTERS, recipeOf } from '/shared/characters.js';
import { BELL, placeName, roomCentre, shortName } from '/shared/map.js';
import { createMemory } from '/shared/memory.js';
import { TICK_RATE, step } from '/shared/movement.js';
import {
  BELL_RANGE,
  COLD,
  KILL_RANGE,
  LIVE_TEMPERATURE,
  LOOK,
  MIN_PLAYERS,
  REPORT_RANGE,
  VERDICT_MS,
  VISION,
  WARM,
  WORK_RANGE,
} from '/shared/rules.js';
import { BULB, PLACES, SABOTAGES } from '/shared/sabotage.js';
import { ICE, TASKS, stopOf } from '/shared/tasks.js';
import { canSee } from '/shared/vision.js';
import { createInput } from './input.js';
import { createMeeting } from './meeting.js';
import { connect } from './net.js';
import { createRenderer } from './render.js';
import { createTracks } from './tracks.js';
import { createWork } from './work.js';

const STEP_MS = 1000 / TICK_RATE;
const SNAP_DISTANCE = 60;
const ROLE_NOTICE_MS = 4500;
const VOTES_SHOWN_MS = 4000; // then the verdict itself, until VERDICT_MS

const $ = (id) => document.getElementById(id);
const canvas = $('view');
const input = createInput(canvas);
const tracks = createTracks();
const memory = createMemory();
const meeting = createMeeting({
  memory,
  onVote: (id) => send({ t: 'vote', id }),
  onSay: (id) => send({ t: 'say', id }),
  onAnswer: (id) => send({ t: 'answer', id }),
});
const work = createWork({
  onStart(id) {
    input.release();
    send({ t: id === BULB ? 'fix' : 'work', id });
  },
  onDone: (id) => send({ t: id === BULB ? 'fixed' : 'done', id }),
});
// To look at the fridge in the dark without a sabotage. It hides nothing more.
const DARK = new URLSearchParams(location.search).has('nuit-noire');
const LOBBY = { phase: 'lobby', ghost: false, mould: false, mates: [], tasks: [], sabotage: null, endsAt: 0, readyAt: 0, sabotageAt: 0, iceUntil: 0 };

export const game = {
  me: null, // {id, position, previous, drift, facing, moving, look}
  status: LOBBY, // phase and role, as told by the server
  pending: [], // inputs the server has not confirmed yet
  sequence: 0,
  roster: new Map(),
  bodies: [],
  target: null, // id of the player an attack would hit
  use: null, // what the action button does here: {kind: 'report', id}, {kind: 'fix', id}, {kind: 'task', id} or {kind: 'bell'}
  pushing: null, // the handle of the door we lean on, until we move
  ping: null,
  overview: false,
};
let choice = null;
let wanted = null; // {name, character, token} once we have asked to join
let roomPhase = 'lobby';

function setText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}
const clockText = (ms) => {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};
const degrees = (t) => `${t.toLocaleString('fr')} °C`;

// --- Join screen

const buttons = new Map(
  CHARACTERS.map(({ id, name }) => {
    const button = document.createElement('button');
    const image = document.createElement('img');
    button.type = 'button';
    image.src = `/sprites/${id}-idle.svg`;
    image.alt = '';
    button.append(image, name);
    button.addEventListener('click', () => choose(id));
    $('characters').append(button);
    return [id, button];
  }),
);
function choose(id) {
  choice = id;
  for (const [key, button] of buttons) button.setAttribute('aria-pressed', key === id);
  updateJoin();
}
function updateJoin(message) {
  const playing = roomPhase !== 'lobby';
  $('enter').disabled = playing || !choice;
  if (playing) message = 'Une partie est en cours. Tu pourras entrer dès qu’elle se termine.';
  else if (!choice) message = 'Les dix personnages sont pris.';
  setText($('message'), message ?? '');
}
try {
  $('name').value = localStorage.getItem('frigo.name') ?? '';
} catch {
  // Private browsing without storage: the name is simply not remembered.
}

$('join-form').addEventListener('submit', (event) => {
  event.preventDefault();
  if ($('enter').disabled) return;
  wanted = { name: $('name').value, character: choice };
  try {
    localStorage.setItem('frigo.name', wanted.name);
  } catch {
    // Same as above.
  }
  send({ t: 'join', ...wanted });
});

function showJoin(message) {
  game.me = null;
  game.status = LOBBY;
  wanted = null;
  input.enable(false);
  $('join').hidden = false;
  $('hud').hidden = true;
  hideNotice();
  meeting.hide();
  work.close();
  updateJoin(message);
}

// --- Notices, small and full-screen

let toastTimer = null;
function toast(text) {
  setText($('toast'), text);
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($('toast').hidden = true), 2500);
}

let noticeTimer = null;
let noticeCanClose = false;

const picture = (name, className = '') => Object.assign(new Image(), { src: `/sprites/${name}.svg`, alt: '', className });

function showNotice({ art, title, text, tone, duration }) {
  $('notice-art').replaceChildren(...art);
  setText($('notice-title'), title);
  setText($('notice-text'), text);
  $('notice').dataset.tone = tone;
  $('notice').hidden = false;
  noticeCanClose = Boolean(duration);
  clearTimeout(noticeTimer);
  if (duration) noticeTimer = setTimeout(hideNotice, duration);
}
function hideNotice() {
  clearTimeout(noticeTimer);
  $('notice').hidden = true;
}
$('notice').addEventListener('pointerdown', () => noticeCanClose && hideNotice());

const names = (list) => new Intl.ListFormat('fr').format(list);
const myCharacter = () => game.roster.get(game.me.id)?.character ?? wanted.character;

function showRole({ mould, mates, moulds }) {
  if (mould) {
    const others = mates.map((id) => game.roster.get(id)?.name).filter(Boolean);
    showNotice({
      art: [picture(`${myCharacter()}-mould`)],
      title: 'Tu es le moisi',
      text: `Élimine les autres sans te faire voir. Fais semblant de travailler : tes missions ne comptent pas.\nDepuis la carte, tu peux couper la lumière ou ouvrir la porte.${others.length ? `\nTon complice : ${names(others)}.` : ''}`,
      tone: 'mould',
      duration: ROLE_NOTICE_MS,
    });
  } else {
    showNotice({
      art: [picture(`${myCharacter()}-idle`)],
      title: 'Tu es un aliment sain',
      text: `${moulds > 1 ? `${moulds} moisis se cachent` : 'Un moisi se cache'} parmi vous. Démasquez-le${moulds > 1 ? 's' : ''}, ou finissez vos missions pour ramener le frigo à ${COLD} °C.`,
      tone: 'healthy',
      duration: ROLE_NOTICE_MS,
    });
  }
}
function showDeath() {
  showNotice({
    art: [picture(`${myCharacter()}-dead`)],
    title: 'Le moisi t’a eu',
    text: `Recette du jour : ${recipeOf(myCharacter())}.\nTu deviens un fantôme : tu vois tout et tu traverses les murs. Tes missions comptent toujours.`,
    tone: 'mould',
    duration: ROLE_NOTICE_MS,
  });
}
function showVerdict({ ejected, name, character, wasMould, mouldsLeft }) {
  if (ejected === null) {
    return showNotice({ art: [], title: 'Personne ne sort', text: 'Pas de majorité : le moisi court toujours.', tone: 'healthy' });
  }
  const mine = ejected === game.me?.id;
  const bin = document.createElement('div');
  bin.className = 'bin';
  bin.append(picture('poubelle-dos'), picture(`${character}-idle`, 'thrown'), picture('poubelle'));
  const left = mouldsLeft ? ` Il en reste ${mouldsLeft}.` : '';
  showNotice({
    art: [bin],
    title: mine ? 'Tu pars à la poubelle' : `${name} part à la poubelle`,
    text: (wasMould ? `C’était bien un moisi !${left}` : 'C’était un aliment sain. Le moisi est toujours là.') + (mine ? `\nTu deviens un fantôme.${wasMould ? '' : ' Tes missions comptent toujours.'}` : ''),
    tone: wasMould ? 'healthy' : 'mould',
  });
}
function showResult({ winner, reason, moulds }) {
  const who = names(moulds.map((m) => m.name));
  const reveal = moulds.length ? `\n${moulds.length > 1 ? 'Les moisis étaient' : 'Le moisi était'} ${who}.` : '';
  showNotice({
    art: moulds.map((m) => picture(`${m.character}-mould`)),
    title: winner === 'mould' ? 'Le moisi a gagné' : 'Le frigo est sauvé',
    text: reason + reveal,
    tone: winner,
  });
}

// --- Network

let verdictTimer = null;
let version = null; // of the server this page came from

const send = connect({
  hello({ urls, version: current }) {
    version ??= current;
    if (version !== current) return location.reload(); // the server was updated: so must the page
    $('lost').hidden = true;
    const local = ['localhost', '127.0.0.1'].includes(location.hostname);
    $('share').textContent = local && urls.length ? `Sur téléphone, même Wi-Fi : ${urls.join(' ou ')}` : '';
    if (wanted) send({ t: 'join', ...wanted });
  },
  roster({ phase, players }) {
    roomPhase = phase;
    game.roster = new Map(players.map((p) => [p.id, p]));
    if (game.me && game.status.meeting) showMeeting();
    const taken = new Set(players.map((p) => p.character));
    for (const [id, button] of buttons) button.disabled = taken.has(id);
    if (game.me) return;
    if (!choice || taken.has(choice)) {
      const free = CHARACTERS.filter((c) => !taken.has(c.id));
      choose(free.length ? free[Math.floor(Math.random() * free.length)].id : null);
    } else updateJoin();
  },
  refused({ reason }) {
    showJoin(reason);
  },
  welcome({ id, token, x, y }) {
    const position = { x, y };
    game.me = { id, position, previous: position, drift: { x: 0, y: 0 }, facing: 1, moving: false, look: LOOK.normal };
    game.pending = [];
    game.pushing = null;
    game.sequence = 0;
    game.bodies = [];
    wanted.token = token; // lets us take our place back after a lost connection
    tracks.clear();
    document.activeElement?.blur();
    $('join').hidden = true;
    $('hud').hidden = false;
    input.enable(true);
  },
  status(message) {
    const before = game.status;
    const now = performance.now();
    game.status = {
      ...LOBBY,
      ...message,
      endsAt: now + message.left,
      readyAt: now + (message.cooldown ?? 0),
      sabotageAt: now + (message.sabotageWait ?? 0),
      warmsAt: message.sabotage?.warms ? now + message.sabotage.warms : null,
      bellAt: now + (message.bell?.wait ?? 0),
      iceUntil: message.ice ? now + message.ice : 0,
      speakAt: now + (message.meeting?.speak?.wait ?? 0),
    };
    const { phase, ghost } = message;
    const changed = phase !== before.phase;
    const seated = phase === 'meeting' || phase === 'verdict';
    if (changed || ghost !== before.ghost || (work.id === BULB && !message.sabotage)) work.close();
    if (!message.sabotage || ghost) game.pushing = null;
    if (changed) {
      toggleMap(false);
      hideNotice();
      input.enable(!seated);
      if (phase === 'play') memory.forget({ everything: before.phase === 'lobby' });
    }
    clearTimeout(verdictTimer);
    if (seated) {
      showMeeting();
      meeting.temperature(`Le frigo est à ${degrees(message.temperature)}. Objectif : ${COLD} °C.`);
    } else meeting.hide();

    if (phase === 'verdict') {
      const { verdict } = message.meeting;
      verdictTimer = setTimeout(() => showVerdict(verdict), message.left - (VERDICT_MS - VOTES_SHOWN_MS));
    } else if (phase === 'over') showResult(message.result);
    else if (phase === 'play' && before.phase === 'lobby') showRole(game.status);
    else if (phase === 'play' && ghost && !before.ghost) showDeath();
    else if (phase === 'play' && !changed && before.iceUntil && !message.ice) {
      const delivered = message.tasks.find(([id]) => id === ICE)[1];
      toast(delivered ? 'Glaçons livrés !' : 'Tes glaçons ont fondu. Il faut en reprendre.');
    } else if (phase === 'play' && !changed) tellSabotage(before, message);
  },
  state({ ack, players, bodies }) {
    const { me } = game;
    if (!me) return;
    const seen = players.map(([id, x, y, facing, moving, look, ice]) => ({ id, x, y, facing, moving: Boolean(moving), look, ice }));
    const mine = seen.find((p) => p.id === me.id);
    me.look = mine.look;
    me.ice = mine.ice;
    reconcile(ack, { x: mine.x, y: mine.y });
    tracks.update(seen.filter((p) => p !== mine), performance.now());
    game.bodies = bodies.map(([id, character, x, y]) => ({ id, character, x, y }));
    if (game.status.phase === 'play' && !game.status.ghost) {
      const others = seen.filter((p) => p !== mine && p.look !== LOOK.ghost).map((p) => ({ ...p, attacking: p.look === LOOK.attacking }));
      memory.look({ me: mine, others, lying: game.bodies });
    }
  },
  pong({ at }) {
    game.ping = Math.round(performance.now() - at);
  },
  lost() {
    if (game.me || wanted) $('lost').hidden = false;
    game.me = null;
    input.enable(false);
    work.close();
  },
});
setInterval(() => send({ t: 'ping', at: performance.now() }), 2000);

const showMeeting = () => meeting.show({ ...game.status, readyAt: game.status.speakAt, myId: game.me.id }, game.roster);

/** What has just been broken, repaired, or undone by the open door. */
function tellSabotage(before, { sabotage, tasks }) {
  const wasDone = new Set(before.tasks.filter(([, done]) => done).map(([id]) => id));
  const undone = tasks.find(([id, done]) => !done && wasDone.has(id));
  if (undone) toast(`Le frigo se réchauffe. À refaire : ${TASKS[undone[0]].title.toLowerCase()}.`);
  else if (sabotage && !before.sabotage) toast(SABOTAGES[sabotage.kind].alarm);
  else if (!sabotage && before.sabotage) toast(before.sabotage.kind === 'door' ? 'La porte est refermée.' : 'La lumière est revenue.');
}

/** Restart from what the server confirmed, then replay what it has not seen yet. */
function reconcile(ack, confirmed) {
  const { me } = game;
  game.pending = game.pending.filter((p) => p.s > ack);
  let position = confirmed;
  let previous = confirmed;
  for (const { x, y } of game.pending) {
    previous = position;
    position = step(position, x, y, game.status.ghost);
  }
  const errorX = me.position.x - position.x;
  const errorY = me.position.y - position.y;
  if (Math.abs(errorX) < 0.05 && Math.abs(errorY) < 0.05) return;
  const far = Math.hypot(errorX, errorY) > SNAP_DISTANCE;
  me.drift = far ? { x: 0, y: 0 } : { x: me.drift.x + errorX, y: me.drift.y + errorY };
  me.position = position;
  me.previous = game.pending.length ? previous : position;
}

// --- Buttons and keys

function toggleMap(value = !game.overview) {
  game.overview = value;
  $('map-button').setAttribute('aria-pressed', value);
}
$('map-button').addEventListener('click', () => {
  toggleMap();
  $('map-button').blur();
});
$('start').addEventListener('click', () => {
  send({ t: 'start' });
  $('start').blur();
});

function attack() {
  if (game.target === null || performance.now() < game.status.readyAt) return;
  send({ t: 'kill', id: game.target });
}
function use() {
  if (game.use?.kind === 'report') send({ t: 'report', id: game.use.id });
  else if (game.use?.kind === 'bell') send({ t: 'bell' });
  else if (game.use?.kind === 'fix') {
    const { id } = game.use;
    if (id === BULB) work.start(id, PLACES[id].title);
    else if (game.pushing !== id) {
      input.release();
      game.pushing = id;
      send({ t: 'fix', id });
    }
  } else if (game.use?.kind === 'task') {
    const { id } = game.use;
    if (id === ICE) send({ t: game.status.iceUntil ? 'done' : 'work', id });
    else work.start(id, TASKS[id].title);
  }
}
// Not `click`: some phones do not send it while another finger is on the stick.
for (const [id, action] of [['attack', attack], ['use', use]]) {
  $(id).addEventListener('pointerdown', (event) => {
    event.preventDefault();
    action();
  });
}

for (const [kind, { title }] of Object.entries(SABOTAGES)) {
  const button = Object.assign(document.createElement('button'), { type: 'button', textContent: title });
  button.addEventListener('click', () => {
    send({ t: 'sabotage', id: kind });
    toggleMap(false);
    button.blur();
  });
  $('sabotages').append(button);
}

addEventListener('keydown', (event) => {
  if (!game.me || event.repeat) return;
  if (event.code === 'Space' && game.status.phase === 'play') {
    event.preventDefault();
    attack();
  }
  if (event.code === 'KeyE') work.open ? work.close() : use();
  // The letter printed on the key: M sits elsewhere on AZERTY keyboards.
  if (event.key.toLowerCase() === 'm') toggleMap();
  if (event.key === 'Escape') {
    toggleMap(false);
    work.close();
  }
});

function updateHud(now) {
  const { me, status, roster } = game;
  if (status.meeting) meeting.clock(status.phase === 'meeting' ? clockText(status.endsAt - now) : '');
  setText($('room'), placeName(me.position.x, me.position.y));
  const role = status.phase !== 'play' ? '' : status.ghost ? 'ghost' : status.mould ? 'mould' : 'healthy';
  $('role').dataset.role = role;
  setText($('role'), { ghost: 'Fantôme', mould: 'Moisi · missions factices', healthy: 'Aliment sain' }[role] ?? '');
  const summary =
    status.phase === 'play'
      ? `${degrees(status.temperature)} ${LIVE_TEMPERATURE ? '' : 'au dernier relevé'}`
      : `${roster.size} joueur${roster.size > 1 ? 's' : ''}`;
  setText($('info'), game.ping === null ? summary : `${summary} · ${game.ping} ms`);
  $('gauge').hidden = status.phase !== 'play';
  $('gauge-bar').style.width = `${((WARM - status.temperature) / (WARM - COLD)) * 100}%`;
  updateSabotage(now, role);
  updateTasks(now);

  const missing = MIN_PLAYERS - roster.size;
  $('start').hidden = status.phase !== 'lobby';
  $('start').disabled = missing > 0;
  setText($('start'), missing > 0 ? `Encore ${missing} joueur${missing > 1 ? 's' : ''}` : 'Lancer la partie');

  $('attack').hidden = role !== 'mould';
  const waiting = status.readyAt > now;
  $('attack').dataset.waiting = waiting;
  $('attack').setAttribute('aria-disabled', waiting || game.target === null);
  setText($('attack'), waiting ? String(Math.ceil((status.readyAt - now) / 1000)) : 'Éliminer');

  $('use').hidden = game.use === null;
  if (game.use?.kind === 'report') {
    $('use').setAttribute('aria-disabled', false);
    setText($('use'), 'Signaler');
  } else if (game.use?.kind === 'bell') {
    const wait = Math.ceil((status.bellAt - now) / 1000);
    $('use').setAttribute('aria-disabled', !status.bell.left || wait > 0 || Boolean(status.sabotage));
    setText($('use'), status.sabotage ? 'Minuteur bloqué' : !status.bell.left ? 'Déjà utilisé' : wait > 0 ? `Réunion ${wait}` : 'Réunion');
  } else if (game.use) {
    const pushing = game.use.kind === 'fix' && game.pushing === game.use.id;
    $('use').setAttribute('aria-disabled', pushing);
    setText($('use'), pushing ? 'Tu tiens' : game.use.verb);
  }
}

/** The alarm, with where to go; and for the mould, what it can break, on the map. */
function updateSabotage(now, role) {
  const { sabotage, warmsAt, sabotageAt } = game.status;
  $('alarm').hidden = !sabotage;
  if (sabotage) {
    const { alarm, places } = SABOTAGES[sabotage.kind];
    const where = places.map((id) => {
      const { title, room } = PLACES[id];
      return `${title}, ${shortName(room).toLowerCase()}${sabotage.kind === 'door' ? (sabotage.held.includes(id) ? ' : tenue' : ' : personne') : ''}`;
    });
    const rest = warmsAt === null ? [] : [`Une mission perdue dans ${Math.max(0, Math.ceil((warmsAt - now) / 1000))} s`];
    setText($('alarm'), [alarm, ...where, ...rest].join('\n'));
  }
  $('sabotages').hidden = role !== 'mould' || !game.overview || Boolean(sabotage);
  const wait = Math.ceil((sabotageAt - now) / 1000);
  Object.values(SABOTAGES).forEach(({ title }, i) => {
    const button = $('sabotages').children[i];
    button.disabled = wait > 0;
    setText(button, wait > 0 ? `${title} (${wait})` : title);
  });
}

/** What is left to do, with where to go now. The mould has the same list, for show. */
function updateTasks(now) {
  const { status } = game;
  const left = status.tasks.filter(([, done]) => !done);
  const lines = left.map(([id]) => {
    const { title } = TASKS[id];
    if (id === ICE && status.iceUntil) return `*Glaçons au moteur, vite : ${Math.max(0, Math.ceil((status.iceUntil - now) / 1000))} s`;
    return `${title}|${shortName(stopOf(id).room)}`;
  });
  if (status.tasks.length && !left.length) lines.push(status.mould ? 'Fausses missions terminées' : 'Tes missions sont terminées');
  const key = lines.join('\n');
  if ($('tasks').dataset.key === key) return;
  $('tasks').dataset.key = key;
  $('tasks').replaceChildren(
    ...lines.map((line) => {
      const item = document.createElement('li');
      const [title, room] = line.replace(/^\*/, '').split('|');
      item.textContent = title;
      if (line.startsWith('*')) item.dataset.now = true;
      if (room) item.append(Object.assign(document.createElement('span'), { textContent: ` · ${room}` }));
      return item;
    }),
  );
}

/** A body in reach comes first, then a repair, then the nearest task or the egg timer. The server checks again. */
function findUse() {
  const { me, status, bodies } = game;
  if (status.phase !== 'play') return null;
  const distance = (p) => Math.hypot(p.x - me.position.x, p.y - me.position.y);
  const nearest = (things, range) =>
    things
      .filter((t) => distance(t) <= range && (status.ghost || canSee(me.position, t)))
      .sort((a, b) => distance(a) - distance(b))[0];
  const body = !status.ghost && nearest(bodies, REPORT_RANGE);
  if (body) return { kind: 'report', id: body.id };
  const repair = !status.ghost && nearest(repairsLeft(), WORK_RANGE);
  if (repair) return { kind: 'fix', ...repair };
  const places = tasksLeft().map((stop) => ({ kind: 'task', ...stop }));
  if (!status.ghost && distance(BELL) <= BELL_RANGE) places.push({ kind: 'bell', ...BELL });
  return nearest(places, WORK_RANGE) ?? null;
}

const tasksLeft = () =>
  game.status.tasks.filter(([, done]) => !done).map(([id]) => ({ ...stopOf(id, game.status.iceUntil > 0), id }));

const repairsLeft = () => (game.status.sabotage ? SABOTAGES[game.status.sabotage.kind].places.map((id) => ({ ...PLACES[id], id })) : []);

/** The nearest player an attack could hit. The server checks again. */
function findTarget(players) {
  const { me, status } = game;
  if (status.phase !== 'play' || !status.mould || status.ghost) return null;
  let best = null;
  let bestDistance = KILL_RANGE;
  for (const p of players) {
    const distance = Math.hypot(p.x - me.position.x, p.y - me.position.y);
    if (p.leaving || p.look === LOOK.ghost || status.mates.includes(p.id) || distance > bestDistance) continue;
    if (!canSee(me.position, p)) continue;
    best = p.id;
    bestDistance = distance;
  }
  return best;
}

// --- Game loop

function tick() {
  const { me } = game;
  const { x, y } = input.read();
  me.previous = me.position;
  if (!x && !y) {
    if (me.moving) send({ t: 'input', s: ++game.sequence, x: 0, y: 0 });
    me.moving = false;
    return;
  }
  if (work.open) work.close(); // walking away
  game.pushing = null;
  const s = ++game.sequence;
  send({ t: 'input', s, x, y });
  game.pending.push({ s, x, y });
  me.position = step(me.position, x, y, game.status.ghost);
  me.moving = true;
  if (x) me.facing = x > 0 ? 1 : -1;
}

const renderer = await createRenderer(canvas);
let last = performance.now();
let late = 0;
let camera = roomCentre('etagere');

function frame(now) {
  const elapsed = Math.min(250, Math.max(0, now - last));
  last = now;
  const { me, status } = game;
  const players = tracks.at(now).flatMap((p) => (game.roster.has(p.id) ? [{ ...game.roster.get(p.id), ...p }] : []));

  if (me) {
    for (late += elapsed; late >= STEP_MS; late -= STEP_MS) tick();
    const k = late / STEP_MS;
    const fade = Math.exp(-elapsed / 80);
    me.drift = { x: me.drift.x * fade, y: me.drift.y * fade };
    camera = {
      x: me.previous.x + (me.position.x - me.previous.x) * k + me.drift.x,
      y: me.previous.y + (me.position.y - me.previous.y) * k + me.drift.y,
    };
    game.target = findTarget(players);
    game.use = findUse();
    if (game.roster.has(me.id)) {
      players.push({ ...game.roster.get(me.id), ...camera, facing: me.facing, moving: me.moving, look: me.look, ice: me.ice, alpha: 1, self: true });
    }
    updateHud(now);
    work.frame(elapsed / 1000);
  }
  const limited = me && status.phase === 'play' && !status.ghost;
  const dark = status.sabotage?.kind === 'light';
  const healthySight = dark ? VISION.dark : VISION.healthy;
  const markers = [...tasksLeft(), ...(status.ghost ? [] : repairsLeft().map((place) => ({ ...place, urgent: true })))];
  renderer.draw({
    players,
    bodies: game.bodies,
    markers: markers.map((marker) => ({ ...marker, near: marker.id === game.use?.id })),
    camera,
    radius: limited ? (status.mould ? VISION.mould : healthySight) : null,
    targetId: game.target,
    reportId: game.use?.kind === 'report' ? game.use.id : null,
    stick: input.stick,
    reach: input.fullPush,
    overview: game.overview && me ? { top: $('place').getBoundingClientRect().bottom + 8 } : null,
    dark: dark || DARK,
    temperature: degrees(status.temperature ?? WARM),
    now,
  });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
