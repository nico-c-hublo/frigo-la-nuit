// Chance, and who each bot is. Chance is given: with the same one, a round can be played again exactly.
import { TASKS } from '../shared/tasks.js';

const STRAYS = 0.55; // chosen so that the walks come out as long as those of people, see docs/bots.md

export function createDice(random) {
  const between = (low, high) => low + random() * (high - low);
  /** Around 0, most often between -1 and 1. */
  const wobble = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  return {
    between,
    wobble,
    chance: (share) => random() < share,
    pick: (list) => list[Math.floor(random() * list.length)],
    /** Close to `median`, at times much longer, seldom much shorter: how the delays of people spread. */
    about: (median, spread = 0.35) => median * Math.exp(spread * wobble()),
    /** Most often the cheapest of the list; the higher the `whim`, the more often another one. */
    cheapest(list, cost, whim) {
      const costs = list.map(cost);
      const least = Math.min(...costs);
      const weights = costs.map((c) => Math.exp((least - c) / whim));
      let left = random() * weights.reduce((sum, w) => sum + w, 0);
      return list.find((_, i) => (left -= weights[i]) <= 0) ?? list.at(-1);
    },
  };
}

/** What makes a bot different from the others, for as long as it stays. */
export const createTemper = (dice) => ({
  thumb: dice.chance(0.4), // plays with a thumb, in any direction; the others have a keyboard, and eight
  pace: dice.about(1, 0.18), // multiplies every reaction time
  bold: dice.between(0.6, 1.4), // as a mould
  strays: dice.about(STRAYS, 0.4), // how much longer than needed it walks, most often
  sure: dice.between(0.42, 0.62), // how likely a mould someone must be to get its vote
  tastes: Object.fromEntries(Object.keys(TASKS).map((id) => [id, dice.between(0, 4)])), // seconds they would walk to do another task first
});
