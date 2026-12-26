// The pictures of the game, for the pages that show the whole fridge: the dashboard and the film on the TV.
import { CHARACTERS } from '/shared/characters.js';
import { DECOR } from '/shared/map.js';

const POSES = ['idle', 'walk', 'walk2', 'mould', 'ghost', 'dead'];

const loadImage = (name) =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve([name, image]);
    image.onerror = () => reject(new Error(`Image introuvable : ${name}`));
    image.src = `/sprites/${name}.svg`;
  });

export async function loadImages() {
  const names = [
    ...CHARACTERS.flatMap(({ id }) => POSES.map((pose) => `${id}-${pose}`)),
    ...DECOR.map(({ sprite }) => `decor/${sprite}`),
  ];
  const loaded = await Promise.all([...names.map(loadImage), document.fonts.load('600 20px Fredoka').catch(() => {})]);
  return new Map(loaded.slice(0, names.length));
}

/** Drawing the vectors again at every frame is slow: keep a bitmap of each size in use. */
export function createStamps(images) {
  let cache = new Map();
  return (ctx, name, x, y, w, h) => {
    const image = images.get(name);
    if (!image) return;
    const zoom = ctx.getTransform().a;
    const px = Math.ceil((Math.abs(h * zoom)) / 16) * 16;
    const key = `${name} ${px}`;
    if (!cache.has(key)) {
      if (cache.size > 400) cache = new Map();
      const copy = document.createElement('canvas');
      copy.height = px;
      copy.width = Math.ceil((px * w) / h);
      copy.getContext('2d').drawImage(image, 0, 0, copy.width, copy.height);
      cache.set(key, copy);
    }
    ctx.drawImage(cache.get(key), x, y, w, h);
  };
}
