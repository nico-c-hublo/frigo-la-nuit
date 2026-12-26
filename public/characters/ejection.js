// Someone leaves the game: the picture that goes with the verdict, on the phones and on the TV.
import { loadBin } from './bin.js';
import { moments } from './moments.js';
import { FOODS } from './puppet.js';

const LASTS_MS = 4000; // then nothing moves any more
const VIEW = { top: -300, bottom: 236 }; // what we see of the scene, in the units of the characters

/** Starts as soon as it is on the page. Its size comes from the style sheet. */
export function binOf(character) {
  const canvas = Object.assign(document.createElement('canvas'), { className: 'bin' });
  const ctx = canvas.getContext('2d');
  let since = null;
  function frame(now) {
    if (!canvas.isConnected) return;
    since ??= now;
    const [w, h] = [canvas.clientWidth, canvas.clientHeight].map((size) => Math.round(size * Math.min(devicePixelRatio || 1, 2)));
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
    const zoom = h / (VIEW.bottom - VIEW.top);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.setTransform(zoom, 0, 0, zoom, w / 2 - 100 * zoom, -VIEW.top * zoom);
    moments().bin(ctx, FOODS[character], (now - since) / 1000);
    if (now - since < LASTS_MS) requestAnimationFrame(frame);
  }
  loadBin().then(() => requestAnimationFrame(frame));
  return canvas;
}
