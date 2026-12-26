// The animations of the characters, moment by moment. A style (see styles/) only says which pose to take, and when.
// Everything is drawn in the units of the characters: 228 high, feet at (100, 220). Times are in seconds.
import { drawBin } from './bin.js';
import { drawPuppet } from './puppet.js';
import * as calme from './styles/calme.js';
import * as demarche from './styles/demarche.js';

const both = (a, b) => (a && b ? (...given) => [a, b].forEach((paint) => paint(...given)) : a ?? b);
/** `also` is what the caller adds: {mould: 1 to show who they are, over: draws what they carry, legs}. */
const plus = (pose, { mould, over, legs } = {}) => ({
  ...pose,
  mould: mould ?? pose.mould ?? 0,
  over: both(pose.over, over),
  legs: legs ?? pose.legs,
});

export const momentsOf = (style) => ({
  /** Standing still, running, turning round. `actor` comes from actor.js. */
  live: (ctx, actor, also) => drawPuppet(ctx, actor.food, plus(style.live(actor), also)),
  /** The mould attacks. `gap` and `rise` lead to its victim, along the ground and up; `facing` when there is none. */
  strike(ctx, food, t, { gap = 0, rise = 0, facing = 1 }, also) {
    const { reach, flip = 1, ...pose } = style.strike(food, t);
    const side = Math.sign(gap) || facing;
    ctx.save();
    ctx.translate(reach * gap, reach * rise);
    drawPuppet(ctx, food, plus({ ...pose, flip: flip * side }, also));
    ctx.restore();
    if (!style.over) return;
    ctx.save();
    ctx.translate(gap, rise);
    style.over(ctx, t);
    ctx.restore();
  },
  /** Its victim, at the same `t`. `side` is where the attacker stands, `gap` how far. */
  fall: (ctx, food, t, { side = -1, gap = 0 } = {}) => style.fall(ctx, food, t, { side, gap }),
  ghost: (ctx, food, t, flip = 1, also) => drawPuppet(ctx, food, plus({ ...style.ghost(food, t), flip }, also)),
  /** Thrown out by a vote. */
  bin: (ctx, food, t) => drawBin(ctx, food, style.bin(t)),
});

// The style of the whole game. Two others are ready, styles/gelatine.js and styles/papier.js: import one of them instead.
const CHOSEN = momentsOf(demarche);
const CALM = momentsOf(calme);
const stillness = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
export const moments = () => (stillness?.matches ? CALM : CHOSEN);
