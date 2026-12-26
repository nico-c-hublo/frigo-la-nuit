// Who is doing what: remembers each character from one picture to the next, and plays the right animation.
// It only knows what the server sent: nothing here can tell a mould from the others, outside of its attacks. What the
// source alone may see, in the contamination mode, comes from main.js, or from the film once the round is over.
import { SPEED } from '/shared/movement.js';
import { KILL_RANGE, LOOK } from '/shared/rules.js';
import { Actor } from './actor.js';
import { moments } from './moments.js';
import { FOODS, GROUND } from './puppet.js';
import { clamp, footAt } from './shapes.js';

export const SCALE = 34 / 228; // map units for one unit of the characters
const LOST = 0.4; // seconds without seeing someone, after which we no longer know what they were doing
const NEAR = KILL_RANGE + 20; // the others are shown slightly in the past: their victim may seem a little farther
const LEASH = 40; // the attacker who runs off lets go of its victim within this distance
const RISE = 0.75; // the ghost comes out once its body has fallen
const FADE = 0.4;
const FALLEN = 9; // long after a fall, nothing moves any more
const AROUND = { x: -320, y: -190, w: 840, h: 470 }; // what a character may cover, leaps included

/** Draws a character as a single picture when we see through it: its parts must not show behind each other. */
let layer = null;
function asOne(ctx, paint, { alpha, reflection }) {
  if (alpha <= 0) return;
  if (alpha === 1 && !reflection) return paint(ctx);
  layer ??= document.createElement('canvas').getContext('2d');
  const zoom = ctx.getTransform().a;
  const [w, h] = [Math.ceil(AROUND.w * zoom), Math.ceil(AROUND.h * zoom)];
  const { width, height } = layer.canvas;
  if (width < w || height < h) Object.assign(layer.canvas, { width: Math.max(width, w), height: Math.max(height, h) });
  layer.setTransform(1, 0, 0, 1, 0, 0);
  layer.clearRect(0, 0, w, h);
  layer.setTransform(zoom, 0, 0, zoom, -AROUND.x * zoom, -AROUND.y * zoom);
  paint(layer);
  const copy = () => ctx.drawImage(layer.canvas, 0, 0, w, h, AROUND.x, AROUND.y, w / zoom, h / zoom);
  ctx.save();
  if (reflection) {
    ctx.save();
    ctx.globalAlpha = reflection * alpha;
    ctx.translate(0, GROUND);
    ctx.scale(1, -0.8);
    ctx.translate(0, -GROUND);
    copy();
    ctx.restore();
  }
  ctx.globalAlpha = alpha;
  copy();
  ctx.restore();
}

export function createCast() {
  const people = new Map(); // id -> {actor, x, y, seen, isGhost, risesAt, strikes, prey, reach}
  const lying = new Map(); // id -> {x, y, fell, side, gap}
  let clock = 0; // seconds

  /** The feet of the character go to (x, y). */
  function place(ctx, { x, y }, size) {
    ctx.translate(x, y);
    ctx.scale(size, size);
    ctx.translate(-100, -GROUND);
  }

  /** An attack has just begun: from here on, the two of them play the same scene. */
  function strike(own, { x, y }) {
    const far = (body) => Math.hypot(body.x - x, body.y - y);
    const [prey] = [...lying.values()].filter((body) => clock - body.fell < LOST && far(body) < NEAR).sort((a, b) => far(a) - far(b));
    Object.assign(own, { strikes: clock, prey: prey ?? null, reach: prey ? far(prey) : 0 });
    if (prey) Object.assign(prey, { fell: clock, side: Math.sign(x - prey.x) || -own.actor.facing, gap: Math.abs(x - prey.x) });
  }

  /** Many moulds run off as soon as they have struck: they finish their bites on the way, without being held back. */
  function drawStrike(ctx, { actor, strikes, prey, reach }, { x, y }, size, also) {
    const { food, facing, moving, dist } = actor;
    const [dx, dy] = prey ? [prey.x - x, prey.y - y] : [0, 0];
    const far = Math.hypot(dx, dy);
    const hold = (Math.min(1, reach / (far || 1)) * clamp((reach + LEASH - far) / LEASH)) / size;
    const way = Math.sign(dx) || facing;
    const legs = [0, 1].map((i) => {
      const foot = footAt((way * facing * dist) / 46 + i / 2, 30, 26);
      return { ...foot, x: food.legs[i] - 100 + foot.x, side: i };
    });
    moments().strike(ctx, food, clock - strikes, { gap: dx * hold, rise: dy * hold, facing: way }, moving ? { ...also, legs } : also);
  }

  return {
    /**
     * To be called for each picture, before drawing. `players` are {id, character, x, y, facing, moving, look},
     * `bodies` {id, x, y}, `now` in seconds. Returns the players to draw: a victim lies where it stood.
     */
    update(players, bodies, now, size = SCALE) {
      const dt = clamp(now - clock, 0, 0.1);
      clock = now;
      for (const [id, { seen }] of people) if (clock - seen > LOST) people.delete(id);
      for (const id of lying.keys()) if (!bodies.some((body) => body.id === id)) lying.delete(id);
      for (const { id, x, y } of bodies) {
        // Someone we were looking at falls before our eyes. Otherwise, we find them on the floor.
        const isSeen = people.has(id) && !people.get(id).isGhost;
        if (!lying.has(id)) lying.set(id, { x, y, fell: isSeen ? clock : -Infinity, side: -1, gap: 0 });
      }
      for (const { id, character, x, y, facing, moving, look } of players) {
        const isGhost = look === LOOK.ghost;
        if (people.get(id)?.actor.food.id !== character) {
          people.set(id, { actor: new Actor(character, id), x, y, isGhost, risesAt: -Infinity, strikes: null, prey: null, reach: 0 });
        }
        const own = people.get(id);
        if (isGhost && !own.isGhost) own.risesAt = clock + (clock - lying.get(id)?.fell < LOST ? RISE : 0);
        if (look !== LOOK.attacking) own.strikes = null;
        else if (own.strikes === null) strike(own, { x, y });
        // Never quite still while running, even against a wall: they would hang in the air.
        const travelled = clamp((Math.hypot(x - own.x, y - own.y) * SCALE) / size, 0.35 * SPEED * dt, 1.6 * SPEED * dt);
        own.actor.update(dt, moving, moving ? travelled : 0, facing);
        Object.assign(own, { x, y, isGhost, seen: clock });
      }
      return players.filter((p) => p.look === LOOK.ghost || !lying.has(p.id));
    },

    /** What to sort by: whoever attacks passes in front of its victim. */
    depth({ id, y }) {
      const { strikes, prey } = people.get(id);
      return strikes === null ? y : Math.max(y, prey?.y ?? y) + 2;
    },

    /** `also` is for moments.js, `reflection` the strength of the one on the floor. */
    draw(ctx, player, { size = SCALE, alpha = 1, reflection = 0, also } = {}) {
      const own = people.get(player.id);
      const { actor, strikes, isGhost, risesAt } = own;
      const paint = (to) => {
        if (player.look === LOOK.frozen) return moments().frozen(to, actor);
        if (strikes !== null) return drawStrike(to, own, player, size, also);
        if (!isGhost) return moments().live(to, actor, also);
        const { food, t, turn } = actor;
        moments().ghost(to, food, t, Math.sign(turn || 1) * Math.max(0.12, Math.abs(turn)), also);
      };
      ctx.save();
      place(ctx, player, size);
      asOne(ctx, paint, { alpha: alpha * clamp((clock - risesAt) / FADE), reflection: isGhost ? 0 : reflection });
      ctx.restore();
    },

    /** What goes from the source to whoever it stays close to: see `spread` in moments.js. */
    drawSpread(ctx, source, victim, { u, after }, size = SCALE) {
      const { food, t } = people.get(source.id).actor;
      const b = { x: 100 + (victim.x - source.x) / size, y: GROUND + (victim.y - source.y) / size };
      ctx.save();
      place(ctx, source, size);
      moments().spread(ctx, food, FOODS[victim.character], { u, after, a: { x: 100, y: GROUND }, b, t });
      ctx.restore();
    },

    drawBody(ctx, { id, character, x, y }, size = SCALE) {
      const { fell, side, gap } = lying.get(id);
      ctx.save();
      place(ctx, { x, y }, size);
      moments().fall(ctx, FOODS[character], Math.min(FALLEN, clock - fell), { side, gap: gap / size });
      ctx.restore();
    },
  };
}
