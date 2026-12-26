// The animations of the characters, moment by moment. A style (see styles/) only says which pose to take, and when.
// Everything is drawn in the units of the characters: 228 high, feet at (100, 220). Times are in seconds.
import { drawBin } from './bin.js';
import calmGerms from './contamination/calme.js';
import germs from './contamination/demarche.js';
import { frozen } from './contamination/stage.js';
import { drawPuppet } from './puppet.js';
import * as calme from './styles/calme.js';
import * as demarche from './styles/demarche.js';

const LANDS = 0.5; // seconds for what has just been stuck on someone to settle

const both = (a, b) => (a && b ? (...given) => [a, b].forEach((paint) => paint(...given)) : a ?? b);
/**
 * `also` is what the caller adds: {mould: 1 to show who they are, over: draws what they carry, legs}, and in the
 * contamination mode {marked, learning}: for how long they have been contaminated, or have known it.
 */
const plus = (pose, { mould, over, legs } = {}) => ({
  ...pose,
  mould: mould ?? pose.mould ?? 0,
  over: both(pose.over, over),
  legs: legs ?? pose.legs,
});

/** `sick`: what the contamination mode adds, see contamination/stage.js. */
export const momentsOf = (style, sick) => ({
  /** Standing still, running, turning round. `actor` comes from actor.js. */
  live(ctx, actor, also) {
    let pose = style.live(actor);
    if (also?.marked !== undefined) pose = sick.marked(actor, also.marked / LANDS, pose);
    if (also?.learning !== undefined) pose = sick.learn(actor, also.learning, pose);
    drawPuppet(ctx, actor.food, plus(pose, also));
  },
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
  /** From the source, whose feet are at `a`, to whoever it stays close to, at `b`. `u` goes from 0 to 1, then `after` from 0. */
  spread: (ctx, food, victim, how) => sick.spread(ctx, food, victim, how),
  /** Contaminated yesterday, mouldy today. */
  turn: (ctx, food, t) => drawPuppet(ctx, food, sick.turn(food, t)),
  /** Sent to the freezer by a vote, then in there. */
  freeze: (ctx, food, t) => sick.freeze(ctx, food, t),
  frozen,
});

// The style of the whole game. Two others are ready, gelatine.js and papier.js, in styles/ and in contamination/:
// import one of them instead.
const CHOSEN = momentsOf(demarche, germs);
const CALM = momentsOf(calme, calmGerms);
const stillness = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
export const moments = () => (stillness?.matches ? CALM : CHOSEN);
