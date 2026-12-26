// The contamination mode for those who ask their device for less animation. See stage.js.
import { drawPuppet } from '../puppet.js';
import { clamp } from '../shapes.js';
import { FREEZER, critter, freezerBack, freezerDoor } from './props.js';
import { FX, HEAD, place, plus } from './stage.js';
import * as calm from '../styles/calme.js';

export default {
  /** It does not travel: it grows where it is going. */
  spread(ctx, food, victim, { u, after, b }) {
    const [x, y] = HEAD[victim.id];
    critter(ctx, b.x + x - 100, b.y + y - 216, { r: 25 * (after > 0 ? 1 : clamp(u)), sleep: after > 0 });
  },
  marked: (s, k, base = calm.live(s)) => plus(base, (ctx, warp) => critter(ctx, ...place(warp, HEAD[s.food.id][0], HEAD[s.food.id][1] + 4), { r: 23, sleep: true })),
  learn: (s, t, own = calm.live(s)) => ({ ...own, mould: 0.5, eyes: 'wide', mouth: 'worried', brows: 1 }),
  turn: (food, t) => ({ mould: t < 0.6 ? 0.5 : 1 }),
  freeze(ctx, food) {
    freezerBack(ctx, 100 + FX);
    drawPuppet(ctx, food, { x: FX, y: -FREEZER.floor, shadow: 0, eyes: 'shut', mouth: 'worried', brows: 1 });
    freezerDoor(ctx, 100 + FX, 0, { frost: 1 });
  },
};
