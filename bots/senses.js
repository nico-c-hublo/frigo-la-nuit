// What a bot sees is what the server sends. Noticing it takes a moment, and longer when busy.
import { LOOK } from '../shared/rules.js';

const PLAYER_MS = 260;
const ATTACK_MS = 180; // on top of having noticed the player
const BODY_MS = 430;
const BUSY = 2.4; // times longer in the middle of a task
const LOST_MS = 400; // out of sight for that long, it has to be noticed again

export function createSenses({ now, dice, temper }) {
  const noticed = new Map(); // what is in sight -> {at: when we become aware of it, last: when it was last there}

  function notices(key, delay, busy) {
    const t = now();
    let sight = noticed.get(key);
    if (!sight || t - sight.last > LOST_MS) {
      sight = { at: t + dice.about(delay * temper.pace * (busy ? BUSY : 1)) };
      noticed.set(key, sight);
    }
    sight.last = t;
    return t >= sight.at;
  }

  return {
    /** From a `state` message: ourselves, and the others we are aware of. */
    look({ players, bodies }, { id, busy }) {
      const seen = players.map(([who, x, y, , , look]) => ({ id: who, x, y, look }));
      return {
        me: seen.find((p) => p.id === id),
        around: seen
          .filter((p) => p.id !== id && ![LOOK.ghost, LOOK.frozen].includes(p.look) && notices(`player ${p.id}`, PLAYER_MS, busy))
          .map((p) => ({ id: p.id, x: p.x, y: p.y, attacking: p.look === LOOK.attacking && notices(`attack ${p.id}`, ATTACK_MS, busy) })),
        bodies: bodies
          .map(([body, character, x, y]) => ({ id: body, character, x, y }))
          .filter((body) => notices(`body ${body.id}`, BODY_MS, busy)),
      };
    },
    forget: () => noticed.clear(),
  };
}
