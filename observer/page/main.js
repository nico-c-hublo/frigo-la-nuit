import { COLD, WARM } from '/shared/rules.js';
import { createJournal, picture } from './journal.js';
import { createStamps, loadImages } from '/stamps.js';
import { createMap } from './map.js';
import { createCards } from './players.js';
import { Recording } from './recording.js';
import { createTimeline } from './timeline.js';
import { clock, plural, portrait } from './words.js';

const $ = (id) => document.getElementById(id);
const setText = (node, text) => node.textContent !== text && (node.textContent = text);
const RETRY_MS = 1000;
const PANELS_MS = 150; // cards and journal need not follow every frame
const SPEEDS = [1, 2, 4, 8];
const SHAPES = { play: 'M7 4l13 8-13 8z', pause: 'M7 4v16M17 4v16' };
const STRONG = new Set(['start', 'sabotage', 'kill', 'report', 'bell', 'verdict', 'end']); // the moments worth jumping to

let live = new Recording(); // what the server is recording now
let watched = live; // what the page shows: the same, or an old round
let following = true; // the present, as opposed to a moment of the past
let playing = true;
let speed = 1;
let cursor = 0;
let selected = null;
let rounds = [];
let lastFrameAt = 0; // on the page's clock
const layers = { bubbles: true, trails: true, paths: false, heat: false };
const sources = new Set(['game', 'bot', 'server']);

const stamp = createStamps(await loadImages());
const select = (id) => (selected = id === selected ? null : id);
const map = createMap($('map'), stamp, select);
const cards = createCards($('cards'), select);
const journal = createJournal($('entries'), seek);
const timeline = createTimeline($('lanes'), $('tip'), stamp, { onSeek: seek, onSelect: select });

// --- From the server

let version = null;
const HANDLERS = {
  hello(message) {
    if (version && version !== message.version) location.reload();
    version = message.version;
  },
  rounds(message) {
    rounds = message.rounds;
    showRounds();
  },
  begin(message) {
    live = new Recording();
    live.apply(message);
    if (following) watch(live);
  },
};

function connect() {
  const socket = new WebSocket(`ws://${location.host}`);
  socket.onopen = () => ($('lost').hidden = true);
  socket.onmessage = ({ data }) => {
    for (const line of data.split('\n')) {
      const message = JSON.parse(line);
      if (HANDLERS[message.t]) HANDLERS[message.t](message);
      else live.apply(message);
      if (message.t === 'frame') lastFrameAt = performance.now();
    }
  };
  socket.onclose = () => {
    $('lost').hidden = false;
    setTimeout(connect, RETRY_MS);
  };
}

// --- Moving through time

function watch(recording) {
  watched = recording;
  if (!recording.players.has(selected)) selected = null;
  showRounds();
}

function seek(at) {
  following = false;
  cursor = Math.max(watched.start, Math.min(watched.end, at));
}

function goLive() {
  following = true;
  playing = true;
  watch(live);
}

async function openRound(id) {
  if (id === live.id) return goLive();
  const response = await fetch(`/rounds/${id}`);
  if (!response.ok) return;
  following = false;
  playing = true;
  cursor = 0;
  watch(Recording.from(await response.text()));
}

function jump(direction) {
  const moments = watched.events.filter((e) => STRONG.has(e.kind)).map((e) => e.at);
  const goal = direction > 0 ? moments.find((at) => at > cursor + 50) : moments.findLast((at) => at < cursor - 1200);
  if (goal !== undefined) seek(goal);
  else if (direction < 0) seek(watched.start);
}

function togglePlay() {
  if (following) {
    following = false;
    playing = false;
  } else if (!playing && cursor >= watched.end) {
    seek(watched.start);
    playing = true;
  } else playing = !playing;
}

$('live').addEventListener('click', goLive);
$('play').addEventListener('click', togglePlay);
$('previous').addEventListener('click', () => jump(-1));
$('next').addEventListener('click', () => jump(1));
$('speed').addEventListener('click', () => {
  speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
});
addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const act = { ArrowLeft: () => jump(-1), ArrowRight: () => jump(1), Escape: goLive, ' ': togglePlay }[event.key];
  if (!act || (event.key === ' ' && event.target.closest('button'))) return;
  event.preventDefault();
  act();
});

// --- Choices

for (const button of document.querySelectorAll('[data-layer]')) {
  button.addEventListener('click', () => {
    const on = (layers[button.dataset.layer] = !layers[button.dataset.layer]);
    button.setAttribute('aria-pressed', on);
  });
}
for (const button of document.querySelectorAll('[data-source]')) {
  if (button.tagName !== 'BUTTON') continue;
  button.addEventListener('click', () => {
    const { source } = button.dataset;
    if (!sources.delete(source)) sources.add(source);
    button.setAttribute('aria-pressed', sources.has(source));
  });
}
$('only').addEventListener('click', () => (selected = null));

// --- Header and rounds

const degrees = (value) => `${value.toFixed(1).replace('.', ',').replace(',0', '')} °C`;
const PHASES = { lobby: 'Salon', play: 'En jeu', meeting: 'Réunion', verdict: 'Verdict', over: 'Partie finie' };

function showHeader(state) {
  setText($('phase-name'), state ? PHASES[state.phase] : 'En attente');
  const counting = state && ['meeting', 'verdict', 'over'].includes(state.phase);
  setText($('phase-clock'), !state || state.phase === 'lobby' ? '' : counting ? `encore ${Math.ceil(state.left / 1000)} s` : clock(state.at));
  $('thermometer').hidden = $('balance').hidden = !state || state.phase === 'lobby';
  if (!state || state.phase === 'lobby') return;

  const share = (temperature) => `${((WARM - temperature) / (WARM - COLD)) * 100}%`;
  setText($('real'), degrees(state.temperature));
  setText($('shown'), state.shown === state.temperature ? 'connue des joueurs' : `les joueurs croient ${degrees(state.shown)}`);
  $('gauge-bar').style.width = share(state.temperature);
  $('gauge-shown').style.left = share(state.shown);
  $('gauge').setAttribute('aria-label', `${degrees(state.temperature)}, de ${WARM} à ${COLD} °C`);

  const camps = [...state.players].sort((a, b) => a.mould - b.mould || a.ghost - b.ghost);
  const key = camps.map((p) => `${p.id}${p.ghost}${p.mould}`).join();
  if ($('camps').dataset.key !== key) {
    $('camps').dataset.key = key;
    const firstMould = camps.find((p) => p.mould);
    $('camps').replaceChildren(
      ...camps.map((p) => {
        const image = Object.assign(picture(portrait(p, p.mould ? 'mould' : 'idle')), { title: p.name });
        image.toggleAttribute('data-dead', p.ghost);
        image.toggleAttribute('data-first-mould', p === firstMould);
        return image;
      }),
    );
  }
  const margin = state.healthy - state.moulds;
  setText($('margin'), state.mode === 'contamination' ? '' : state.moulds && margin > 0 ? `Encore ${plural(margin, 'perte')} chez les sains et les moisis gagnent` : '');
}

function showRounds() {
  const finished = rounds.filter((r) => r.winner);
  const healthy = finished.filter((r) => r.winner === 'healthy').length;
  const average = (of) => finished.reduce((sum, r) => sum + of(r), 0) / finished.length;
  $('stats').hidden = !finished.length;
  if (finished.length) {
    const text = document.createElement('span');
    const strong = (value) => Object.assign(document.createElement('b'), { textContent: value });
    text.append('Sains ', strong(healthy), ', moisis ', strong(finished.length - healthy), ` sur ${plural(finished.length, 'partie')}`);
    const bar = Object.assign(document.createElement('div'), { className: 'share' });
    for (const count of [healthy, finished.length - healthy]) {
      const part = document.createElement('i');
      part.style.flex = count;
      part.hidden = !count;
      bar.append(part);
    }
    $('stats').title = `En moyenne : ${clock(average((r) => r.duration))}, ${average((r) => r.kills).toFixed(1).replace('.', ',')} éliminations, ${average((r) => r.meetings).toFixed(1).replace('.', ',')} réunions`;
    $('stats').replaceChildren(text, bar);
  }

  $('rounds').replaceChildren(
    ...rounds.toReversed().map((round) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-pressed', round.id === watched.id);
      const [day, time] = round.id.split('_');
      const result = { mould: 'les moisis ont gagné', healthy: 'les sains ont gagné' }[round.winner] ?? 'interrompue';
      button.title = `Partie du ${day.split('-').reverse().slice(0, 2).join('/')} à ${time.slice(0, 5).replace('-', ':')}, ${result}. ${round.reason} ${plural(round.players, 'joueur')}, ${round.mode === 'contamination' ? plural(round.infections, 'contamination') : plural(round.kills, 'élimination')}, ${plural(round.meetings, 'réunion')}.`;
      if (round.winner === 'mould') button.append(picture(`${round.moulds[0]}-mould`));
      else if (round.winner) button.append(picture('decor/thermostat'));
      button.append(round.winner ? clock(round.duration) : 'Interrompue');
      button.addEventListener('click', () => openRound(round.id));
      return button;
    }),
  );
}

// --- Every frame

let previous = performance.now();
let panelsAt = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = now - previous;
  previous = now;
  // Live, stay a little behind the last frame received, or movements would be jerky.
  if (following) cursor = Math.max(watched.start, watched.end + Math.min(200, now - lastFrameAt) - 200);
  else if (playing) cursor = Math.min(watched.end, cursor + elapsed * speed);
  const state = watched.stateAt(cursor);
  if (!state && watched.kind === 'round') return; // it has just begun: its first frame is on its way
  map.draw(state, watched, { selected, layers, now });
  timeline.draw(watched, cursor, selected);

  if (now - panelsAt > PANELS_MS) {
    panelsAt = now;
    showHeader(state);
    cards.show(state, watched.players, selected);
    journal.show(watched, following ? Infinity : cursor, sources, selected);
    $('live').setAttribute('aria-pressed', following);
    const running = following || (playing && cursor < watched.end);
    $('play-shape').setAttribute('d', running ? SHAPES.pause : SHAPES.play);
    $('play').setAttribute('aria-label', running ? 'Pause' : 'Lecture');
    setText($('speed'), `× ${speed}`);
    $('only').hidden = selected === null;
    setText($('only'), `Seulement ${watched.players.get(selected)?.name ?? ''} ✕`);
    $('empty').hidden = !state || state.players.length > 0 || !following;
    $('map-note').hidden = !layers.heat;
  }
}

$('map-note').append('Peu', document.createElement('i'), 'beaucoup de passages depuis le début de la partie');
const gamePort = Number(location.port) - 1;
setText($('command'), `npm run bots -- 7${gamePort === 3000 ? '' : ` ws://localhost:${gamePort}`} --auto`);
connect();
requestAnimationFrame(frame);
