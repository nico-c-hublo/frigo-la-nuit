// Shows the gesture in place of a sentence: a hand does it, until we do. It comes back if we stop for a while.
import { HAND } from './icons.js';

const LASTS_S = 1.7;
const RESTS_S = 0.7; // before doing it again
const BACK_AFTER_S = 4; // without a touch
const stillness = matchMedia('(prefers-reduced-motion: reduce)');

const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** The part of a line already gone through, `share` from 0 to 1. */
function begun(points, share) {
  const lengths = points.map((p, i) => (i ? gap(p, points[i - 1]) : 0));
  let left = lengths.reduce((sum, length) => sum + length, 0) * share;
  const done = [points[0]];
  for (let i = 1; i < points.length && left > 0; i++) {
    const [from, to] = [points[i - 1], points[i]];
    const k = Math.min(1, left / (lengths[i] || 1));
    done.push({ x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k });
    left -= lengths[i];
  }
  return done;
}

/** `path` gives the points {x, y} to go through; it is asked again each time, as the game may have moved on. */
export function createDemo(svg, path) {
  svg.insertAdjacentHTML(
    'beforeend',
    `<g pointer-events="none" visibility="hidden"><polyline stroke="#fff" stroke-width="7" stroke-dasharray="1 14"/><g stroke-width="3">${HAND}</g></g>`,
  );
  const layer = svg.lastElementChild;
  const [trail, hand] = layer.children;
  let idle = BACK_AFTER_S; // at once, the first time
  let time = 0;
  let points = null;

  return {
    touch() {
      idle = 0;
      points = null;
      layer.setAttribute('visibility', 'hidden');
    },
    frame(seconds) {
      idle += seconds;
      if (idle < BACK_AFTER_S) return;
      if (!points || time > LASTS_S + RESTS_S) {
        time = 0;
        points = path();
      }
      time += seconds;
      if (!points.length) return;
      const k = stillness.matches ? 1 : Math.min(1, time / LASTS_S);
      const done = begun(points, k * k * (3 - 2 * k));
      const { x, y } = done.at(-1);
      trail.setAttribute('points', done.map((p) => `${p.x},${p.y}`).join(' '));
      hand.setAttribute('transform', `translate(${x - 26} ${y - 12}) scale(1.5)`); // the tip of the finger is at (17, 8)
      if (layer !== svg.lastElementChild) svg.append(layer); // above what the game has added
      layer.setAttribute('visibility', 'visible');
    },
  };
}
