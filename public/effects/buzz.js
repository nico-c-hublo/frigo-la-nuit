// The phone vibrates, where it can: Safari on iPhone does not let pages do it. A vibration is heard on a sofa: so only
// for what everyone is told at the same time, or for what a mould and the others do alike. Never for an attack.
import { CHOSEN } from './chosen.js';

const PATTERNS = {
  task: [22, 40, 34],
  light: [30, 50, 30, 60, 130],
  door: [160],
  mended: [30],
  meeting: [90, 70, 90, 70, 180],
  thud: [60],
  told: [40, 50, 120],
  won: [40, 50, 40, 50, 40, 50, 220],
  lost: [320],
};

export function buzz(name) {
  if (CHOSEN.buzz) navigator.vibrate?.(PATTERNS[name]);
}
