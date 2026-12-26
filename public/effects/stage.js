// A sheet over the page on which effects are played. It only works while there is something to show, and never takes
// a touch. A scene is {lasts, paint(ctx, t, view), id, isAmbient, end}: `t` in seconds, `lasts` may be Infinity. Of two
// scenes with the same `id`, the new one replaces the old.
import { noise } from '../characters/shapes.js';
import { strength } from './chosen.js';

const stillness = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
const AMBIENT_MS = 1000 / 30; // nothing but what breathes in the background: every other picture is enough
/** Has the device been asked for less motion? Then the game does as it did before these effects. */
export const isCalm = () => Boolean(stillness?.matches);

/** `frame(width, height)` gives {scale, x, y}, how the units of the scenes fall on the page; pixels when absent. */
export function createStage(canvas, { frame: frameOf = () => ({ scale: 1, x: 0, y: 0 }), sharpest = 2 } = {}) {
  const ctx = canvas.getContext('2d');
  let scenes = []; // {scene, since}
  let running = 0;
  let paintedAt = 0;

  function paint(now) {
    running = scenes.length ? requestAnimationFrame(paint) : 0;
    if (scenes.every(({ scene }) => scene.isAmbient) && scenes.length && now - paintedAt < AMBIENT_MS - 2) return;
    paintedAt = now;
    const ratio = Math.min(devicePixelRatio || 1, sharpest);
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    const [W, H] = [Math.round(w * ratio), Math.round(h * ratio)];
    if (canvas.width !== W || canvas.height !== H) Object.assign(canvas, { width: W, height: H });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const { scale, x, y } = frameOf(w, h);
    const view = { left: -x / scale, top: -y / scale, w: w / scale, h: h / scale };
    const over = [];
    for (const own of [...scenes]) {
      own.since ??= now;
      const t = Math.max(0, now - own.since) / 1000;
      if (t >= own.scene.lasts) {
        over.push(own);
        continue;
      }
      ctx.setTransform(ratio * scale, 0, 0, ratio * scale, ratio * x, ratio * y);
      ctx.save();
      own.scene.paint?.(ctx, t, view);
      ctx.restore();
    }
    for (const own of over) remove(own);
  }

  function remove(own) {
    if (!scenes.includes(own)) return;
    scenes = scenes.filter((other) => other !== own);
    own.scene.end?.();
    if (scenes.length) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  return {
    /** Returns what stops it. Nothing moves for whoever asked their device for less motion. */
    play(scene) {
      if (scene.id) for (const own of scenes.filter((other) => other.scene.id === scene.id)) remove(own);
      if (isCalm() && !scene.isCalm) {
        scene.end?.();
        return () => {};
      }
      const own = { scene, since: null };
      scenes.push(own);
      running ||= requestAnimationFrame(paint);
      return () => remove(own);
    },
    stop(id) {
      for (const own of scenes.filter(({ scene }) => id === undefined || scene.id === id)) remove(own);
    },
    has: (id) => scenes.some(({ scene }) => scene.id === id),
  };
}

/**
 * Shakes `elements`, and may bring them closer for an instant. `size` in pixels, `turn` in degrees, `punch` a share of
 * their size. They are slightly enlarged meanwhile, so that their edges do not show.
 */
export function shake(stage, elements, { size = 8, turn = 0, punch = 0, lasts = 0.5, id = 'shake' } = {}) {
  const k = strength.of;
  const seed = Math.random() * 100;
  const reset = () => {
    for (const { style } of elements) style.translate = style.rotate = style.scale = '';
  };
  stage.play({
    id,
    lasts,
    paint(ctx, t) {
      const left = (1 - t / lasts) ** 2;
      const n = Math.floor(t * 34);
      const at = (i) => (2 * noise(seed + n * 3 + i) - 1) * left * k;
      const zoom = 1 + punch * k * left + Math.min(0.03, (size * k * left) / 260);
      for (const { style } of elements) {
        style.translate = `${(at(0) * size).toFixed(2)}px ${(at(1) * size).toFixed(2)}px`;
        if (turn) style.rotate = `${(at(2) * turn).toFixed(3)}deg`;
        style.scale = zoom.toFixed(4);
      }
    },
    end: reset,
  });
}
