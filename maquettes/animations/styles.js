// The four ways to animate, behind the same functions: the three styles come from the game itself.
import { drawLayer, loadBin } from './characters/bin.js';
import germsDemarche from './characters/contamination/demarche.js';
import germsGelatine from './characters/contamination/gelatine.js';
import germsPapier from './characters/contamination/papier.js';
import { momentsOf } from './characters/moments.js';
import { FOODS, drawPuppet } from './characters/puppet.js';
import { clamp } from './characters/shapes.js';
import * as demarche from './characters/styles/demarche.js';
import * as gelatine from './characters/styles/gelatine.js';
import * as papier from './characters/styles/papier.js';

const images = {};
const load = (name) => new Promise((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve((images[name] = image));
  image.onerror = () => reject(new Error(`Image introuvable : ${name}`));
  image.src = `./sprites/${name}.svg`;
});
export const loaded = Promise.all([
  ...Object.keys(FOODS).flatMap((id) => ['idle', 'walk', 'walk2', 'mould', 'ghost', 'dead'].map((pose) => load(`${id}-${pose}`))),
  loadBin(),
]);

/** SVG redrawn at each frame is slow: keep a picture of it, large enough for every use here. */
const pictures = new Map();
function sprite(ctx, name, flip = 1) {
  if (!pictures.has(name)) {
    const canvas = Object.assign(document.createElement('canvas'), { width: 480, height: 500 });
    canvas.getContext('2d').drawImage(images[name], 0, 0, 480, 500);
    pictures.set(name, canvas);
  }
  ctx.save();
  ctx.translate(100, 0);
  ctx.scale(flip, 1);
  ctx.drawImage(pictures.get(name), -120, -10, 240, 250);
  ctx.restore();
}

/** The functions of the game. `marked` and `learn` can also start from the pose of another style. */
const complete = (id, style, germs) => ({
  id, name: style.name, pose: style.live, ...momentsOf(style, germs),
  marked: (ctx, actor, k, base) => drawPuppet(ctx, actor.food, germs.marked(actor, k, base)),
  learn: (ctx, actor, t, base) => drawPuppet(ctx, actor.food, germs.learn(actor, t, base)),
});

export const STYLES = {
  actuel: {
    id: 'actuel', name: 'Aujourd’hui',
    live: (ctx, { food, moving, t, facing }) => sprite(ctx, `${food.id}-${!moving ? 'idle' : Math.floor(t / 0.13) % 2 ? 'walk' : 'walk2'}`, facing),
    strike: (ctx, food, t, { gap }) => sprite(ctx, `${food.id}-mould`, Math.sign(gap) || 1),
    fall(ctx, food) {
      ctx.save();
      sprite(ctx, `${food.id}-dead`);
      ctx.restore();
    },
    ghost(ctx, food, t, flip = 1) {
      ctx.save();
      ctx.globalAlpha *= 0.75;
      ctx.translate(0, -20 + 13 * Math.sin(t / 0.35));
      sprite(ctx, `${food.id}-ghost`, flip);
      ctx.restore();
    },
    bin(ctx, food, t) {
      const k = clamp((t - 0.3) / 1.1) ** 2.2;
      drawLayer(ctx, 'poubelle-dos');
      ctx.save();
      ctx.translate(100, -30 - 163 * (1 - k));
      ctx.rotate((160 * Math.PI * k) / 180);
      ctx.translate(-100, -115);
      sprite(ctx, `${food.id}-idle`);
      ctx.restore();
      drawLayer(ctx, 'poubelle');
    },
  },
  gelatine: complete('gelatine', gelatine, germsGelatine),
  demarche: complete('demarche', demarche, germsDemarche),
  papier: complete('papier', papier, germsPapier),
};
export { CONTACT_S as CONTACT, FREEZE, LEARN, TURN, night } from './characters/contamination/stage.js';
export const REVEAL = 0.9; // seconds: REVEAL_MS in shared/rules.js
