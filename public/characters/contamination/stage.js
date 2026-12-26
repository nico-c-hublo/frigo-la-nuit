// What the contamination mode adds to the animations, common to the styles: one file each, like those of ../styles/.
// What matters here is who may see what: `spread` and `marked` are for the source alone, `learn` and `turn` for the
// victim alone, `freeze` is for everybody, and does not tell which side they are on.
import { CONTACT_MS } from '/shared/rules.js';
import { FREEZER, flake, freezerBack, freezerDoor, ice } from './props.js';
import { drawPuppet } from '../puppet.js';
import { fract, key, mix, noise, out } from '../shapes.js';

export const CONTACT_S = CONTACT_MS / 1000;
export const LEARN = 2.9;
export const TURN = 3.2;
export const FREEZE = 7.4;
export const SHUT = 3.3; // in the middle of `freeze`: the door is closed, and the game stops there
/** How dark it is while someone is in the freezer: the same night in the three styles. */
export const night = (t) => key(t, [[1.9, 0], [2.5, 1], [3.5, 1], [4, 0]]);

export const HEAD = { carotte: [72, 66], oeuf: [100, 38], lait: [88, 44], tomate: [62, 76], fromage: [124, 62], aubergine: [80, 68], brocoli: [82, 40], yaourt: [86, 78], maki: [62, 76], chocolat: [78, 34] };
/** `base`: how this character moves, whatever style that comes from, so that the styles can be mixed. */
export const settled = (food, base) => ({ x: 0, y: 0, sx: 1, sy: 1, wave: 0, wavePhase: 0, look: [2, 1], ...base, arms: base.arms ?? [{ x: food.arms[0] - 115, y: food.arms[2] + 28 }, { x: food.arms[1] - 85, y: food.arms[2] + 28 }] });
export const between = (a, b, k) => ({ x: mix(a.x, b.x, k), y: mix(a.y, b.y, k) });
export const pulse = (t, length) => key(t, [[0, 0], [length * 0.25, 1], [length, 0]]);
/** Adds a drawing to those the pose already has. */
export const plus = (pose, more) => ({ ...pose, over(ctx, warp) { pose.over?.(ctx, warp); more(ctx, warp); } });
export const place = (warp, x, y) => { warp(x, y); return [out[0], out[1]]; };

/** The freezer and whoever is inside, from back to front. `inside(ctx)` is drawn between the back and the door. */
export const FX = 176;
export function freezer(ctx, t, { open, frost, inside, outside }) {
  const cold = night(t) * 0.012 * Math.sin(t * 70);
  const slam = [1.62, 1.95].reduce((sum, b) => sum + (t > b ? Math.exp(-9 * (t - b)) * Math.sin((t - b) * 42) : 0), 0);
  const shake = { rot: cold, sy: 1 - 0.035 * slam, sx: 1 + 0.02 * slam };
  freezerBack(ctx, 100 + FX, shake);
  if (inside) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(100 + FX - FREEZER.w / 2 - 700, -400, 700 + FREEZER.w - 26, 700);
    ctx.clip();
    inside();
    ctx.restore();
  }
  freezerDoor(ctx, 100 + FX, open, { ...shake, frost });
  outside?.();
  const dark = night(t);
  for (let i = 0; i < 7; i++) {
    const u = fract(t * 0.32 + noise(i + 3));
    flake(ctx, 100 + FX - 170 + 340 * noise(i + 12) + 14 * Math.sin(t * 2 + i), -170 + 380 * u, (8 + 7 * noise(i)) * dark * Math.sin(u * Math.PI), t + i, '#FFFFFF', 3.5);
  }
}

/** All night long in the block of ice, for whoever passes by. The same in the three styles. */
export function frozen(ctx, { food, t }) {
  const arms = [-74, 74].map((x) => ({ x, y: food.arms[2] - 34, bend: 0.2 }));
  drawPuppet(ctx, food, { arms, shadow: 0, eyes: 'wide', mouth: 'worried', brows: 1, look: [4 * Math.sin(t * 1.3), 0] });
  ice(ctx, 100, 0, 1);
}
