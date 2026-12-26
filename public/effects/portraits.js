// The pictures that move in the notices of the phone: ourselves, at the end of a round, or once we are a ghost.
import { sceneOf } from '../characters/ejection.js';
import { moments } from '../characters/moments.js';
import { FOODS, drawDead, drawPuppet } from '../characters/puppet.js';
import { clamp, elastic, mix, smooth } from '../characters/shapes.js';

/** Jumps for joy, arms up. `t` in seconds. */
export function joy(food, t, { mould = 0 } = {}) {
  const beat = t * 1.9;
  const up = Math.abs(Math.sin(beat * Math.PI));
  const down = clamp(1 - up * 3.2);
  const side = Math.floor(beat) % 2 ? 1 : -1;
  return {
    y: -52 * up, rot: 0.1 * side * up, sy: 1 + 0.08 * up - 0.14 * down, sx: 1 - 0.05 * up + 0.12 * down, mould,
    arms: [{ x: -84, y: food.arms[2] - 78 + 10 * Math.sin(t * 16), bend: 0.15 }, { x: 84, y: food.arms[2] - 78 - 10 * Math.sin(t * 16), bend: 0.15 }],
    legs: [{ x: -14 * up, y: -6 * up, rot: 0.4 * up }, { x: 14 * up, y: -6 * up, rot: -0.4 * up }],
    eyes: mould ? null : 'happy', mouth: 'grin', brows: 0, lid: 0.35 * up, top: { rot: -0.16 * side * up }, roe: [-20 * up, -30 * up, -18 * up],
  };
}

/** Sinks, and sighs. */
export function gloom(food, t, { mould = 0 } = {}) {
  const k = smooth(t / 0.7);
  const sigh = Math.sin(t * 1.7);
  return {
    y: 0, rot: 0.05 * k * sigh, sy: 1 - 0.13 * k - 0.02 * sigh, sx: 1 + 0.08 * k + 0.012 * sigh, mould,
    arms: [{ x: -34, y: food.arms[2] + mix(28, 62, k), bend: 0.1 }, { x: 34, y: food.arms[2] + mix(28, 62, k), bend: 0.1 }],
    eyes: t % 3.4 > 3.2 ? 'shut' : null, look: [0, 7 * k], mouth: 'worried', brows: 1, top: { rot: 0.22 * k, bend: 0.1 * k },
  };
}

export const partyOf = (character, { isWon, isMould }) =>
  sceneOf((ctx, t) => drawPuppet(ctx, FOODS[character], (isWon ? joy : gloom)(FOODS[character], t, { mould: isMould ? 1 : 0 })), { left: -70, right: 270, top: -70, bottom: 236, lasts: 30 });

/** The ghost pulls itself out of what is left. */
export const hauntOf = (character) =>
  sceneOf((ctx, t) => {
    const food = FOODS[character];
    const k = clamp((t - 0.25) / 0.9);
    drawDead(ctx, food, { sy: 0.7 + 0.3 * elastic(t / 0.5) });
    if (k <= 0) return;
    ctx.save();
    ctx.globalAlpha = smooth(k * 1.6);
    ctx.translate(100, 190 - 96 * elastic(k, 1.5));
    ctx.scale(mix(0.3, 0.92, smooth(k)), mix(1.5, 0.92, smooth(k)));
    ctx.translate(-100, -190 + 6 * Math.sin(t * 2));
    moments().ghost(ctx, food, t);
    ctx.restore();
  }, { left: -90, right: 290, top: -190, bottom: 246, lasts: 12 });
