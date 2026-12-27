import { CHARACTERS } from '/shared/characters.js';
import { roomCentre } from '/shared/map.js';
import { createMemory } from '/shared/memory.js';
import { MODES } from '/shared/modes.js';
import { TICK_RATE, step } from '/shared/movement.js';
import { findPerson, findThing, repairsLeft, tasksLeft } from '/shared/nearby.js';
import { CONTACT_MS, DOOR_WARMS_MS, LOOK, REST_MS, REVEAL_MS, VERDICT_MS, VISION, VOTES_SHOWN_MS, WARM } from '/shared/rules.js';
import { BULB } from '/shared/sabotage.js';
import { ICE, TASKS } from '/shared/tasks.js';
import { LEARN } from './characters/contamination/stage.js';
import { CHOSEN } from './effects/chosen.js';
import { createPhoneEffects } from './effects/phone.js';
import { LANDS_S, TELLS_S } from './effects/timing.js';
import { createHud } from './hud.js';
import { icon } from './icons.js';
import { createInput } from './input.js';
import { createMeeting } from './meeting.js';
import { connect } from './net.js';
import { deathNotice, resultNotice, roleNotice, turnNotice, verdictNotice } from './notices.js';
import { createPicker } from './picker.js';
import { object, spoken } from './pictograms.js';
import { createRenderer } from './render.js';
import { keepStill } from './still.js';
import { degrees, picture as tellPicture } from './tell.js';
import { createTracks } from './tracks.js';
import { createWork } from './work.js';

const STEP_MS = 1000 / TICK_RATE;
const SNAP_DISTANCE = 60;
const SPREAD_ENDS_MS = 700; // the end of its animation, once they are contaminated

const $ = (id) => document.getElementById(id);
const canvas = $('view');
const input = createInput(canvas);
const tracks = createTracks();
const effects = createPhoneEffects({ view: canvas });
const memory = createMemory();
const meeting = createMeeting({
  memory,
  onVote: (id) => send({ t: 'vote', id }),
  onSay: (id) => send({ t: 'say', id }),
  onAnswer: (id) => send({ t: 'answer', id }),
});
const hud = createHud({
  onPerson: meet,
  onThing: use,
  onMap: () => toggleMap(),
  onStart: () => send({ t: 'start' }),
  onReady: () => send({ t: 'ready', id: !game.roster.get(game.me.id).ready }),
  onMode: (id) => send({ t: 'mode', id }),
  onRule: () => send({ t: 'unseen', id: !game.status.unseen }),
  onBots: (count) => send({ t: 'bots', id: count }),
  onSwap: () => openWardrobe(true),
  onSabotage(kind) {
    send({ t: 'sabotage', id: kind });
    toggleMap(false);
  },
});
const work = createWork({
  onStart(id) {
    input.release();
    send({ t: id === BULB ? 'fix' : 'work', id });
  },
  onDone: (id) => send({ t: id === BULB ? 'fixed' : 'done', id }),
  onPraise: (id, from) => id !== BULB && praise(id, from),
});
// To look at the fridge in the dark without a sabotage. It hides nothing more.
const DARK = new URLSearchParams(location.search).has('nuit-noire');
const LOBBY = { phase: 'lobby', mode: 'classic', unseen: false, ghost: false, mould: false, mates: [], marked: [], tasks: [], sabotage: null, warmsAt: null, endsAt: 0, nightEndsAt: 0, contactAt: 0, readyAt: 0, restUntil: 0, sabotageAt: 0, iceUntil: 0 };

export const game = {
  me: null, // {id, position, previous, drift, facing, moving, look}
  status: LOBBY, // phase and role, as told by the server
  pending: [], // inputs the server has not confirmed yet
  sequence: 0,
  roster: new Map(),
  tv: false, // is there a screen for the whole room?
  chief: null, // id of who prepares the round
  crew: { bots: 0, most: 0 }, // the bots they have invited, and how many there may be
  bodies: [],
  attackers: new Set(), // ids of those we see attack
  landing: null, // the task whose tick is still on its way to the list
  waves: [], // [who, to whom] says hello
  person: null, // what the button for people does here, see shared/nearby.js
  thing: null, // … and the button for things
  pushing: null, // the handle of the door we lean on, until we move
  overview: false,
  germs: { marked: new Map(), done: null, learntAt: null }, // for the animations of the contamination mode: see followGerms
};
let choice = null;
let wanted = null; // {name, character, phone, token} once we have asked to join
let roomPhase = 'lobby';

// --- Join screen

const picker = createPicker($('characters'), choose);
let taken = new Set(); // the characters one cannot have: a bot gives its own up
function choose(id) {
  choice = id;
  picker.show(choice, taken);
  updateJoin();
}
function updateJoin(message) {
  const playing = roomPhase !== 'lobby';
  $('enter').disabled = playing || !choice;
  if (playing) message = 'Une partie est en cours. Tu pourras entrer dès qu’elle se termine.';
  else if (!choice) message = 'Les dix personnages sont pris.';
  $('message').textContent = message ?? '';
}
try {
  $('name').value = localStorage.getItem('frigo.name') ?? '';
} catch {
  // Private browsing without storage: the name is simply not remembered.
}

/** Drawn once by each phone. The recorded rounds have it instead of a name, to tell a regular from a beginner. */
function phoneNumber() {
  try {
    const known = localStorage.getItem('frigo.phone');
    if (known) return known;
    const drawn = [...crypto.getRandomValues(new Uint8Array(6))].map((byte) => byte.toString(16).padStart(2, '0')).join('');
    localStorage.setItem('frigo.phone', drawn);
    return drawn;
  } catch {
    return null; // same as above
  }
}

$('join-form').addEventListener('submit', (event) => {
  event.preventDefault();
  if ($('enter').disabled) return;
  wanted = { name: $('name').value, character: choice, phone: phoneNumber() };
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
  openWardrobe(false);
  updateJoin(message);
}

// --- Someone else, once in the lobby

const wardrobe = createPicker($('wardrobe-foods'), (id) => {
  send({ t: 'character', id });
  openWardrobe(false);
});
function openWardrobe(value) {
  if (value) input.release();
  $('wardrobe').hidden = !value;
}
$('wardrobe').addEventListener('click', ({ target }) => {
  if (target === $('wardrobe') || target.closest('#wardrobe-close')) openWardrobe(false);
});

// --- Full-screen notices

let noticeTimer = null;
let noticeCanClose = false;

/** See notices.js. */
function showNotice({ art, title, strips, text = '', spoken: words, tone, duration }) {
  $('notice-art').replaceChildren(...art);
  $('notice-title').textContent = title;
  $('notice-strips').replaceChildren(...strips, spoken(words));
  $('notice-text').textContent = text;
  $('notice').dataset.tone = tone;
  delete $('notice').dataset.stage;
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

const myCharacter = () => game.roster.get(game.me.id)?.character ?? wanted.character;

const characterOf = (id) => game.roster.get(id)?.character;
const personOf = (id) => game.roster.get(id) ?? { name: 'quelqu’un', character: 'carotte' };

// --- Network

let verdictTimer = null;
let deathTimer = null;
let isCured = false; // by the cold, at the last vote
let version = null; // of the server this page came from

const send = connect({
  hello({ urls, version: current }) {
    version ??= current;
    if (version !== current) return location.reload(); // the server was updated: so must the page
    $('lost').hidden = true;
    const local = ['localhost', '127.0.0.1'].includes(location.hostname);
    $('share').hidden = !local || !urls.length;
    $('address').textContent = urls[0] ?? '';
    if (wanted) send({ t: 'join', ...wanted });
  },
  roster({ phase, players, tv, chief, taken: held }) {
    roomPhase = phase;
    Object.assign(game, { tv, chief, roster: new Map(players.map((p) => [p.id, p])) });
    if (game.me && game.status.meeting) showMeeting();
    const worn = new Set(players.map((p) => p.character));
    // With ten players, there is nothing left for a bot to change into: only those who are in can swap.
    taken = held && (game.me || worn.size < CHARACTERS.length) ? new Set(held) : worn;
    if (game.me) {
      if (!game.roster.has(game.me.id)) return;
      wanted.character = myCharacter(); // the one to ask for again after a lost connection
      return wardrobe.show(wanted.character, taken);
    }
    if (choice && !taken.has(choice)) return choose(choice);
    const free = CHARACTERS.filter((c) => !worn.has(c.id));
    choose(free.length ? free[Math.floor(Math.random() * free.length)].id : null);
  },
  lead(message) {
    game.crew = message;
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
      nightEndsAt: now + (message.night?.left ?? 0),
      contactAt: now + (message.contact?.left ?? 0) - CONTACT_MS,
      readyAt: message.cooldown === null ? Infinity : now + (message.cooldown ?? 0),
      sabotageAt: now + (message.sabotageWait ?? 0),
      warmsAt: message.sabotage?.warms ? now + message.sabotage.warms : null,
      bellAt: now + (message.bell?.wait ?? 0),
      iceUntil: message.ice ? now + message.ice : 0,
      speakAt: now + (message.meeting?.speak?.wait ?? 0),
      restUntil: before.restUntil,
    };
    const { phase, ghost } = message;
    const changed = phase !== before.phase;
    // Our attack went through: it has just started to charge again. Where nobody falls, there is no alarm to avoid.
    if (phase === 'play' && !changed && !MODES[game.status.mode].isSilent && game.status.readyAt > Math.max(now, before.readyAt) + REST_MS) game.status.restUntil = now + REST_MS;
    const seated = phase === 'meeting' || phase === 'verdict';
    if (changed || ghost !== before.ghost || (work.id === BULB && !message.sabotage)) work.close();
    if (!message.sabotage || ghost) game.pushing = null;
    if (changed) {
      toggleMap(false);
      openWardrobe(false);
      hideNotice();
      clearTimeout(deathTimer);
      input.enable(!seated);
      if (phase === 'play') memory.forget({ everything: before.phase === 'lobby' });
    }
    followGerms(before, message, now);
    clearTimeout(verdictTimer);
    if (seated) {
      showMeeting();
    } else meeting.hide();

    if (phase === 'verdict') {
      const { verdict } = message.meeting;
      if (changed) isCured = Boolean(before.sick && !message.sick);
      const wait = message.left - (VERDICT_MS - VOTES_SHOWN_MS);
      verdictTimer = setTimeout(showVerdict, wait, verdict, wait >= 0);
    } else if (phase === 'over') showNotice(resultNotice(message.result, message.mould, myCharacter()));
    else if (phase === 'play' && before.phase === 'lobby') {
      showNotice(roleNotice({ mode: message.mode, character: myCharacter(), mould: message.mould, mates: game.status.mates.map(characterOf).filter(Boolean) }));
    } else if (phase === 'play' && message.mould && !before.mould) {
      const mates = message.mates.filter((id) => id !== message.source).map(personOf);
      showNotice(turnNotice({ character: myCharacter(), source: personOf(message.source), mates }));
    } else if (phase === 'play' && ghost && !before.ghost) deathTimer = setTimeout(() => showNotice(deathNotice(myCharacter())), REVEAL_MS); // they see it happen first
    else if (phase === 'play' && !changed && before.iceUntil && !message.ice) {
      const delivered = message.tasks.find(([id]) => id === ICE)[1];
      if (delivered) {
        hud.toast('Glaçons livrés', object('glacons'), icon('go'), object('moteur'), icon('check'));
        praise(ICE, { x: innerWidth / 2, y: innerHeight / 2 - 30, w: 0, h: 0 });
      } else hud.toast('Tes glaçons ont fondu, il faut en reprendre', object('glacons'), icon('no'));
    } else if (phase === 'play' && !changed) tellSabotage(before, message);
    playChanges(before, message);
  },
  state({ ack, players, bodies, waves = [] }) {
    const { me } = game;
    if (!me) return;
    const seen = players.map(([id, x, y, facing, moving, look, ice]) => ({ id, x, y, facing, moving: Boolean(moving), look, ice }));
    const mine = seen.find((p) => p.id === me.id);
    me.look = mine.look;
    if (mine.look === LOOK.attacking && !game.attackers.has(me.id)) effects.struck();
    me.ice = mine.ice;
    reconcile(ack, { x: mine.x, y: mine.y });
    tracks.update(seen.filter((p) => p !== mine), performance.now());
    game.waves = waves;
    game.bodies = bodies.map(([id, character, x, y]) => ({ id, character, x, y }));
    const attackers = new Set(seen.filter((p) => p.look === LOOK.attacking).map((p) => p.id));
    if (!game.status.ghost && [...attackers].some((id) => id !== me.id && !game.attackers.has(id))) effects.witness();
    game.attackers = attackers;
    if (game.status.phase === 'play' && !game.status.ghost) {
      const others = seen.filter((p) => p !== mine && p.look !== LOOK.ghost).map((p) => ({ ...p, attacking: p.look === LOOK.attacking }));
      memory.look({ me: mine, others, lying: game.bodies });
    }
  },
  lost() {
    if (game.me || wanted) $('lost').hidden = false;
    game.me = null;
    input.enable(false);
    work.close();
    openWardrobe(false);
  },
});

keepStill((scale) => send({ t: 'zoom', scale })); // the dashboard writes it down: we would not be told

const showMeeting = () => meeting.show({ ...game.status, readyAt: game.status.speakAt, myId: game.me.id, tv: game.tv }, game.roster);

/** In the contamination mode, what the server confided to us: whom we have contaminated, or that we are. */
function followGerms(before, { phase, contact, marked = [], sick }, now) {
  const { germs } = game;
  if (phase !== 'play' || before.phase !== 'play') {
    Object.assign(germs, { marked: new Map(marked.map((id) => [id, -Infinity])), done: null, learntAt: null });
    return;
  }
  for (const id of marked) if (!germs.marked.has(id)) germs.marked.set(id, now);
  if (before.contact && !contact) {
    const { id } = before.contact;
    const { name, character } = personOf(id);
    const face = tellPicture(`${character}-idle`);
    if (marked.includes(id)) {
      germs.done = { id, at: now };
      hud.toast(`${name} est contaminé, et n’en sait rien`, face, icon('sick'), icon('check'));
    } else hud.toast(`Trop loin de ${name}, c’est raté`, face, icon('sick'), icon('no'));
  }
  if (sick && !before.sick) {
    germs.learntAt = now;
    const mine = myCharacter();
    hud.toast('Tu es contaminé. Après la prochaine réunion, tu seras moisi.', tellPicture(`${mine}-idle`), icon('sick'), icon('go'), tellPicture(`${mine}-mould`));
  }
}

// --- What is worth more than a drawing: see effects/phone.js

const tileOf = (id) => $('todo').children[game.status.tasks.findIndex(([task]) => task === id)];

/** The gesture is right. The same for a mould, whose task does not count: nothing on the screen tells. */
function praise(id, from) {
  const isLast = game.status.tasks.every(([task, done]) => done || task === id);
  effects.taskDone({ from, tile: () => tileOf(id), isLast });
  if (!CHOSEN.task) return;
  game.landing = id;
  setTimeout(() => (game.landing = null), 2200); // once everything has landed
}

function showVerdict(verdict, isOnTime) {
  showNotice(verdictNotice(verdict, verdict.ejected === game.me?.id, isCured));
  if (!isOnTime || !CHOSEN.verdict || verdict.ejected === null) return;
  // The answer only comes once they have fallen, as on the TV.
  $('notice').dataset.stage = 'wait';
  verdictTimer = setTimeout(() => {
    effects.thud();
    verdictTimer = setTimeout(() => {
      $('notice').dataset.stage = 'told';
      effects.answer(verdict.isFrozen ? verdict.wasSource : verdict.wasMould);
    }, (TELLS_S - LANDS_S) * 1000);
  }, LANDS_S * 1000);
}

/** Nothing for a page opened in the middle of a round: it does not catch up on what it missed. */
function playChanges(before, message) {
  const { phase, sabotage, ghost, mould, result } = message;
  const isPlay = phase === 'play';
  document.body.toggleAttribute('data-ghost', isPlay && ghost && CHOSEN.bitten);
  if (phase !== before.phase) {
    if (phase === 'lobby' || isPlay) effects.clear();
    if (phase === 'meeting' && before.phase === 'play') {
      const { body, caller } = message.meeting;
      effects.clear();
      effects.meeting(body ? 'body' : caller ? 'bell' : 'night', body?.character);
    } else if (phase === 'over' && before.phase !== 'lobby') {
      effects.clear();
      effects.over({ winner: result.winner, isWon: (result.winner === 'mould') === mould });
    }
    return;
  }
  if (!isPlay) return;
  if (ghost && !before.ghost) effects.bitten(myCharacter());
  const [was, is] = [before.sabotage?.kind, sabotage?.kind];
  if (was === is) return;
  if (is) is === 'light' ? effects.lightOut() : effects.doorOpen();
  else was === 'light' ? effects.lightBack() : effects.doorShut();
}

/** What has just been repaired, or undone by the open door. The alarm itself is in hud.js. */
function tellSabotage(before, { sabotage, tasks }) {
  const wasDone = new Set(before.tasks.filter(([, done]) => done).map(([id]) => id));
  const undone = tasks.find(([id, done]) => !done && wasDone.has(id));
  if (undone) {
    const { title, stops } = TASKS[undone[0]];
    effects.undone(tileOf(undone[0]));
    hud.toast(`Le frigo se réchauffe. À refaire : ${title.toLowerCase()}`, object('haute'), icon('go'), object(stops[0].at), icon('no'));
  } else if (!sabotage && before.sabotage) {
    const isDoor = before.sabotage.kind === 'door';
    hud.toast(isDoor ? 'La porte est refermée' : 'La lumière est revenue', object(isDoor ? 'haute' : BULB), icon('check'));
  }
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

const REQUESTS = { bite: 'kill', alarm: 'report', wave: 'wave' };
function meet() {
  const { person } = game;
  if (person && REQUESTS[person.does] && hud.isSettled(performance.now())) send({ t: REQUESTS[person.does], id: person.id });
}
function use() {
  if (!game.thing) return;
  const { kind, id } = game.thing;
  if (kind === 'bell') send({ t: 'bell' });
  else if (kind === 'fix') {
    if (id === BULB) work.start(id);
    else if (game.pushing !== id) {
      input.release();
      game.pushing = id;
      send({ t: 'fix', id });
    }
  } else if (id === ICE) send({ t: game.status.iceUntil ? 'done' : 'work', id });
  else work.start(id);
}

addEventListener('keydown', (event) => {
  if (!game.me || event.repeat) return;
  if (event.code === 'Space' && !(event.target instanceof HTMLButtonElement)) {
    event.preventDefault();
    meet();
  }
  if (event.code === 'KeyE') work.open ? work.close() : use();
  // The letter printed on the key: M sits elsewhere on AZERTY keyboards.
  if (event.key.toLowerCase() === 'm') toggleMap();
  if (event.key === 'Escape') {
    toggleMap(false);
    work.close();
    openWardrobe(false);
  }
});

// --- Game loop

function tick() {
  const { me } = game;
  const { x, y } = game.status.frozen ? { x: 0, y: 0 } : input.read();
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

/** Where to go now: a handle nobody holds, or the bulb; then the motor before the ice melts; else the nearest task. */
function nextStop(repairs, tasks) {
  if (game.pushing) return undefined;
  const { position } = game.me;
  const gap = (p) => Math.hypot(p.x - position.x, p.y - position.y);
  let places = tasks;
  if (repairs.length) places = repairs.filter((p) => !p.held);
  else if (game.status.iceUntil) places = tasks.filter(({ id }) => id === ICE);
  return places.toSorted((a, b) => gap(a) - gap(b))[0];
}

/** What goes from us to whoever we stay close to: {to: their id, u, after}, or null. See characters/moments.js. */
function spreadAt(now) {
  const { status: { contact, contactAt }, germs: { done } } = game;
  if (contact) return { to: contact.id, u: Math.min(1, Math.max(0, (now - contactAt) / CONTACT_MS)), after: 0 };
  return done && now - done.at < SPREAD_ENDS_MS ? { to: done.id, u: 1, after: (now - done.at) / 1000 } : null;
}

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
    const others = players.filter((p) => !p.leaving);
    game.person = findPerson({ me: me.position, status, players: others, bodies: game.bodies, now });
    game.thing = findThing(me.position, status);
    if (game.roster.has(me.id)) {
      players.push({ ...game.roster.get(me.id), ...camera, facing: me.facing, moving: me.moving, look: me.look, ice: me.ice, alpha: 1, self: true });
    }
    if (status.phase === 'meeting') meeting.clock(status.endsAt - now);
    work.frame(elapsed / 1000);
  }
  const repairs = repairsLeft(status);
  const tasks = tasksLeft(status);
  const view = { ...game, now, players, character: me && myCharacter(), next: me && nextStop(repairs, tasks) };
  if (me) hud.update(view);
  const { germs } = game;
  for (const p of players) {
    if (germs.marked.has(p.id)) p.marked = (now - germs.marked.get(p.id)) / 1000;
    if (p.self && germs.learntAt && now - germs.learntAt < LEARN * 1000) p.learning = (now - germs.learntAt) / 1000;
  }
  const limited = me && status.phase === 'play' && !status.ghost;
  const dark = status.sabotage?.kind === 'light' && !effects.isStillLit(now);
  effects.warm(status.phase === 'play' && status.sabotage?.kind === 'door' ? (status.warmsAt === null ? 0 : 1 - Math.max(0, status.warmsAt - now) / DOOR_WARMS_MS) : null);
  const healthySight = dark ? VISION.dark : VISION.healthy;
  const markers = [...tasks, ...repairs.map((place) => ({ ...place, urgent: true }))];
  const toScreen = renderer.draw({
    players,
    bodies: game.bodies,
    markers: markers.map((marker) => ({ ...marker, near: marker.id === game.thing?.id })),
    camera,
    radius: effects.sight(limited ? (status.mould ? VISION.mould : healthySight) : null, now),
    targetId: ['bite', 'stay'].includes(game.person?.does) ? game.person.id : null,
    spread: me && spreadAt(now),
    reportId: game.person?.does === 'alarm' ? game.person.id : null,
    stick: input.stick,
    reach: input.fullPush,
    overview: game.overview && me ? hud.freeSpace() : null,
    dark: dark || DARK,
    temperature: degrees(status.temperature ?? WARM),
    now,
  });
  if (me) hud.follow(view, toScreen);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
