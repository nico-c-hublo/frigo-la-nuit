// The contamination mode: who could be the source? Weighed from who was close to those who were contaminated, as far
// as one knows. It answers the same questions as doubts.js.
import { TILE } from '../shared/map.js';
import { CONTACT_MS, LEARN_MS } from '../shared/rules.js';

const CLOSE = 3.2 * TILE;
const LEAST_MS = 1800; // together for that long, to be a suspect
const FORGET = 0.35; // of those who were there, how many it does not remember: a guess, not a measure
const SLACK_MS = 500;
const WEIGHTS = { mine: -3.5, told: -1.4, teller: -1 }; // as logarithms, like those of doubts.js

export function createTraces({ self, now, dice }) {
  let near = []; // {id, at, span}: who stood close, picture after picture
  let mine = []; // for each time we were contaminated, a Set of those who could have done it
  let claims = []; // [by, Set of ids], from the past meetings
  let heard = new Map(); // from this one
  let cleared = new Set(); // sent to the freezer, and the round went on
  let clock = 0; // time spent playing: the meetings do not count
  let last = 0;

  return {
    resume(isNew) {
      last = now();
      if (isNew) [near, mine, claims, heard, cleared] = [[], [], [], new Map(), new Set()];
    },
    look() {
      const span = Math.min(200, now() - last);
      last = now();
      clock += span;
      for (const { id, x, y } of self.around) if (Math.hypot(x - self.me.x, y - self.me.y) <= CLOSE) near.push({ id, at: clock, span });
      near = near.filter(({ at }) => clock - at < LEARN_MS[1] + CONTACT_MS + SLACK_MS);
    },
    /** We have just learnt that we are contaminated: who was there? */
    fallSick() {
      const spent = new Map();
      for (const { id, at, span } of near) if (clock - at >= LEARN_MS[0] - SLACK_MS) spent.set(id, (spent.get(id) ?? 0) + span);
      const ids = [...spent].filter(([, ms]) => ms >= LEAST_MS).map(([id]) => id);
      mine.push(new Set(ids.filter(() => !dice.chance(FORGET))));
      return mine.at(-1);
    },
    /** The last time it happened to us, or undefined. */
    get latest() {
      return mine.at(-1);
    },
    gather: () => (heard = new Map()),
    listen(lines) {
      heard = new Map();
      for (const { from, kind, player } of lines) if (kind === 'near' && from !== self.id) heard.set(from, (heard.get(from) ?? new Set()).add(player));
    },
    judge({ ejected }) {
      claims.push(...heard);
      heard = new Map();
      if (ejected !== null) cleared.add(ejected);
    },
    /** For each of the others, the chances that they are the source: id -> 0 to 1. */
    weigh() {
      const suspects = self.everyone.filter((id) => id !== self.id);
      const weights = suspects.map((id) => {
        if (cleared.has(id)) return 0;
        let weight = 0;
        for (const ids of mine) if (ids.size && !ids.has(id)) weight += WEIGHTS.mine;
        for (const [by, ids] of [...claims, ...heard]) weight += by === id ? WEIGHTS.teller : ids.has(id) ? 0 : WEIGHTS.told;
        return Math.exp(weight);
      });
      const total = weights.reduce((sum, weight) => sum + weight, 0) || 1;
      return new Map(suspects.map((id, i) => [id, weights[i] / total]));
    },
    check: () => null,
    reason: () => 'il était près de ceux qui ont été contaminés',
  };
}
