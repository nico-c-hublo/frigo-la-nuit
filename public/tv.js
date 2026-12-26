// The screen for the whole room: how to come in, the fridge from the outside while a round is on, the meetings,
// then the film. It is only told what everyone may know, moulds included; the film comes once the round is over.
import { awaited } from '/shared/lobby.js';
import { shortName } from '/shared/map.js';
import { MODES } from '/shared/modes.js';
import { COLD, DOOR_WARMS_MS, MIN_PLAYERS, WARM } from '/shared/rules.js';
import { PLACES, SABOTAGES } from '/shared/sabotage.js';
import { binOf, freezerOf } from './characters/ejection.js';
import { CHOSEN } from './effects/chosen.js';
import { isCalm } from './effects/stage.js';
import { LANDS_S, TELLS_S } from './effects/timing.js';
import { createTvEffects } from './effects/tv.js';
import { icon } from './icons.js';
import { createInvitation } from './invitation.js';
import { connect } from './net.js';
import { object } from './pictograms.js';
import { createPlayer } from './sounds/player.js';
import { createStamps, loadImages } from './stamps.js';
import { degrees, names, picture, tellResult, tellVerdict } from './tell.js';
import { createEars } from './tv/ears.js';
import { createFilm } from './tv/film.js';
import { createLead } from './tv/lead.js';
import { createMeeting } from './tv/meeting.js';
import { createPad } from './tv/pad.js';

const RESULT_SHOWN_MS = CHOSEN.ending ? 7500 : 6000; // then the film
const NAMED = 3; // beyond, those we wait for are only counted
const STORY = 7; // events that fit beside the map
const SURE_MS = 4000; // to confirm that the round is to be stopped

const $ = (id) => document.getElementById(id);
const setText = (node, text) => node.textContent !== text && (node.textContent = text);

const invitation = createInvitation();
const meeting = createMeeting();
const player = createPlayer({ onChange: soundChanged });
const ears = createEars(player);
const effects = createTvEffects({ onNoise: ears.kitchen });
const lead = createLead({ send: (message) => send(message), onFilm: playFilm });
let overview = { phase: 'lobby', mode: 'classic', sabotage: null };
let roster = [];
let chief = null; // id of the first player
let version = null; // of the server this page came from
let endsAt = 0; // of the meeting
let nightEndsAt = 0; // in the contamination mode
let warmsAt = null; // when the open door undoes a task
let reel = null; // the last film received
let filmTimer = null; // set while the result is shown
let verdictTimer = null; // until the answer
let cast = []; // characters of the round, who stay in the picture if they leave before the end

// --- Which screen

const SCREENS = { lobby: 'tv-lobby', play: 'tv-play', meeting: 'tv-meeting', notice: 'tv-notice', film: 'tv-film' };

function show(name) {
  document.body.dataset.screen = name;
  for (const [screen, id] of Object.entries(SCREENS)) {
    if (screen !== name) $(id).hidden = true;
    else if (screen !== 'meeting') $(id).hidden = false; // tv/meeting.js opens its own, once it is filled
  }
  $('tv-skip').hidden = name !== 'film';
  $('tv-replay').hidden = name !== 'lobby' || !reel;
}

function showNotice({ art, title, text, tone }) {
  $('tv-notice-art').replaceChildren(...art);
  $('tv-notice-title').textContent = title;
  $('tv-notice-text').textContent = text;
  $('tv-notice').dataset.tone = tone;
  delete $('tv-notice').dataset.stage;
  show('notice');
}

// --- The film

const film = createFilm({
  canvas: $('tv-map'),
  stamp: createStamps(await loadImages()),
  onTell({ text, tone, faces, kind }) {
    ears.film(kind);
    const item = document.createElement('li');
    item.dataset.tone = tone;
    item.append(...faces.filter(Boolean).map((name) => picture(name)), text);
    $('tv-story').append(item);
    while ($('tv-story').children.length > STORY) $('tv-story').firstChild.remove();
  },
  onHalt(told) {
    $('tv-card').hidden = !told;
    if (!told) return;
    $('tv-card').replaceChildren(
      ...told.map(({ text, tone, faces }) => {
        const line = document.createElement('p');
        line.dataset.tone = tone;
        line.append(...faces.filter(Boolean).map((name) => picture(name)), text);
        return line;
      }),
    );
  },
  onEnd: () => (filmTimer = setTimeout(leaveFilm, 2500)),
});

function playFilm() {
  clearTimeout(filmTimer);
  filmTimer = null;
  if (!reel) return leaveFilm();
  const moulds = reel.players.filter((p) => p.mould);
  const isSpreading = reel.mode === 'contamination';
  $('tv-story').replaceChildren();
  $('tv-card').hidden = true;
  $('tv-cast').replaceChildren(
    ...moulds.map((p) => picture(`${p.character}-mould`)),
    `${isSpreading ? 'La souche' : moulds.length > 1 ? 'Les moisis' : 'Le moisi'} : ${names(moulds.map((p) => p.name))}`,
  );
  show('film');
  film.play(reel);
}

function leaveFilm() {
  clearTimeout(filmTimer);
  filmTimer = null;
  film.stop();
  if (overview.phase === 'lobby' || overview.phase === 'over') show('lobby');
}
const isFilmOn = () => filmTimer !== null || film.isRunning;

// --- What the server says

function changePhase(before) {
  const { phase } = overview;
  // A new round does not wait for the end of the film of the last one.
  if (phase !== 'over' && phase !== 'lobby') {
    clearTimeout(filmTimer);
    filmTimer = null;
    film.stop();
  }
  if (phase !== 'verdict') meeting.hide();
  clearTimeout(verdictTimer);
  effects.leave();
  if (phase === 'lobby') effects.clear();
  if (phase === 'play') {
    const isNew = before !== 'verdict' && before !== null;
    if (isNew || !cast.length) cast = roster.map((p) => p.character);
    show('play');
    effects.play({ characters: cast, isNew });
  } else if (phase === 'meeting' || (phase === 'verdict' && before !== 'meeting')) show('meeting');
  else if (phase === 'over') {
    const { winner, moulds } = overview.result;
    const isParty = CHOSEN.ending && !isCalm();
    showNotice({ art: isParty ? [] : moulds.map((m) => picture(`${m.character}-mould`)), ...tellResult(overview.result) });
    if (isParty) {
      $('tv-notice').dataset.stage = 'end';
      const unmasked = moulds.map((m) => m.character);
      effects.finale({ isSaved: winner !== 'mould', healthy: cast.filter((c) => !unmasked.includes(c)), moulds: unmasked, lasts: RESULT_SHOWN_MS / 1000 + 0.3 });
    }
    filmTimer = setTimeout(playFilm, RESULT_SHOWN_MS);
  } else if (phase === 'lobby' && !isFilmOn()) show('lobby');
}

function showVerdict(verdict, isLate) {
  if (!isLate) ears.verdict(verdict);
  const scene = verdict.isFrozen ? freezerOf : binOf;
  showNotice({ art: verdict.ejected === null ? [] : [scene(verdict.character)], ...tellVerdict(verdict) });
  if (isLate || !CHOSEN.verdict || verdict.ejected === null) return;
  // The answer only comes once they have fallen, with its sound.
  $('tv-notice').dataset.stage = 'wait';
  verdictTimer = setTimeout(() => {
    effects.thud();
    verdictTimer = setTimeout(() => {
      $('tv-notice').dataset.stage = 'told';
      effects.answer(verdict.isFrozen ? verdict.wasSource : verdict.wasMould);
    }, (TELLS_S - LANDS_S) * 1000);
  }, LANDS_S * 1000);
}

let losses = 0;
/** How many are known to be gone: as told at the last meeting, and never before. */
function lossOf({ phase, meeting: told }) {
  if (phase === 'lobby') losses = 0;
  else if (told) losses = told.dead.length + (told.verdict && told.verdict.ejected !== null && !told.verdict.isFrozen ? 1 : 0);
  return losses;
}
const tellMeetingOf = ({ meeting: { body, caller } }) => effects.meeting({ kind: body ? 'body' : caller ? 'bell' : 'night', character: body?.character });

function refresh() {
  const { phase, mode, night, sabotage, moulds, unseen } = overview;
  if (phase === 'meeting' || phase === 'verdict') {
    if (document.body.dataset.screen === 'meeting') {
      meeting.show(overview, roster, { onVote: ears.vote, onVerdict: (isLate) => showVerdict(overview.meeting.verdict, isLate) });
    }
  }
  if (night) {
    setText($('tv-play-text'), `Une souche contamine ceux qui restent près d’elle, et ils finissent par contaminer aussi. C’est elle qu’il faut envoyer au congélateur. Sinon, refroidissez le frigo : ${COLD} °C au matin. La température est relevée à chaque réunion.`);
  } else {
    setText($('tv-play-title'), `Objectif : ${COLD} °C`);
    setText($('tv-play-text'), `${moulds > 1 ? `${moulds} moisis se cachent` : 'Un moisi se cache'} parmi vous. ${unseen ? 'Pas d’attaque devant témoin ! ' : ''}La température est relevée à chaque réunion.`);
  }
  $('tv-alarm').hidden = !sabotage;
  if (sabotage) {
    const { alarm, places } = SABOTAGES[sabotage.kind];
    setText($('tv-alarm').querySelector('h2'), alarm);
    const key = `${sabotage.kind} ${sabotage.held}`;
    if ($('tv-alarm').dataset.key !== key) {
      $('tv-alarm').dataset.key = key;
      $('tv-alarm').dataset.kind = sabotage.kind;
      $('tv-alarm').querySelector('.sign').replaceChildren(object(sabotage.kind === 'door' ? 'haute' : 'ampoule'));
      $('tv-alarm').querySelector('ul').replaceChildren(
        ...places.map((place) => {
          const item = document.createElement('li');
          const isHeld = sabotage.held.includes(place);
          item.toggleAttribute('data-held', isHeld);
          item.textContent = `${PLACES[place].title} : ${isHeld ? 'tenue' : shortName(PLACES[place].room).toLowerCase()}`;
          return item;
        }),
      );
    }
  }
  const rule = MODES[mode]?.isSilent ? mode : `unseen ${unseen}`;
  if ($('tv-rule').dataset.rule !== rule) {
    $('tv-rule').dataset.rule = rule;
    const jaws = icon('bite');
    if (unseen) jaws.append(icon('never', 'over'));
    $('tv-rule').replaceChildren(
      ...(rule === mode
        ? [icon('sick'), Object.assign(document.createElement('span'), { textContent: MODES[mode].told })]
        : [icon('eye'), icon('go'), jaws, unseen ? 'Les moisis n’attaquent pas devant témoin.' : 'Les moisis attaquent même devant témoin.']),
    );
  }
  const missing = Math.max(0, MIN_PLAYERS - roster.length);
  const late = awaited(roster, chief).map((p) => p.name);
  const starter = roster.find((p) => p.id === chief)?.name;
  setText(
    $('tv-ready'),
    missing ? `Encore ${missing} joueur${missing > 1 ? 's' : ''} pour commencer.`
      : late.length ? `On attend ${late.length > NAMED ? `encore ${late.length} joueurs` : names(late)} : touchez « Prêt » sur le téléphone.`
      : `Tout est prêt ! ${lead.isOn ? 'Lancez la partie' : `${starter ?? 'Le premier joueur'} peut lancer la partie`}.`,
  );
  lead.refresh({ mode, unseen, canStart: !missing && !late.length, hasFilm: Boolean(reel) });
}

function tick() {
  const now = performance.now();
  const { phase } = overview;
  ears.tick({ warms: overview.sabotage && warmsAt !== null ? warmsAt - now : null, left: phase === 'meeting' ? endsAt - now : phase === 'play' && overview.night ? nightEndsAt - now : null });
  if (phase === 'play' && overview.night) {
    const { number, of } = overview.night;
    setText($('tv-play-title'), `Nuit ${number} sur ${of} : ${Math.max(0, Math.ceil((nightEndsAt - now) / 1000))} s`);
  }
  setText($('tv-clock'), phase === 'meeting' ? `${Math.max(0, Math.ceil((endsAt - now) / 1000))} s` : '');
  const warning = overview.sabotage && warmsAt !== null ? `Mission perdue dans ${Math.max(0, Math.ceil((warmsAt - now) / 1000))} s` : '';
  setText($('tv-alarm').querySelector('p'), warning);
  $('tv-progress').firstElementChild.style.width = `${100 * film.share}%`;
  $('tv-alarm').style.setProperty('--left', warmsAt === null ? 0 : Math.max(0, warmsAt - now) / DOOR_WARMS_MS);
  effects.tick(overview.sabotage && warmsAt !== null ? 1 - Math.max(0, warmsAt - now) / DOOR_WARMS_MS : null);
  const time = new Date();
  // Between two rounds the fridge only tells the time.
  setText($('display'), overview.temperature === undefined ? time.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : degrees(overview.temperature));
  const turn = (id, degreesTurned) => $(id).setAttribute('transform', `rotate(${degreesTurned} 1270 170)`);
  turn('minutes', time.getMinutes() * 6);
  turn('hours', (time.getHours() % 12) * 30 + time.getMinutes() / 2);
}
setInterval(tick, 200);

const send = connect({
  hello({ urls, version: running }) {
    version ??= running;
    if (version !== running) return location.reload(); // the server was updated: so must the page
    $('lost').hidden = true;
    invitation.setUrls(urls);
    send({ t: 'watch' });
  },
  roster(message) {
    ({ players: roster, chief } = message);
    ears.roster(message);
    invitation.showPlayers(message);
    refresh();
  },
  overview(message) {
    const { phase: before, sabotage: was, isKnown } = overview;
    const wasWarming = warmsAt;
    overview = { ...message, isKnown: true };
    endsAt = performance.now() + message.left;
    nightEndsAt = performance.now() + (message.night?.left ?? 0);
    warmsAt = message.sabotage?.warms != null ? performance.now() + message.sabotage.warms : null;
    ears.overview(message);
    effects.know({ cold: message.temperature === undefined ? 0 : (WARM - message.temperature) / (WARM - COLD), loss: lossOf(message) });
    if (message.phase !== before) changePhase(isKnown ? before : null);
    if (message.phase === 'meeting' && before === 'play') tellMeetingOf(message);
    effects.sabotage(was?.kind ?? null, message.sabotage?.kind ?? null, !isKnown || message.phase !== before);
    if (was?.kind === 'door' && message.sabotage?.kind === 'door' && wasWarming !== null && (warmsAt === null || warmsAt > wasWarming + 5000)) effects.undone();
    refresh();
    tick();
  },
  film(message) {
    reel = message;
  },
  puff: () => CHOSEN.puffs && effects.puff(),
  lead(message) {
    lead.allow(message);
    refresh();
  },
  lost() {
    $('lost').hidden = false;
    lead.allow(null);
    ears.forget();
  },
});

// --- The sound

const MUTED = 'frigo-tv-muet'; // remembered by this computer
const SOUND = { locked: 'Activer le son', on: 'Couper le son', muted: 'Remettre le son' };
let isMuted = false;
try {
  isMuted = localStorage.getItem(MUTED) === 'oui';
} catch {} // no storage: the sound is on

/** 'locked': the browser refuses any sound until someone has touched the page. The button then stays in sight. */
const soundState = () => (isMuted ? 'muted' : player.isOpen ? 'on' : 'locked');
function showSound() {
  document.body.dataset.sound = soundState();
  setText($('tv-sound'), SOUND[soundState()]);
}
function soundChanged() {
  showSound();
  if (player.isOpen) ears.wake();
}
function toggleSound() {
  isMuted = !isMuted;
  player.mute(isMuted);
  try {
    localStorage.setItem(MUTED, isMuted ? 'oui' : 'non');
  } catch {}
  showSound();
}
player.mute(isMuted);
showSound();
// Any click or key will do, and must not cut the sound it has just allowed.
$('tv-sound').addEventListener('click', () => soundState() !== 'locked' && toggleSound());
document.addEventListener('click', () => player.isOpen || player.open());
document.addEventListener('keydown', (event) => {
  if (event.key.toLowerCase() === 'm' && !event.repeat && soundState() !== 'locked') toggleSound();
  if (!player.isOpen && event.target !== $('tv-sound')) player.open(); // on the button, a click follows
});

// --- The controller, or the keyboard

const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'ok', Escape: 'quit', s: 'start' };
let sureUntil = 0;

function act(word) {
  if (!lead.isOn) return;
  const { screen } = document.body.dataset;
  if (word === 'quit') leave();
  else if (screen === 'lobby') lead.act(word);
  else if (screen === 'film' && ['ok', 'back', 'start'].includes(word)) leaveFilm();
}

/** Between two rounds, leaving is immediate. During one, everybody is playing: it has to be asked twice. */
function leave() {
  if (!lead.canQuit) return;
  const now = performance.now();
  if (overview.phase === 'lobby' || overview.phase === 'over' || now < sureUntil) return send({ t: 'quit' });
  sureUntil = now + SURE_MS;
  $('tv-leave').hidden = false;
  setTimeout(() => ($('tv-leave').hidden = performance.now() >= sureUntil), SURE_MS);
}

const look = createPad((word) => {
  document.body.dataset.by = 'pad';
  act(word);
});
(function lookAgain(now) {
  look(navigator.getGamepads?.() ?? [], now);
  requestAnimationFrame(lookAgain);
})(performance.now());

document.addEventListener('keydown', (event) => {
  let word = KEYS[event.key.length > 1 ? event.key : event.key.toLowerCase()];
  if (!word || !lead.isOn || event.ctrlKey || event.metaKey || event.altKey) return;
  if (word === 'ok' && event.target.closest('button') && !event.target.closest('#lead')) return; // it is for that button
  if (word === 'quit' && document.body.dataset.screen === 'film') word = 'back';
  event.preventDefault(); // or Enter would press the chosen line twice
  document.body.dataset.by = 'keyboard';
  if (!event.repeat || ['left', 'right'].includes(word)) act(word);
});

// --- The computer behind the TV

$('tv-replay').addEventListener('click', playFilm);
$('tv-skip').addEventListener('click', leaveFilm);
$('tv-full').addEventListener('click', () => document.documentElement.requestFullscreen?.().catch(() => {}));
document.addEventListener('fullscreenchange', () => ($('tv-full').hidden = Boolean(document.fullscreenElement)));

let mouseTimer;
document.addEventListener('pointermove', () => {
  document.body.dataset.mouse = '';
  clearTimeout(mouseTimer);
  mouseTimer = setTimeout(() => delete document.body.dataset.mouse, 3000);
});

/** A TV that goes to sleep in the middle of a round would spoil it. Browsers allow this on this computer only. */
const stayAwake = () => document.visibilityState === 'visible' && navigator.wakeLock?.request('screen').catch(() => {});
document.addEventListener('visibilitychange', stayAwake);
stayAwake();
