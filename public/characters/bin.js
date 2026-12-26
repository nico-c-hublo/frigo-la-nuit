// The bin of the vote, in two layers: whoever is thrown out falls between them.
import { INK, drawPuppet } from './puppet.js';
import { TAU, clamp, noise } from './shapes.js';

const BIN = { w: 268, h: 298, ground: 226 }; // in the units of the characters

const images = {};
const load = (name) =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve((images[name] = image));
    image.onerror = () => reject(new Error(`Image introuvable : ${name}`));
    image.src = new URL(`../sprites/${name}.svg`, import.meta.url);
  });
let loading = null;
export const loadBin = () => (loading ??= Promise.all([load('poubelle'), load('poubelle-dos')]));

export function drawLayer(ctx, name, { sx = 1, sy = 1, rot = 0 } = {}) {
  if (!images[name]) return;
  ctx.save();
  ctx.translate(100, BIN.ground);
  ctx.rotate(rot);
  ctx.scale(sx, sy);
  ctx.drawImage(images[name], -BIN.w / 2, -BIN.h, BIN.w, BIN.h);
  ctx.restore();
}

/** The last goodbye, from inside the bin. */
function drawHand(ctx, food, { up, sway }) {
  const [x, y] = [112 + 26 * sway, 20 - 190 * up];
  ctx.beginPath();
  ctx.moveTo(108, 40);
  ctx.quadraticCurveTo(106, y + 70, x, y);
  Object.assign(ctx, { strokeStyle: INK, lineWidth: 11, lineCap: 'round' });
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, 15, 0, TAU);
  Object.assign(ctx, { fillStyle: food.main, lineWidth: 6 });
  ctx.fill();
  ctx.stroke();
}

/** Someone made of paper, crumpled. */
function drawBall(ctx, food, { x, y, rot }) {
  ctx.save();
  ctx.translate(100 + x, 130 + y);
  ctx.rotate(rot);
  ctx.lineJoin = 'round';
  const at = (i, r) => [r * Math.cos((i / 11) * TAU), r * Math.sin((i / 11) * TAU)];
  ctx.beginPath();
  for (let i = 0; i < 11; i++) ctx.lineTo(...at(i, 40 + 12 * noise(i + 4)));
  ctx.closePath();
  Object.assign(ctx, { fillStyle: '#FFFFFF', strokeStyle: '#FFFFFF', lineWidth: 14 });
  ctx.stroke();
  Object.assign(ctx, { fillStyle: food.main, strokeStyle: INK, lineWidth: 6 });
  ctx.fill();
  ctx.stroke();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  for (const i of [1, 2.4, 3]) ctx.lineTo(...at(i, i === 2.4 ? 12 : 60));
  ctx.fill();
  ctx.lineWidth = 4;
  for (const [a, b] of [[0, 4], [2, 7], [5, 9], [8, 1]]) {
    ctx.beginPath();
    ctx.moveTo(...at(a, 48));
    ctx.lineTo(...at(a + 2, 10));
    ctx.lineTo(...at(b, 48));
    ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath();
  for (const s of [1, -1]) {
    ctx.moveTo(-8 * s - 10, -8);
    ctx.lineTo(8 * s - 10, 8);
  }
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.restore();
}

/** What comes out of the bin once it has swallowed. `since` in seconds. */
function drawBubble(ctx, food, since) {
  const k = clamp(since / 1.1);
  if (k === 1) return;
  ctx.beginPath();
  ctx.arc(100 + 14 * Math.sin(k * 9), -80 - 130 * k, 10 + 26 * Math.min(1, k * 2.5), 0, TAU);
  Object.assign(ctx, { fillStyle: 'rgb(255 255 255 / 0.35)', strokeStyle: food.main, lineWidth: 6 });
  ctx.fill();
  ctx.stroke();
}

/** `script` comes from a style: {pose, bin}, and if it wants to {hand, ball, bubble}. */
export function drawBin(ctx, food, { pose, bin, hand, ball, bubble }) {
  drawLayer(ctx, 'poubelle-dos', bin);
  if (pose) drawPuppet(ctx, food, pose);
  if (ball) drawBall(ctx, food, ball);
  if (hand?.up > 0) drawHand(ctx, food, hand);
  drawLayer(ctx, 'poubelle', bin);
  if (typeof bubble === 'number') drawBubble(ctx, food, bubble);
}
