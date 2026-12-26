// The pictures that move in the notices, on the phones and on the TV: where a vote leads, and who turns mouldy.
import { loadBin } from './bin.js';
import { FX, SHUT, TURN } from './contamination/stage.js';
import { moments } from './moments.js';
import { FOODS } from './puppet.js';
import { smooth } from './shapes.js';

/**
 * Starts as soon as it is on the page. Its size comes from the style sheet. `view`: what we see of the scene, in the
 * units of the characters, whose feet are at (100, 220). `lasts`: in seconds, then nothing moves any more.
 */
export function sceneOf(paint, { left, right, top, bottom, lasts }, ready = Promise.resolve()) {
  const canvas = Object.assign(document.createElement('canvas'), { className: 'scene' });
  const ctx = canvas.getContext('2d');
  let since = null;
  function frame(now) {
    if (!canvas.isConnected) return;
    since ??= now;
    const [w, h] = [canvas.clientWidth, canvas.clientHeight].map((size) => Math.round(size * Math.min(devicePixelRatio || 1, 2)));
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
    const zoom = Math.min(h / (bottom - top), w / (right - left));
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.setTransform(zoom, 0, 0, zoom, w / 2 - ((left + right) / 2) * zoom, h - bottom * zoom);
    paint(ctx, Math.min(lasts, (now - since) / 1000));
    if (now - since < lasts * 1000) requestAnimationFrame(frame);
  }
  ready.then(() => requestAnimationFrame(frame));
  return canvas;
}

export const binOf = (character) =>
  sceneOf((ctx, t) => moments().bin(ctx, FOODS[character], t), { left: -60, right: 260, top: -300, bottom: 236, lasts: 4 }, loadBin());

/** The view follows them, to end with the freezer in the middle. */
export const freezerOf = (character) =>
  sceneOf((ctx, t) => {
    ctx.translate(-FX * smooth((t - 0.8) / 1.1), 0);
    moments().freeze(ctx, FOODS[character], t);
  }, { left: -230, right: 430, top: -180, bottom: 236, lasts: SHUT });

export const turningOf = (character) =>
  sceneOf((ctx, t) => moments().turn(ctx, FOODS[character], t), { left: -60, right: 340, top: -90, bottom: 236, lasts: TURN });
