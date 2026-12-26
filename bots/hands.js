// Walking: a thumb on the screen or four keys, corrected a few times per second, never quite straight.
import { TILE } from '../shared/map.js';
import { INPUT_MAX, SPEED, TICK_RATE, step } from '../shared/movement.js';
import { findByway, findPath, isClear } from './paths.js';

const LOOK_AHEAD = 9; // points of the path: how far one heads for at once
const MOVED = 1.5 * TILE; // a goal that has moved this far is worth another path
const CHECK_MS = 800; // how often to check that we are getting somewhere
const DETOUR = 3; // how whimsical the next path is when we are not
const KEYS = [-1, 0, 1].flatMap((x) => [-1, 0, 1].map((y) => ({ x: x * INPUT_MAX, y: y * INPUT_MAX }))).filter(({ x, y }) => x || y);

const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** `self` is read for {me, status}; `push(x, y)` moves the character for one tick. */
export function createHands({ self, now, dice, temper, push }) {
  let path = null; // null for a ghost: straight through the walls
  let goal = null;
  let reached = 0; // index of the point of the path we are at
  let held = { x: 0, y: 0 };
  let heldUntil = 0;
  let moving = false;
  let useless = null; // the key that led nowhere: positions are rounded, a corner may seem clear and not be
  let check = { x: 0, y: 0, at: 0 };

  /** Settles on a way to go there, and returns it. `stretch`: how many times longer than it has to be. */
  function aim(to, { whim, stretch = 1 } = {}) {
    goal = { x: to.x, y: to.y };
    if (self.status.ghost) path = null;
    else {
      const byway = stretch > 1 ? findByway(self.me, goal, dice, stretch) : null;
      if (byway) path = [...findPath(self.me, byway, dice, whim), ...findPath(byway, goal, dice, whim)];
      else path = isClear(self.me, goal) ? [goal] : findPath(self.me, goal, dice, whim);
    }
    reached = 0;
    heldUntil = 0;
    check = { x: self.me.x, y: self.me.y, at: now() };
    return path ?? [goal];
  }

  /** The farthest point of the path that nothing hides. */
  function nextPoint() {
    if (!path) return goal;
    let least = Infinity;
    for (let i = reached; i < Math.min(path.length, reached + LOOK_AHEAD * 1.5); i++) {
      const d = gap(path[i], self.me);
      if (d < least) [reached, least] = [i, d];
    }
    const last = path.length - 1;
    for (let i = Math.min(last, reached + LOOK_AHEAD); i > reached; i--) if (isClear(self.me, path[i])) return path[i];
    return path[Math.min(last, reached + 1)];
  }

  /** Two keys that push against a wall may still slide along it. */
  const moves = ({ x, y }) => gap(step(self.me, x, y, self.status.ghost), self.me) > (0.5 * SPEED) / TICK_RATE;

  function steer() {
    const { me } = self;
    const point = nextPoint();
    const wanted = Math.atan2(point.y - me.y, point.x - me.x) + dice.wobble() * (temper.thumb ? 0.1 : 0.06);
    const off = ({ x, y }) => turn(wanted, Math.atan2(y, x));
    if (temper.thumb) held = { x: Math.cos(wanted) * INPUT_MAX, y: Math.sin(wanted) * INPUT_MAX };
    else if (!moving || off(held) > 0.5 || held === useless || !moves(held)) {
      const keys = KEYS.filter((key) => key !== useless).sort((a, b) => off(a) - off(b));
      held = keys.find(moves) ?? keys[0];
    }
    heldUntil = now() + Math.min((gap(me, point) / SPEED) * 1000 + 40, dice.between(110, 230) * temper.pace);
  }

  return {
    aim,
    /** One tick on the way. To be called again until we are close enough. */
    walkTo(to) {
      const t = now();
      if (!goal || gap(to, goal) > MOVED) aim(to);
      else if (t - check.at > CHECK_MS) {
        const stuck = moving && path && gap(check, self.me) < TILE / 3;
        useless = stuck ? held : null;
        if (stuck) aim(to, { whim: DETOUR });
        check = { x: self.me.x, y: self.me.y, at: t };
      }
      if (t >= heldUntil) steer();
      moving = true;
      push(Math.round(held.x), Math.round(held.y));
    },
    stop() {
      if (moving) push(0, 0);
      moving = false;
    },
  };
}
