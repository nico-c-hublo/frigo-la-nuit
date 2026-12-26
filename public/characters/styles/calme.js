// For those who ask their device for less animation: nobody leaps nor spins, everything stays readable.
import { drawDead } from '../puppet.js';
import { footAt, rad } from '../shapes.js';

export const name = 'Calme';

export function live({ food, dist, go, facing }) {
  const foot = (i) => {
    const { x, y, rot } = footAt(dist / 46 + i / 2, 24, 18);
    return { x: food.legs[i] - 100 + go * x, y: go * y, rot: go * rot };
  };
  return { flip: facing, legs: go > 0.05 ? [foot(0), foot(1)] : null };
}

export const strike = () => ({ reach: 0, mould: 1 });
export const fall = (ctx, food) => drawDead(ctx, food);
export const ghost = () => ({ ghost: true, tail: { kind: 'jelly', t: 0 }, y: -20, mouth: 'o', brows: 0 });
export const bin = () => ({ pose: { y: -190, rot: rad(160), py: 120, legsTurn: true, shadow: 0, eyes: 'wide', mouth: 'worried' } });
