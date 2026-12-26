// The fridge itself, with the game's own map, walls and scenery: the animations at their real size and speed.
import { VEILLEUSE, createScenery } from './scenery.js';
import { DECOR, ROOMS, TILE } from './shared/map.js';
import { INPUT_MAX, SPEED, TICK_RATE, step } from './shared/movement.js';
import { Actor } from './characters/actor.js';
import { CONTACT, LEARN, REVEAL } from './styles.js';

const VIEW_AREA = 460 * 270; // as in public/render.js
const SCALE = 34 / 228;
const TICK = 1 / TICK_RATE;
const REACH = 32; // from the attacker to its victim, in map units
const NEAR = 40; // where the source stops to contaminate
const LOST = 60; // too far: the contact is broken
const KEYS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] };
const home = ROOMS.etagere;
const spot = () => ({ x: home.x + 40 + Math.random() * (home.w - 80), y: home.y + 60 + Math.random() * (home.h - 100) });

/** `secret()`: true when we look at the scene as the other players do. */
export function createStage(canvas, { styleOf, secret }) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const scenery = createScenery();
  const keys = new Set();
  let pointer = null;
  let people = [];
  let late = 0;
  let clock = 0;
  let zoom = 1;
  let camera = { x: home.x + home.w / 2, y: home.y + home.h / 2 };
  let contaminating = false; // which of the two modes is on
  let contact = null;
  let played = false; // until someone plays, the character walks by itself

  const person = (id, seed) => {
    const at = spot();
    return { actor: new Actor(id, seed), at, was: at, facing: 1, moving: false, goal: null, wait: Math.random() * 1.5, state: 'free', since: 0 };
  };
  let me = null;

  function cast(id, others) {
    const old = me;
    me = person(id, 1);
    if (old) [me.at, me.was, me.state, me.facing] = [old.at, old.at, old.state === 'ghost' ? 'ghost' : 'free', old.facing];
    else me.at = me.was = { x: home.x + home.w / 2, y: home.y + home.h / 2 + 30 };
    people = [me, ...others.map((other, i) => person(other, i + 2))];
    contact = null;
  }

  const free = (p) => p.state === 'free';
  function attack() {
    if (!free(me) || me.chase || contact) return;
    played = true;
    // Everyone is contaminated: start again.
    if (contaminating && people.every((p) => p === me || p.marked)) for (const p of people) p.marked = 0;
    const far = (p) => Math.hypot(p.at.x - me.at.x, p.at.y - me.at.y);
    const prey = people.filter((p) => p !== me && free(p) && !(contaminating && p.marked)).sort((a, b) => far(a) - far(b))[0];
    if (!prey) return;
    [prey.goal, prey.wait] = [null, 9];
    me.chase = { prey, side: Math.sign(prey.at.x - me.at.x) || 1, until: clock + 4 };
  }

  function wish(p) {
    if (p === me && p.chase) {
      const { prey, side } = p.chase;
      const [dx, dy] = [prey.at.x - side * (contaminating ? NEAR : REACH) - p.at.x, prey.at.y - p.at.y];
      if (Math.hypot(dx, dy) < 5 || clock > p.chase.until) {
        const gap = prey.at.x - p.at.x;
        if (contaminating) {
          Object.assign(p, { chase: null, facing: Math.sign(gap) || 1 });
          prey.wait = CONTACT + 1;
          contact = { prey, u: 0, after: 0 };
          return [0, 0];
        }
        Object.assign(p, { state: 'strike', since: 0, facing: Math.sign(gap) || 1, chase: null, prey, gap, rise: prey.at.y - p.at.y });
        Object.assign(prey, { state: 'dead', since: 0, side: -Math.sign(gap) || -1, gap: Math.abs(gap) });
        return [0, 0];
      }
      return towards(dx, dy);
    }
    if (p === me && played) {
      if (pointer) {
        const [dx, dy] = [pointer.x - canvas.clientWidth / 2 + (camera.x - me.at.x) * zoom, pointer.y - canvas.clientHeight / 2 + (camera.y - me.at.y) * zoom];
        return Math.hypot(dx, dy) < 18 ? [0, 0] : towards(dx, dy);
      }
      return [...keys].reduce(([x, y], k) => [x + KEYS[k][0], y + KEYS[k][1]], [0, 0]);
    }
    if (p.wait > 0) {
      p.wait -= TICK;
      return [0, 0];
    }
    p.goal ??= spot();
    const [dx, dy] = [p.goal.x - p.at.x, p.goal.y - p.at.y];
    if (Math.hypot(dx, dy) < 6) return rest(p);
    return towards(dx, dy);
  }
  const towards = (dx, dy) => { const d = Math.hypot(dx, dy) || 1; return [dx / d, dy / d]; };
  const rest = (p) => { p.goal = null; p.wait = 0.5 + Math.random() * 2; return [0, 0]; };

  /** Stay close long enough, and it is done. Nobody has to stand still for that. */
  function spread() {
    const { prey } = contact;
    if (contact.after > 0) {
      contact.after += TICK;
      if (contact.after > 0.9) contact = null;
    } else if (Math.hypot(prey.at.x - me.at.x, prey.at.y - me.at.y) > LOST) {
      contact = null;
      prey.wait = 0;
    } else if ((contact.u += TICK / CONTACT) >= 1) {
      Object.assign(contact, { u: 1, after: TICK });
      prey.marked = clock;
      prey.actor.squashV -= 4;
      prey.actor.bendV += 4;
    }
  }

  function tick() {
    clock += TICK;
    if (contact) spread();
    if (me.learning !== undefined && (me.learning += TICK) > LEARN + 0.5) me.learning = undefined;
    for (const p of people) {
      p.was = p.at;
      p.since += TICK;
      if (p.state === 'strike') {
        p.moving = false;
        if (p.since >= REVEAL) p.state = 'free';
        continue;
      }
      if (p.state === 'dead') {
        if (p.since > 6) Object.assign(p, person(p.actor.food.id, p.actor.seed));
        continue;
      }
      const [x, y] = wish(p);
      p.at = step(p.at, x * INPUT_MAX, y * INPUT_MAX, p.state === 'ghost');
      const moved = Math.hypot(p.at.x - p.was.x, p.at.y - p.was.y);
      p.moving = moved > 0.3;
      if (Math.abs(x) > 0.15) p.facing = x > 0 ? 1 : -1;
      if (!p.moving && p.goal) rest(p);
    }
  }

  function paint(p, k) {
    const style = styleOf(p.state === 'strike' || p.state === 'dead' ? 'attaquer' : p.state === 'ghost' ? 'hanter' : 'courir');
    const { food } = p.actor;
    if (p.state === 'dead') return style.fall(ctx, food, p.since + k * TICK, { side: p.side, gap: p.gap / SCALE });
    if (p.state === 'strike') return style.strike(ctx, food, p.since + k * TICK, { gap: p.gap / SCALE, rise: p.rise / SCALE });
    if (p.state === 'ghost') return style.ghost(ctx, food, p.actor.t, p.facing);
    if (contaminating && !secret()) {
      if (p === me && p.learning !== undefined) return styleOf('apprendre').learn(ctx, p.actor, p.learning + k * TICK, style.pose(p.actor));
      if (p.marked) return styleOf('contaminer').marked(ctx, p.actor, (clock - p.marked) / 0.5, style.pose(p.actor));
    }
    style.live(ctx, p.actor);
  }

  function frame(dt) {
    const [width, height] = [canvas.clientWidth, canvas.clientHeight];
    const ratio = Math.min(devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
      [canvas.width, canvas.height] = [Math.round(width * ratio), Math.round(height * ratio)];
    }
    if (!width || !me) return;
    zoom = Math.sqrt((width * height) / VIEW_AREA);
    for (late += dt; late >= TICK; late -= TICK) tick();
    const k = late / TICK;
    for (const p of people) {
      p.x = p.was.x + (p.at.x - p.was.x) * k;
      p.y = p.was.y + (p.at.y - p.was.y) * k;
      p.actor.update(dt, p.moving, p.moving ? SPEED * dt : 0, p.facing);
    }
    camera = { x: me.x, y: me.y - 8 };
    const scale = Math.min(4, Math.max(0.5, Math.ceil(zoom * ratio * 2) / 2));
    const view = { x: camera.x - width / 2 / zoom, y: camera.y - height / 2 / zoom, w: width / zoom, h: height / zoom };
    const near = DECOR.filter((d) => d.x < view.x + view.w && d.x + d.w > view.x && d.y < view.y + view.h && d.y + d.h > view.y);
    const t = clock + late;
    ctx.setTransform(ratio * zoom, 0, 0, ratio * zoom, (width / 2 - camera.x * zoom) * ratio, (height / 2 - camera.y * zoom) * ratio);
    scenery.drawSet(ctx, VEILLEUSE, view, scale, t, '6 °C');
    for (const d of near) scenery.drawObject(ctx, VEILLEUSE, d, scale);
    scenery.drawAir(ctx, VEILLEUSE, view, scale, t);
    scenery.drawLights(ctx, VEILLEUSE, view, t, VEILLEUSE.night.glow * 0.5);
    const inFront = near.filter((d) => !d.flat && people.some((p) => p.y < d.y + d.h && p.y > d.y && p.x > d.x - TILE && p.x < d.x + d.w + TILE));
    const things = [
      ...inFront.map((d) => ({ y: d.y + d.h, paint: () => scenery.drawObject(ctx, VEILLEUSE, d, scale) })),
      ...people.map((p) => ({
        // Whoever attacks passes in front of its victim.
        y: p.y + (p.state === 'strike' ? 2 + Math.max(0, p.rise) : 0),
        paint() {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.scale(SCALE, SCALE);
          ctx.translate(-100, -220);
          paint(p, k);
          ctx.restore();
        },
      })),
    ];
    for (const thing of things.sort((a, b) => a.y - b.y)) thing.paint();
    if (contact && !secret()) {
      const { prey, u, after } = contact;
      ctx.save();
      ctx.translate(me.x, me.y);
      ctx.scale(SCALE, SCALE);
      ctx.translate(-100, -220);
      const b = { x: 100 + (prey.x - me.x) / SCALE, y: 220 + (prey.y - me.y) / SCALE };
      styleOf('contaminer').spread(ctx, me.actor.food, prey.actor.food, { u, after, a: { x: 100, y: 220 }, b, t: clock });
      ctx.restore();
    }
    // Who we are, as in the game.
    const px = 1 / zoom;
    ctx.font = `600 ${14 * px}px Fredoka, sans-serif`;
    Object.assign(ctx, { textAlign: 'center', textBaseline: 'middle', fillStyle: '#FFB703' });
    const y = me.y - 46;
    ctx.beginPath();
    ctx.roundRect(me.x - 20 * px, y - 11 * px, 40 * px, 22 * px, 11 * px);
    ctx.fill();
    ctx.fillStyle = '#10242E';
    ctx.fillText('Toi', me.x, y + px);
  }

  const at = (event) => { const box = canvas.getBoundingClientRect(); return { x: event.clientX - box.left, y: event.clientY - box.top }; };
  canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture(event.pointerId);
    canvas.focus({ preventScroll: true });
    played = true;
    pointer = at(event);
  });
  canvas.addEventListener('pointermove', (event) => pointer && (pointer = at(event)));
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(name, () => (pointer = null));
  addEventListener('keydown', (event) => {
    if (![document.body, canvas].includes(document.activeElement) || event.metaKey || event.ctrlKey || event.altKey) return;
    const box = canvas.getBoundingClientRect();
    if (Math.min(box.bottom, innerHeight) - Math.max(box.top, 0) < box.height * 0.45) return;
    if (KEYS[event.code]) {
      keys.add(event.code);
      played = true;
    } else if (event.code === 'Space') {
      if (!event.repeat) attack();
    } else return;
    event.preventDefault();
  });
  addEventListener('keyup', (event) => keys.delete(event.code));
  addEventListener('blur', () => keys.clear());

  return {
    cast, attack, frame,
    /** Contamination, or elimination. */
    contaminate(on) {
      contaminating = on;
      contact = null;
      me.chase = null;
      me.learning = undefined;
      for (const p of people) p.marked = 0;
      if (me.state === 'ghost') this.haunt();
    },
    learn() { if (free(me) && me.learning === undefined) me.learning = 0; },
    /** Switches between flesh and spirit. */
    haunt() {
      if (me.state === 'strike') return me.state === 'ghost';
      me.chase = null;
      me.state = me.state === 'ghost' ? 'free' : 'ghost';
      if (me.state === 'free') me.at = me.was = { x: home.x + home.w / 2, y: home.y + home.h / 2 + 30 };
      return me.state === 'ghost';
    },
  };
}
