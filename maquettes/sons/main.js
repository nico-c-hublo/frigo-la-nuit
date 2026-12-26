import { FAMILIES, MOMENTS } from './moments.js';
import { CHOSEN } from './sounds/chosen.js';
import { createPlayer } from './sounds/player.js';

const $ = (id) => document.getElementById(id);
const player = createPlayer({ all: true });
const KEY = 'frigo-sons';
const kept = { ...CHOSEN };
try {
  const saved = JSON.parse(localStorage.getItem(KEY)) ?? {};
  for (const { id } of MOMENTS) if (saved[id] in FAMILIES) kept[id] = saved[id];
} catch {} // no storage: the page works without it

// --- The list

const sheet = (number) => `https://lasonotheque.org/s${String(number).padStart(4, '0')}.html`;
const choice = (cue, family) => `
  <label class="keep"><input type="radio" name="${cue.id}" value="${family}" ${kept[cue.id] === family ? 'checked' : ''}>
  <span>${CHOSEN[cue.id] === family ? 'Garder (en jeu)' : 'Garder'}</span></label>`;
const row = (cue) => `
  <li id="cue-${cue.id}">
    <div class="what"><h3>${cue.title}</h3><p>${cue.aim}</p></div>
    ${['calcule', 'kenney'].map((family) => `
    <div class="option"><button type="button" data-cue="${cue.id}" data-family="${family}" aria-label="Écouter ${cue.title}, ${FAMILIES[family]}"><i></i>${FAMILIES[family]}</button>${choice(cue, family)}</div>`).join('')}
    <div class="option">${cue.son.length ? `<p class="links">${cue.son.map(([number, name]) => `<a href="${sheet(number)}" target="_blank" rel="noopener">${name}</a>`).join('')}</p>${choice(cue, 'son')}` : '<p class="none">Pas cherché</p>'}</div>
  </li>`;
$('cues').innerHTML = MOMENTS.map(row).join('');

const summary = () => MOMENTS.map((cue) => `${cue.title} : ${FAMILIES[kept[cue.id]]}${kept[cue.id] === 'son' ? ` (${cue.son.map(([number]) => `n° ${number}`).join(', ')})` : ''}`).join('\n');
document.addEventListener('change', ({ target }) => {
  if (!(target.name in kept)) return;
  kept[target.name] = target.value;
  $('copied').textContent = '';
  try {
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {}
});

// --- One sound, or a whole round

let timers = [];
const mark = (id) => {
  for (const item of document.querySelectorAll('[data-on]')) delete item.dataset.on;
  if (id) $(`cue-${id}`).dataset.on = '';
};
function halt() {
  timers.forEach(clearTimeout);
  timers = [];
  player.stop();
  mark(null);
  document.body.removeAttribute('data-open');
  document.body.removeAttribute('data-dark');
  $('display').textContent = '9,4 °C';
  $('caption').textContent = '';
  $('round').textContent = 'Écouter une partie';
  $('round').removeAttribute('aria-pressed');
}
const later = (seconds, run) => timers.push(setTimeout(run, seconds * 1000));

// When (s), which sound, what is written, what the fridge does.
const ROUND = [
  [0, 'arrivee', 'Trois joueurs arrivent'], [0.6, 'arrivee'], [1.3, 'arrivee'],
  [2.8, 'debut', 'La partie commence'],
  [5.8, 'ambiance', 'On joue, le frigo ronronne', null, 3.4],
  [9.4, 'lumiere', 'Lumière coupée, le ronron s’arrête', () => (document.body.dataset.dark = '')],
  [12.4, 'repare', 'Ampoule changée', () => delete document.body.dataset.dark],
  [14.6, 'porte', 'Porte ouverte', () => (document.body.dataset.open = '')],
  [18, 'presse', 'Une mission va être perdue'],
  [21.8, 'repare', 'Porte refermée', () => delete document.body.dataset.open],
  [24.2, 'corps', 'Corps signalé'],
  [27.2, 'tictac', 'Dernières secondes du vote'],
  ...[0, 1, 2, 3, 4].map((i) => [33 + i * 0.7, 'vote', i ? undefined : 'Les votes tombent', null, undefined, i]),
  [37.3, 'poubelle', 'À la poubelle…'],
  [39.6, 'moisi', '… et c’était un moisi'],
  [42.4, 'sauve', 'Frigo sauvé, 4 °C', () => ($('display').textContent = '4 °C')],
  [45.6, 'film', 'Puis le film : une élimination'],
];
const END = 47.5;

async function ready() {
  halt();
  await Promise.all([player.open(), player.ready]);
}

$('round').addEventListener('click', async () => {
  if ($('round').hasAttribute('aria-pressed')) return halt();
  await ready();
  $('round').textContent = 'Arrêter';
  $('round').setAttribute('aria-pressed', 'true');
  for (const [at, id, caption, act, lasts, rank] of ROUND) {
    player.play(id, { family: kept[id], after: at, rank, lasts });
    later(at, () => {
      mark(id);
      if (caption) $('caption').textContent = caption;
      act?.();
    });
  }
  later(END, halt);
});

document.addEventListener('click', async ({ target }) => {
  const button = target.closest('[data-cue]');
  if (!button) return;
  await ready();
  const { cue, family } = button.dataset;
  mark(cue);
  const { times = 1, every = 0, lasts } = MOMENTS.find(({ id }) => id === cue);
  for (let i = 0; i < times; i++) player.play(cue, { family, after: i * every, rank: i, lasts });
  if (cue === 'lumiere') document.body.dataset.dark = '';
  if (cue === 'porte' || cue === 'presse') document.body.dataset.open = '';
  later(cue === 'tictac' || cue === 'ambiance' ? 5.5 : 3.6, halt);
});

$('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(summary());
    $('copied').textContent = 'Copié. À coller dans notre conversation.';
  } catch {
    $('copied').textContent = 'La copie est refusée ici : la voici en toutes lettres.';
    $('plain').textContent = summary();
    $('plain').hidden = false;
  }
});
halt();
