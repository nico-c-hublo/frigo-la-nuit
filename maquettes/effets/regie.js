// The page around the two screens: buttons, choices, and what the user takes away.
import { BUTTONS, EFFECTS, GROUPS, SETTLED, WHERE } from './effets.js';
import { createScenes } from './scenes.js';

const LEVELS = { soft: 0.55, normal: 1, strong: 1.5 };
const LEVEL_NAMES = { soft: 'douce', normal: 'normale', strong: 'forte' };
const ANSWERS = { keep: 'C’est bon', change: 'À retoucher', without: 'Sans' };
const STORE = 'frigo-effets-tour-2';
const PHONE = { w: 390, h: 780 };

const $ = (id) => document.getElementById(id);
const make = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const frames = { tv: $('tv').querySelector('iframe'), phone: $('phone').querySelector('iframe') };
const post = (page) => (message) => frames[page].contentWindow?.postMessage(message, '*');
const [tv, phone] = [post('tv'), post('phone')];

// --- What is chosen

// Nothing is answered beforehand: a line left alone says so.
const state = { level: 'soft', answers: {}, notes: {} };
try {
  const kept = JSON.parse(localStorage.getItem(STORE));
  if (kept) Object.assign(state, { level: kept.level ?? 'soft', answers: kept.answers ?? {}, notes: kept.notes ?? {} });
} catch {} // nothing kept, or no storage
const save = () => {
  try {
    localStorage.setItem(STORE, JSON.stringify(state));
  } catch {}
};
function apply() {
  for (const send of [tv, phone]) {
    send({ order: 'level', value: LEVELS[state.level] });
    for (const { id, keys } of EFFECTS) for (const key of keys) send({ order: 'choose', key, value: state.answers[id] !== 'without' });
  }
}

const scenes = createScenes({
  tv,
  phone,
  onQuiet(isQuiet) {
    if (isQuiet) for (const send of [tv, phone]) send({ order: 'choose', key: 'life', value: false });
    else apply();
  },
});

// --- The two pages

const ready = new Set();
addEventListener('message', ({ source, data }) => {
  const page = Object.keys(frames).find((name) => frames[name].contentWindow === source);
  if (!page) return;
  if (data.t === 'ready') {
    ready.add(page);
    if (ready.size === 2) {
      apply();
      scenes.open();
      refresh();
    }
  } else if (data.t === 'says' && page === 'phone') scenes.hear(data.message);
  else if (data.t === 'human') scenes.human();
  else if (data.t === 'buzz') showBuzz(data.pattern);
});

let buzzTimer = null;
function showBuzz(pattern) {
  const lasts = [pattern].flat().reduce((sum, ms) => sum + ms, 0);
  $('buzz').hidden = false;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) $('case').animate([{ translate: '-2px 0' }, { translate: '2px 0' }], { duration: 50, iterations: Math.max(3, Math.round(lasts / 50)), direction: 'alternate' });
  clearTimeout(buzzTimer);
  buzzTimer = setTimeout(() => ($('buzz').hidden = true), Math.max(900, lasts));
}

/** The phone keeps the size of a real one, and is shown smaller. */
function fit() {
  const { clientWidth } = $('case');
  frames.phone.style.scale = clientWidth / PHONE.w;
}
new ResizeObserver(fit).observe($('case'));

// --- Buttons

const buttons = []; // {name, node}
let playing = null;
function button(name, isHeard = false) {
  const node = make('button', { type: 'button', textContent: BUTTONS[name].label });
  node.addEventListener('click', () => {
    if (isHeard && $('sound').getAttribute('aria-pressed') !== 'true') $('sound').click();
    play(name);
  });
  buttons.push({ name, node });
  return node;
}
async function play(name) {
  playing = name;
  refresh();
  const box = $('screens').getBoundingClientRect();
  if (box.top < -40 || box.bottom > innerHeight + 200) $('screens').scrollIntoView({ block: 'start', behavior: 'smooth' });
  if (await scenes.play(name)) playing = null;
  refresh();
}
function refresh() {
  const broken = scenes.game.broken?.kind;
  for (const { name, node } of buttons) {
    const { label, off } = BUTTONS[name];
    const text = off && broken === name ? off : label;
    if (node.textContent !== text) node.textContent = text;
    node.toggleAttribute('data-on', playing === name);
  }
  $('round').toggleAttribute('data-on', playing === 'round');
  for (const node of document.querySelectorAll('[data-role]')) node.setAttribute('aria-pressed', node.dataset.role === scenes.role);
  for (const node of document.querySelectorAll('[data-level]')) node.setAttribute('aria-pressed', node.dataset.level === state.level);
}
setInterval(refresh, 400);

$('groups').append(...GROUPS.map(([title, names]) => make('div', { className: 'group' }, make('h3', { textContent: title }), make('div', { className: 'row' }, ...names.map((name) => button(name))))));
$('round').addEventListener('click', () => play('round'));
for (const node of document.querySelectorAll('[data-role]')) {
  node.addEventListener('click', () => {
    scenes.setRole(node.dataset.role);
    playing = null;
    refresh();
  });
}
for (const node of document.querySelectorAll('[data-level]')) {
  node.addEventListener('click', () => {
    state.level = node.dataset.level;
    save();
    apply();
    refresh();
  });
}
$('sound').addEventListener('click', () => {
  const isOn = $('sound').getAttribute('aria-pressed') !== 'true';
  $('sound').setAttribute('aria-pressed', isOn);
  $('sound').textContent = isOn ? 'Couper le son' : 'Activer le son';
  tv({ order: 'sound', value: isOn });
});

// --- The list

for (const effect of EFFECTS) {
  const { id, title, asked, text, note, where, about, isHeard } = effect;
  const answers = make('div', { className: 'answers', role: 'radiogroup' });
  answers.setAttribute('aria-label', title);
  for (const [value, label] of Object.entries(ANSWERS)) {
    const input = make('input', { type: 'radio', name: id, value, checked: state.answers[id] === value });
    input.addEventListener('change', () => {
      state.answers[id] = value;
      save();
      apply();
    });
    answers.append(make('label', {}, input, make('span', { textContent: label })));
  }
  const comment = make('input', { type: 'text', className: 'comment', placeholder: `Une remarque sur ${about} ?`, value: state.notes[id] ?? '' });
  comment.setAttribute('aria-label', `Remarque sur ${about}`);
  comment.addEventListener('input', () => {
    state.notes[id] = comment.value;
    save();
  });
  $('effects').append(
    make(
      'li',
      {},
      make('div', { className: 'what' }, make('h3', { textContent: title }), make('p', { className: 'where', textContent: where.map((place) => WHERE[place]).join(', ') }), ...(asked ? [make('p', { className: 'asked', textContent: `Tu as demandé : ${asked[0].toLowerCase()}${asked.slice(1)}` })] : []), make('p', { textContent: text }), ...(note ? [make('p', { className: 'note', textContent: note })] : [])),
      make('div', { className: 'do' }, make('div', { className: 'row' }, ...effect.scenes.map((name) => button(name, isHeard))), answers, comment),
    ),
  );
}

$('settled').textContent = SETTLED.join(' · ');

const summary = () =>
  [
    `Effets visuels du frigo, retouches (force ${LEVEL_NAMES[state.level]}) :`,
    ...EFFECTS.map(({ id, title }) => `- ${title} : ${ANSWERS[state.answers[id]]?.toLowerCase() ?? 'pas de réponse'}${state.notes[id]?.trim() ? `. ${state.notes[id].trim()}` : ''}`),
  ].join('\n');
$('copy').addEventListener('click', async () => {
  $('plain').value = summary();
  try {
    await navigator.clipboard.writeText(summary());
    $('copied').textContent = 'Copié. Colle-les dans la conversation.';
  } catch {
    $('plain').hidden = false;
    $('plain').select();
    $('copied').textContent = 'La copie est bloquée ici : sélectionne le texte ci-dessous.';
  }
});
refresh();
