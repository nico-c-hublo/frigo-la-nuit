// The film of the round that has just ended, on the plan of the fridge: at last, everyone sees what the mould was up to.
import { createCast } from '/characters/cast.js';
import { TITLE_FONT, drawFloor } from '/floor.js';
import { DECOR, WORLD } from '/shared/map.js';
import { LOOK } from '/shared/rules.js';
import { PLACES, SABOTAGES } from '/shared/sabotage.js';
import { names } from '/tell.js';
import { NEAR_KILL, createReel, isMeeting } from './reel.js';

const INK = '#10242E';
const DANGER = '#E63B30';
const MOULD = '#1F9D62';
const FACE = 58; // height of a character, in map units
const GROWN = 1.4; // characters are drawn larger when the whole fridge is shown, to be told apart from the sofa
const UNIT = FACE / 250; // the characters are drawn in units of their own, see characters/moments.js
const CLOSE = { w: 520, h: 420 }; // what is shown around an attack
const TRAVEL = 0.07; // share of the way the camera covers at each frame
const FLASH_MS = 900;
const stillness = matchMedia('(prefers-reduced-motion: reduce)');

/** In a few words, for the story told beside the map: {text, tone, faces}, or null. */
function tellEvent(event, people) {
  const who = (id) => people.get(id)?.name ?? 'quelqu’un';
  const face = (id, pose = people.get(id)?.mould ? 'mould' : 'idle') => people.has(id) && `${people.get(id).character}-${pose}`;
  switch (event.kind) {
    case 'kill':
      return { text: `${who(event.who)} élimine ${who(event.target)}`, tone: 'mould', faces: [face(event.who), face(event.target, 'dead')] };
    case 'infect':
      return { text: `${who(event.who)} contamine ${who(event.target)}`, tone: 'mould', faces: [face(event.who), face(event.target)] };
    case 'turn':
      return { text: `${who(event.who)} devient moisi`, tone: 'mould', faces: [face(event.who, 'mould')] };
    case 'sabotage':
      return { text: `${who(event.who)} ${event.what === 'door' ? 'ouvre la porte' : 'grille l’ampoule'}`, tone: 'mould', faces: [face(event.who)] };
    case 'repaired':
      return {
        text: `${names(event.by.map(who))} ${event.by.length > 1 ? 'réparent' : 'répare'}`,
        tone: '',
        faces: event.by.map((id) => face(id)),
      };
    case 'report':
      return { text: `${who(event.who)} trouve ${who(event.body)}`, tone: 'meeting', faces: [face(event.who)] };
    case 'bell':
      return { text: `${who(event.who)} convoque une réunion`, tone: 'meeting', faces: [face(event.who)] };
    case 'ring':
      return { text: 'Fin de la nuit : le minuteur sonne', tone: 'meeting', faces: [] };
    case 'verdict':
      if (event.isFrozen) return tellFreezer(event, who, face);
      if (event.ejected === null) return { text: 'Personne ne sort', tone: '', faces: [] };
      return {
        text: `${who(event.ejected)} part à la poubelle : ${event.wasMould ? 'un moisi !' : 'c’était un aliment sain'}`,
        tone: event.wasMould ? 'healthy' : 'mould',
        faces: [face(event.ejected)],
      };
    default:
      return null;
  }
}

function tellFreezer({ ejected, wasSource }, who, face) {
  if (ejected === null) return { text: 'Personne au congélateur', tone: '', faces: [] };
  return {
    text: `${who(ejected)} passe la nuit au congélateur\u00a0: ${wasSource ? 'c’était la souche !' : 'ce n’était pas la souche'}`,
    tone: wasSource ? 'healthy' : 'mould',
    faces: [face(ejected)],
  };
}

/** `stamp` comes from stamps.js. `onTell` hears each event worth telling, `onHalt` what each meeting
 * was about, then null when the film goes on, `onEnd` the end. */
export function createFilm({ canvas, stamp, onTell, onHalt, onEnd }) {
  const ctx = canvas.getContext('2d');
  let running = 0; // id of the animation frame
  let reel = null;
  let cast = null;
  let clock = 0; // seconds, for the characters: around an attack, they follow the time of the film
  let people = new Map();
  let flashes = []; // {x, y, since}
  const camera = { x: 0, y: 0, scale: 0 };
  let [width, height, ratio] = [0, 0, 1];
  let grown = GROWN; // down to 1 when the camera is close

  function resize() {
    ratio = Math.min(devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    camera.scale = 0; // no travelling after a change of size
  }
  new ResizeObserver(resize).observe(canvas);

  function aim(kill) {
    const area = kill ? { x: kill.x - CLOSE.w / 2, y: kill.y - CLOSE.h / 2 - 20, ...CLOSE } : WORLD;
    const goal = { x: area.x + area.w / 2, y: area.y + area.h / 2, scale: Math.min(width / area.w, height / area.h) };
    const share = camera.scale && !stillness.matches ? TRAVEL : 1;
    for (const key of ['x', 'y', 'scale']) camera[key] += (goal[key] - camera[key]) * share;
    grown = Math.max(1, (GROWN * Math.min(width / WORLD.w, height / WORLD.h)) / camera.scale);
  }

  function drawPlayer(player, { marked, turned }) {
    const { name, mould: isSource } = people.get(player.id);
    const mould = isSource || turned.has(player.id);
    const since = marked.has(player.id) ? marked.get(player.id) / 1000 : undefined;
    const { x, y, look, ice } = player;
    const isGhost = look === LOOK.ghost;
    if (mould && !isGhost) {
      ctx.beginPath();
      ctx.ellipse(x, y - 2, FACE * grown * 0.44, FACE * grown * 0.18, 0, 0, 2 * Math.PI);
      ctx.lineWidth = 5;
      ctx.strokeStyle = look === LOOK.attacking ? DANGER : MOULD;
      ctx.stroke();
    }
    const over = ice ? (to) => stamp(to, 'decor/glacons', 28, 95, 144, 132) : undefined;
    cast.draw(ctx, player, { size: UNIT * grown, alpha: isGhost ? 0.45 : 1, also: { over, mould: mould ? 1 : undefined, marked: since } });
    if (isGhost) return;
    ctx.font = `600 ${19 * grown}px ${TITLE_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#fff';
    ctx.strokeText(name, x, y + 5);
    ctx.fillStyle = mould ? '#146C43' : INK;
    ctx.fillText(name, x, y + 5);
  }

  function draw(now) {
    if (!width || !height) return;
    const { sabotage, players } = reel.state();
    aim(reel.killNear());
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.translate(width / 2, height / 2);
    ctx.scale(camera.scale, camera.scale);
    ctx.translate(-camera.x, -camera.y);
    drawFloor(ctx, 22);
    for (const d of DECOR) stamp(ctx, `decor/${d.sprite}`, d.x, d.y, d.w, d.h);
    if (sabotage === 'light') {
      ctx.fillStyle = 'rgb(12 28 37 / 0.6)';
      ctx.fillRect(WORLD.x - 2000, WORLD.y - 2000, WORLD.w + 4000, WORLD.h + 4000);
    }
    for (const place of SABOTAGES[sabotage]?.places ?? []) {
      ctx.beginPath();
      ctx.arc(PLACES[place].x, PLACES[place].y, 30 + 8 * Math.sin(now / 200), 0, 2 * Math.PI);
      ctx.lineWidth = 7;
      ctx.strokeStyle = DANGER;
      ctx.stroke();
    }
    const size = UNIT * grown;
    const known = (list) => list.filter(({ id }) => people.has(id)).map((one) => ({ ...one, character: people.get(one.id).character }));
    const bodies = known(reel.bodies());
    const germs = reel.germs();
    const standing = cast
      .update(known(players).map((p) => ({ ...p, moving: p.moving && !reel.isHalted })), bodies, clock, size)
      .map((p) => ({ y: p.look === LOOK.ghost ? -Infinity : cast.depth(p), paint: () => drawPlayer(p, germs) }));
    const lying = bodies.map((body) => ({ y: body.y - 1, paint: () => cast.drawBody(ctx, body, size) }));
    for (const thing of [...lying, ...standing].sort((a, b) => a.y - b.y)) thing.paint();

    for (const spread of reel.spreads()) {
      const [mould, victim] = [spread.who, spread.target].map((id) => players.find((p) => p.id === id));
      if (mould && victim) cast.drawSpread(ctx, mould, { ...victim, character: people.get(victim.id).character }, spread, size);
    }

    flashes = flashes.filter(({ since }) => now - since < FLASH_MS);
    for (const { x, y, since } of flashes) {
      const share = (now - since) / FLASH_MS;
      ctx.globalAlpha = 1 - share;
      ctx.beginPath();
      ctx.arc(x, y, 20 + 110 * share, 0, 2 * Math.PI);
      ctx.lineWidth = 12 * (1 - share);
      ctx.strokeStyle = DANGER;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  function stop() {
    cancelAnimationFrame(running);
    running = 0;
  }

  return {
    stop,
    get isRunning() {
      return running !== 0;
    },
    get share() {
      return reel?.share ?? 0;
    },
    play(film) {
      stop();
      reel = createReel(film);
      cast = createCast();
      people = new Map(film.players.map((p) => [p.id, p]));
      flashes = [];
      resize();
      let before = performance.now();
      let halted = false;
      const loop = (now) => {
        running = requestAnimationFrame(loop);
        // Another tab was in front: go on from here, not from where the film would have been.
        const elapsed = Math.min(100, Math.max(0, now - before));
        const told = reel.advance(elapsed);
        clock += (elapsed / 1000) * (reel.killNear() ? NEAR_KILL.speed : 1);
        before = now;
        for (const event of told) {
          if (event.kind === 'kill' || event.kind === 'infect') flashes.push({ x: event.x, y: event.y, since: now });
          const words = tellEvent(event, people);
          if (words) onTell({ ...words, kind: event.kind });
        }
        if (reel.isHalted !== halted) {
          halted = reel.isHalted;
          onHalt(halted ? told.filter((event) => isMeeting(event) || event.kind === 'verdict').map((event) => tellEvent(event, people)) : null);
        }
        draw(now);
        if (!reel.isOver) return;
        stop();
        onEnd();
      };
      running = requestAnimationFrame(loop);
    },
  };
}
