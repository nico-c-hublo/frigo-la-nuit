import { Actor } from './characters/actor.js';
import { FOODS } from './characters/puppet.js';
import { clamp } from './characters/shapes.js';
import { WALKS } from './characters/styles/demarche.js';
import { createStage } from './stage.js';
import { CONTACT, FREEZE, LEARN, REVEAL, STYLES, TURN, loaded, night } from './styles.js';

const $ = (id) => document.getElementById(id);
const make = (tag, props = {}, ...children) => {
  const element = Object.assign(document.createElement(tag), props);
  element.append(...children);
  return element;
};
const IDS = Object.keys(FOODS);
const PROPOSED = ['gelatine', 'demarche', 'papier'];
const SPEED = 120; // map units per second, as in the game
const SLOW = 0.28;
const BANDS = {
  actuel: 'Deux dessins qui alternent, et une image figée au repos.',
  gelatine: 'Tout le monde est mou. Ça s’écrase, ça s’étire, et ça tremble encore après l’arrêt.',
  demarche: 'L’aliment décide : la carotte saute, l’œuf bascule, le maki fait la roue.',
  papier: 'Des marionnettes de carton, douze positions par seconde. Le moisi est au verso.',
};
const MOMENTS = {
  courir: {
    mode: 'commun', title: 'Courir, s’arrêter, se retourner', note: 'Pareil dans les deux modes.', short: 'Courir', length: 6.6, wall: '#f8db92', floor: '#e9bd5e',
    says: { gelatine: 'Un rebond à chaque pas, et la tête arrive après les pieds.', papier: 'La carte penche d’un pied sur l’autre et se retourne comme une page.' },
  },
  attaquer: {
    mode: 'elimination', title: 'Attaquer', note: '0,9 seconde, comme dans le jeu aujourd’hui.', short: 'Attaquer', length: 3.1, wall: '#f6c3b2', floor: '#e79b84',
    says: {
      gelatine: 'Gobe, mâche, et recrache la recette.',
      demarche: 'S’ouvre en deux et croque trois fois. Chacun a sa fin : tranché, éclaté, renversé, émietté ou déroulé.',
      papier: 'La carte tourne : le moisi était au verso. La victime est déchirée, la recette se relève comme dans un livre animé.',
    },
  },
  hanter: {
    mode: 'elimination', title: 'Hanter', short: 'Fantôme', length: 8.4, wall: '#1d4658', floor: '#143643',
    says: { gelatine: 'Une méduse : se serre pour monter, s’étale pour redescendre.', demarche: 'Un génie, qui fait « bouh » et des loopings.', papier: 'Du papier calque, pendu à deux ficelles.' },
  },
  jeter: {
    mode: 'elimination', title: 'Partir à la poubelle', note: 'Après un vote.', short: 'Poubelle', length: 4, wall: '#bfdc9c', floor: '#94bd68',
    says: { gelatine: 'Rebondit sur le bord, se fait avaler. La poubelle fait un rot.', demarche: 'Court dans le vide, comprend, fait coucou, tombe.', papier: 'Froissé en boule, lancé, presque raté.' },
  },
  contaminer: {
    mode: 'contamination', title: 'Contaminer', note: 'Sur l’écran de la souche seulement. Il faut rester trois secondes tout près.', short: 'Contaminer', length: CONTACT + 2.4, wall: '#a9d9c6', floor: '#7dbda5',
    says: { gelatine: 'Une bulle de spores flotte jusqu’à la victime. Plop.', demarche: 'Un petit moisi traverse sur la pointe des pieds et s’installe sur sa tête.', papier: 'Un poisson d’avril vert, accroché avec du scotch.' },
  },
  apprendre: {
    mode: 'contamination', title: 'Se découvrir contaminé', note: 'Sur l’écran de la victime seulement, 20 à 50 secondes plus tard. On peut continuer à courir.', short: 'Se découvrir contaminé', length: LEARN + 1.3, wall: '#d6cdf0', floor: '#b3a5de',
    says: { gelatine: 'Trois hoquets, et les taches sortent.', demarche: 'Une touffe pousse sur sa tête. Arrachée, elle repousse, plus grosse.', papier: 'Une tache traverse le papier. Vite, un pansement.' },
  },
  basculer: {
    mode: 'contamination', title: 'Changer de camp', note: 'Sur l’écran de la victime seulement, après la réunion.', short: 'Changer de camp', length: TURN + 1.1, wall: '#f3c6a5', floor: '#dfa17a',
    says: { gelatine: 'S’affaisse en flaque, se relève moisi.', demarche: 'Éternue si fort qu’il en ressort moisi, puis essaie son rire de méchant.', papier: 'Une poupée de papier : on lui enfile un costume de moisi, languettes comprises.' },
  },
  geler: {
    mode: 'contamination', title: 'Passer une nuit au congélateur', note: 'Sur tous les écrans, après un vote. La même pour un sain et pour un moisi.', short: 'Congélateur', length: FREEZE + 0.3, wall: '#bfe0ee', floor: '#93c4d9',
    says: { gelatine: 'Ressort en glaçon carré, et met un moment à retrouver sa forme.', demarche: 'Glisse dans son bloc comme une pierre de curling. Au matin, la glace craque et il s’ébroue.', papier: 'Plié, découpé en flocon, pendu pour la nuit. Au matin, il a des trous.' },
  },
};

// --- What the page remembers

const saved = (() => { try { return JSON.parse(localStorage.getItem('frigo.animations')) ?? {}; } catch { return {}; } })();
const SUGGESTED = { courir: 'demarche', attaquer: 'gelatine', hanter: 'gelatine', jeter: 'demarche', contaminer: 'demarche', apprendre: 'demarche', basculer: 'demarche', geler: 'gelatine' };
const picks = Object.fromEntries(Object.keys(MOMENTS).map((m) => [m, PROPOSED.includes(saved.picks?.[m]) ? saved.picks[m] : SUGGESTED[m]]));
let hero = IDS.includes(saved.hero) ? saved.hero : 'oeuf';
let shown = 'demarche'; // in the fridge: a style, or 'melange'
let mode = 'elimination'; // in the fridge
let secret = false; // looking at the contamination as the other players do
let slow = false;
const remember = () => { try { localStorage.setItem('frigo.animations', JSON.stringify({ picks, hero })); } catch { /* not remembered, that is all */ } };

// --- Canvases: only those on screen are drawn

const scenes = [];
const watcher = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) scenes.find((s) => s.canvas === target).seen = isIntersecting;
}, { rootMargin: '60px' });
function scene(canvas, draw) {
  scenes.push({ canvas, draw, seen: false, ctx: canvas.getContext('2d') });
  watcher.observe(canvas);
}
function sized({ canvas, ctx }) {
  const ratio = Math.min(devicePixelRatio || 1, 2);
  const [w, h] = [canvas.clientWidth, canvas.clientHeight];
  if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) [canvas.width, canvas.height] = [Math.round(w * ratio), Math.round(h * ratio)];
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  return [w, h];
}
/** Draws in sprite units, with the feet at (x, y) on the page. */
function standing(ctx, x, y, scale, paint) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.translate(-100, -220);
  paint();
  ctx.restore();
}

/** Runs one way, stops, runs back, stops. */
const RUN = 2.1;
function route(t, length) {
  const u = t % length;
  const half = length / 2;
  const back = u >= half;
  return { moving: (u % half) < RUN * (half / 3.3), facing: back ? -1 : 1 };
}

for (const [id, text] of Object.entries(BANDS)) {
  const canvas = make('canvas');
  $('parades').append(make('article', { className: 'parade', id }, make('div', {}, make('h3', { textContent: STYLES[id].name }), make('p', { textContent: text })), canvas));
  const actors = IDS.map((food, i) => new Actor(food, i + 1));
  let ground = 0;
  scene(canvas, (s, dt, time) => {
    const narrow = document.documentElement.clientWidth < 820;
    const rows = narrow && canvas.clientWidth < 620 ? 2 : 1;
    const each = canvas.clientWidth / (IDS.length / rows);
    const scale = Math.min(each / 214, 0.68);
    const line = Math.round(318 * scale);
    const height = line * rows + 10;
    if (Math.abs(canvas.clientHeight - height) > 1) canvas.style.height = `${height}px`;
    const [w, h] = sized(s);
    s.ctx.clearRect(0, 0, w, h);
    const { moving, facing } = route(time, 9);
    ground += moving ? facing * SPEED * dt * (228 / 34) * scale : 0;
    for (let row = 0; row < rows; row++) {
      const y = line * (row + 1) - 8;
      // Marks on the floor, going by.
      s.ctx.fillStyle = 'rgb(16 36 46 / 0.13)';
      const gap = 230 * scale;
      for (let x = -((ground % gap) + gap) % gap - gap; x < w + gap; x += gap) {
        s.ctx.beginPath();
        s.ctx.roundRect(x, y + 1, gap * 0.45, 5, 3);
        s.ctx.fill();
      }
      actors.slice(row * (10 / rows), (row + 1) * (10 / rows)).forEach((actor, i) => {
        actor.update(dt, moving, moving ? SPEED * dt : 0, facing);
        standing(s.ctx, each * (i + 0.5), y, scale, () => STYLES[id].live(s.ctx, actor));
      });
    }
  });
}

// --- One tile for each moment and each style

function backdrop(ctx, w, h, y, { wall, floor }) {
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = floor;
  ctx.fillRect(0, y - 26, w, h);
}
const fade = (u, length) => clamp(u / 0.18) * clamp((length - u) / 0.18);
/** Someone at rest to whom something happens, or nothing at all for those who are not in on the secret. */
function alone(moment, id, act) {
  let actor = null;
  return (s, dt, time) => {
    if (actor?.food.id !== hero) actor = new Actor(hero, 3);
    const { length } = MOMENTS[moment];
    const u = time % length;
    const t = u - 0.4;
    const [w, h] = sized(s);
    const y = h - 34;
    actor.update(dt, false, 0);
    backdrop(s.ctx, w, h, y, MOMENTS[moment]);
    s.ctx.globalAlpha = secret ? 1 : fade(u, length);
    standing(s.ctx, w / 2, y, (h - 34) / 330, () => (secret || t < 0 ? STYLES[id].live(s.ctx, actor) : act(s.ctx, actor, t)));
    s.ctx.globalAlpha = 1;
  };
}
const DRAW = {
  courir(id) {
    let actor = null;
    let ground = 0;
    return (s, dt, time) => {
      if (actor?.food.id !== hero) actor = new Actor(hero, 4);
      const [w, h] = sized(s);
      const y = h - 34;
      const scale = (h - 34) / 318;
      const { moving, facing } = route(time, MOMENTS.courir.length);
      ground += moving ? facing * SPEED * dt * (228 / 34) * scale : 0;
      actor.update(dt, moving, moving ? SPEED * dt : 0, facing);
      backdrop(s.ctx, w, h, y, MOMENTS.courir);
      s.ctx.fillStyle = 'rgb(16 36 46 / 0.14)';
      const gap = 150;
      for (let i = -1, x = -(((ground % gap) + gap) % gap); x < w + gap; x += gap, i++) {
        s.ctx.beginPath();
        s.ctx.roundRect(x, y - 4, 66, 8, 4);
        s.ctx.roundRect(x + 84, y + 14, 38, 6, 3);
        s.ctx.fill();
      }
      standing(s.ctx, w / 2, y, scale, () => STYLES[id].live(s.ctx, actor));
    };
  },
  attaquer(id) {
    let [attacker, victim, round] = [null, null, -1];
    return (s, dt, time) => {
      const u = time % MOMENTS.attaquer.length;
      const now = Math.floor(time / MOMENTS.attaquer.length);
      if (now !== round || attacker?.food.id !== hero) {
        round = now;
        const others = IDS.filter((food) => food !== hero);
        [attacker, victim] = [new Actor(hero, 2), new Actor(others[now % others.length], 5)];
        victim.facing = victim.turn = 1;
      }
      const [w, h] = sized(s);
      const y = h - 34;
      const scale = Math.min((h - 34) / 318, w / 520);
      const gap = 215;
      const t = u - 0.8;
      for (const actor of [attacker, victim]) actor.update(dt, false, 0);
      backdrop(s.ctx, w, h, y, MOMENTS.attaquer);
      const [left, right] = [w / 2 - (gap / 2) * scale, w / 2 + (gap / 2) * scale];
      s.ctx.globalAlpha = fade(u, MOMENTS.attaquer.length);
      standing(s.ctx, right, y, scale, () => (t < 0 ? STYLES[id].live(s.ctx, victim) : STYLES[id].fall(s.ctx, victim.food, t, { side: -1, gap })));
      standing(s.ctx, left, y, scale, () => (t < 0 || t > REVEAL ? STYLES[id].live(s.ctx, attacker) : STYLES[id].strike(s.ctx, attacker.food, t, { gap })));
      s.ctx.globalAlpha = 1;
    };
  },
  hanter: (id) => (s, dt, time) => {
    const [w, h] = sized(s);
    const y = h - 34;
    backdrop(s.ctx, w, h, y, MOMENTS.hanter);
    standing(s.ctx, w / 2, y - 8, (h - 34) / 318, () => STYLES[id].ghost(s.ctx, FOODS[hero], time));
  },
  contaminer(id) {
    let [source, victim, round, hit] = [null, null, -1, false];
    return (s, dt, time) => {
      const { length } = MOMENTS.contaminer;
      const u = time % length;
      const now = Math.floor(time / length);
      if (now !== round || source?.food.id !== hero) {
        round = now;
        hit = false;
        const others = IDS.filter((food) => food !== hero);
        [source, victim] = [new Actor(hero, 2), new Actor(others[(now + 3) % others.length], 5)];
      }
      const t = u - 0.5;
      if (t > CONTACT && !hit) {
        hit = true;
        if (!secret) [victim.squashV, victim.bendV] = [-4, 4];
      }
      const [w, h] = sized(s);
      const y = h - 34;
      const scale = Math.min((h - 34) / 340, w / 500);
      for (const actor of [source, victim]) actor.update(dt, false, 0);
      backdrop(s.ctx, w, h, y, MOMENTS.contaminer);
      s.ctx.globalAlpha = fade(u, length);
      const done = !secret && t > CONTACT;
      standing(s.ctx, w / 2 - 125 * scale, y, scale, () => STYLES[id].live(s.ctx, source));
      standing(s.ctx, w / 2 + 125 * scale, y, scale, () => (done ? STYLES[id].marked(s.ctx, victim, (t - CONTACT) / 0.5) : STYLES[id].live(s.ctx, victim)));
      // Once it is over, what is left is drawn by `marked`.
      if (!secret && t > 0 && t < CONTACT + 0.7) standing(s.ctx, w / 2, y, scale, () => STYLES[id].spread(s.ctx, source.food, victim.food, { u: Math.min(1, t / CONTACT), after: Math.max(0, t - CONTACT), a: { x: -25, y: 220 }, b: { x: 225, y: 220 }, t }));
      s.ctx.globalAlpha = 1;
    };
  },
  apprendre: (id) => alone('apprendre', id, (ctx, actor, t) => STYLES[id].learn(ctx, actor, t)),
  basculer: (id) => alone('basculer', id, (ctx, actor, t) => STYLES[id].turn(ctx, actor.food, t)),
  geler: (id) => (s, dt, time) => {
    const [w, h] = sized(s);
    const y = h - 26;
    const u = time % MOMENTS.geler.length;
    const dark = night(u);
    const { ctx } = s;
    backdrop(ctx, w, h, y, MOMENTS.geler);
    ctx.fillStyle = `rgb(16 38 66 / ${0.78 * dark})`;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = `rgb(255 244 200 / ${dark})`;
    ctx.beginPath();
    for (const [x, top, r] of [[0.12, 0.16, 2.2], [0.3, 0.09, 1.7], [0.44, 0.22, 2], [0.9, 0.12, 2]]) { ctx.moveTo(w * x + r, h * top); ctx.arc(w * x, h * top, r, 0, 7); }
    ctx.moveTo(w * 0.22, h * 0.24);
    ctx.arc(w * 0.22 - 5, h * 0.3, 17, -1.25, 2.4);
    ctx.arc(w * 0.22 - 14, h * 0.27, 17, 1.75, -0.6, true);
    ctx.fill();
    ctx.globalAlpha = fade(u, MOMENTS.geler.length);
    // Together, the freezer and whoever goes in are 750 units wide, more on the right than on the left.
    const scale = Math.min(h / 560, w / 790);
    standing(ctx, w / 2 - 35 * scale, y, scale, () => STYLES[id].freeze(ctx, FOODS[hero], u));
    ctx.globalAlpha = 1;
  },
  jeter: (id) => (s, dt, time) => {
    const [w, h] = sized(s);
    const y = h - 22;
    backdrop(s.ctx, w, h, y, MOMENTS.jeter);
    standing(s.ctx, w / 2, y, h / 640, () => STYLES[id].bin(s.ctx, FOODS[hero], time % MOMENTS.jeter.length));
  },
};

const walkText = make('p');
const describe = () => { walkText.textContent = `${WALKS[hero].title} : ${WALKS[hero].text.charAt(0).toLowerCase()}${WALKS[hero].text.slice(1)}`; };
for (const [moment, { title, note, says, mode: group }] of Object.entries(MOMENTS)) {
  const tiles = PROPOSED.map((id) => {
    const canvas = make('canvas');
    const input = make('input', { type: 'radio', name: moment, id: `${moment}-${id}`, value: id, checked: picks[moment] === id });
    input.addEventListener('change', () => pick(moment, id));
    scene(canvas, DRAW[moment](id));
    const text = says[id] ? make('p', { textContent: says[id] }) : walkText;
    return make('label', { className: 'tile' }, canvas, make('span', { className: 'label' }, input, STYLES[id].name), text);
  });
  document.querySelector(`[data-rows="${group}"]`).append(make('div', { className: 'row' }, make('h3', {}, title, ...(note ? [make('small', { textContent: note })] : [])), make('div', { className: 'tiles' }, ...tiles)));
}

function pick(moment, id) {
  picks[moment] = id;
  $('hint').textContent = 'Tes choix du moment.';
  remember();
  summarise();
}
function summarise() {
  $('summary').replaceChildren(...Object.entries(MOMENTS).map(([m, { short }]) => make('div', {}, make('dt', { textContent: short }), make('dd', { textContent: STYLES[picks[m]].name }))));
}
if (saved.picks) $('hint').textContent = 'Tes choix de la dernière fois.';

// --- The fridge

const stage = createStage($('stage'), { styleOf: (moment) => STYLES[shown === 'melange' ? picks[moment] : shown], secret: () => secret });
scene($('stage'), (s, dt) => stage.frame(dt));
const cast = () => {
  const start = IDS.indexOf(hero);
  stage.cast(hero, [1, 2, 4, 6, 7, 9].map((i) => IDS[(start + i) % IDS.length]));
  stage.contaminate(mode === 'contamination');
  setGhost(false);
};
const setGhost = (ghost) => {
  $('haunt').setAttribute('aria-pressed', ghost);
  $('attack').disabled = ghost;
};
function setMode(value) {
  mode = value;
  const on = mode === 'contamination';
  press('modes', mode);
  $('elimination-actions').hidden = on;
  $('contamination-actions').hidden = !on;
  // Nothing exists today for this mode.
  $('styles').querySelector('[data-value="actuel"]').hidden = on;
  if (on && shown === 'actuel') show('melange');
  stage.contaminate(on);
  setGhost(false);
}

const press = (group, value) => { for (const button of $(group).children) button.setAttribute('aria-pressed', button.dataset.value === value); };
function show(id) {
  shown = id;
  press('styles', id);
}
for (const id of [...Object.keys(STYLES), 'melange']) {
  const button = make('button', { type: 'button', textContent: STYLES[id]?.name ?? 'Ton mélange' });
  button.dataset.value = id;
  button.addEventListener('click', () => { show(id); button.blur(); });
  $('styles').append(button);
}
for (const id of IDS) {
  const button = make('button', { type: 'button', title: FOODS[id].name }, make('img', { src: `./sprites/${id}-idle.svg`, alt: FOODS[id].name }));
  button.dataset.value = id;
  button.addEventListener('click', () => { hero = id; press('foods', id); describe(); remember(); cast(); button.blur(); });
  $('foods').append(button);
}
for (const button of $('modes').children) button.addEventListener('click', () => { setMode(button.dataset.value); button.blur(); });
for (const id of ['attack', 'infect']) $(id).addEventListener('click', () => { stage.attack(); $(id).blur(); });
$('discover').addEventListener('click', () => { stage.learn(); $('discover').blur(); });
for (const button of document.querySelectorAll('.others')) {
  button.addEventListener('click', () => {
    secret = !secret;
    for (const each of document.querySelectorAll('.others')) each.setAttribute('aria-pressed', secret);
    button.blur();
  });
}
$('haunt').addEventListener('click', () => {
  setGhost(stage.haunt());
  $('haunt').blur();
});
$('slow').addEventListener('click', () => { slow = !slow; $('slow').setAttribute('aria-pressed', slow); });
$('try').addEventListener('click', () => { show('melange'); $('fridge').scrollIntoView({ behavior: 'smooth' }); });
$('copy').addEventListener('click', async () => {
  const text = Object.entries(MOMENTS).map(([m, { short }]) => `${short} : ${STYLES[picks[m]].name}`).join('\n');
  try {
    await navigator.clipboard.writeText(text);
    $('copy').textContent = 'Copié';
  } catch {
    $('copy').textContent = 'Copie refusée par le navigateur';
  }
  setTimeout(() => ($('copy').textContent = 'Copier mon choix'), 1800);
});

press('foods', hero);
describe();
summarise();
show(shown);
press('modes', mode);
await Promise.all([loaded, ...['600 20px Fredoka', '66px "Caveat Brush"', '20px Shrikhand', '20px "Alfa Slab One"'].map((font) => document.fonts.load(font, 'Aéœ').catch(() => {}))]);
cast();

// --- The clock. Nothing moves by itself for whoever asked their device for less motion.

const calm = matchMedia('(prefers-reduced-motion: reduce)');
let playing = !calm.matches;
if (calm.matches) {
  const start = make('button', { type: 'button', textContent: 'Lancer les animations' });
  start.addEventListener('click', () => { playing = !playing; start.textContent = playing ? 'Arrêter les animations' : 'Lancer les animations'; });
  $('slow').before(start);
}
let last = performance.now();
let time = 0;
function frame(now) {
  const dt = playing ? Math.min(0.05, Math.max(0, now - last) / 1000) * (slow ? SLOW : 1) : 0;
  last = now;
  time += dt;
  for (const s of scenes) if (s.seen) s.draw(s, dt, time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
