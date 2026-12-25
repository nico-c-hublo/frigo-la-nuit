// The fridge as the players see it: sets, objects, snow and steam, lights, night.
// Everything that does not move is drawn once, then kept as pictures.
import { CORRIDORS, ROOMS, WORLD } from '/shared/map.js';
import { litArea } from '/shared/vision.js';
import { Brush, dice, fade } from './scenery/brush.js';
import { OBJECTS, cube } from './scenery/objects.js';
import { NUIT_NOIRE, VEILLEUSE } from './scenery/sets.js';

export { NUIT_NOIRE, VEILLEUSE };

const RISE = 142; // how far the tallest bottle goes above the foot of the back wall
const WALL_SEEN = 52; // the light climbs up the back walls
export const MAX_SCALE = 4.5; // pixels per unit, in the pictures we keep
const MAX_PIXELS = 24e6; // kept in memory, all pictures together: 96 MB
const NIGHT_STEP = 5; // the night is drawn small then enlarged: the edge of the light turns soft, for free

const roomBox = (r) => ({ x: r.x - 34, y: r.y - RISE, w: r.w + 68, h: r.h + RISE + 30 });
const corridorBox = (c) => ({ x: c.x - 10, y: c.y - 58, w: c.w + 20, h: c.h + 84 });
const VOID = { x: WORLD.x - 300, y: WORLD.y - 300, w: WORLD.w + 600, h: WORLD.h + 600 };
const seen = (box, view) => box.x < view.x + view.w && box.x + box.w > view.x && box.y < view.y + view.h && box.y + box.h > view.y;

/** What `camera` sees, plus the back walls standing above the floor it sees. */
export function litPath(camera, radius) {
  const points = litArea(camera, radius);
  const path = new Path2D();
  for (const { x, y } of points) path.lineTo(x, y);
  path.closePath();
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length];
    const wall = a.y < camera.y && Math.abs(a.y - b.y) < 0.01 && b.x > a.x;
    if (wall) path.rect(a.x - 0.3, a.y - WALL_SEEN, b.x - a.x + 0.6, WALL_SEEN + 0.4);
  });
  return path;
}

export function createScenery() {
  const pictures = new Map(); // least recently used first
  let pixels = 0;
  let frame = 0;
  // Labels drawn before their font arrived would stay wrong.
  document.fonts.addEventListener('loadingdone', () => {
    pictures.clear();
    pixels = 0;
  });

  function forget(id, { canvas }) {
    pixels -= canvas.width * canvas.height;
    pictures.delete(id);
    canvas.width = 0; // phones are slow to give the memory back otherwise
  }

  /** Draws a piece of the set, from memory when we have it at this scale. `box` is in map units. */
  function put(ctx, key, box, scale, paint) {
    const id = `${key}@${scale}`;
    let picture = pictures.get(id);
    if (picture) pictures.delete(id);
    else {
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(box.w * scale);
      canvas.height = Math.ceil(box.h * scale);
      const own = canvas.getContext('2d');
      own.scale(scale, scale);
      own.translate(-box.x, -box.y);
      paint(own, canvas);
      picture = { canvas };
      pixels += canvas.width * canvas.height;
      for (const [other, old] of pictures) {
        // Never what this very frame needs, or it would be drawn again at each frame.
        if (pixels <= MAX_PIXELS || old.frame === frame) break;
        forget(other, old);
      }
    }
    picture.frame = frame;
    pictures.set(id, picture);
    ctx.drawImage(picture.canvas, box.x, box.y, box.w, box.h);
  }

  const visibleRooms = (view) => Object.entries(ROOMS).filter(([, r]) => seen(roomBox(r), view));

  /** Background, rooms and corridors. First call of each frame. */
  function drawSet(ctx, set, view, scale, t, temperature) {
    frame++;
    put(ctx, `${set.id}/void`, VOID, 0.7, (c) => set.void(new Brush(c, set.brush)));
    const rooms = visibleRooms(view);
    for (const [id, r] of rooms) {
      const box = roomBox(r);
      put(ctx, `${set.id}/${id}`, box, scale, (c, canvas) => set.room(c, id, r, { canvas, box, scale }));
    }
    CORRIDORS.forEach((c, i) => {
      const box = corridorBox(c);
      if (seen(box, view)) put(ctx, `${set.id}/corridor ${i}`, box, scale, (own) => set.corridor(new Brush(own, set.brush), c));
    });
    for (const [id, r] of rooms) {
      const b = new Brush(ctx, set.brush);
      b.at(r.x, r.y, () => set.live(b, id, t, { temperature }));
    }
  }

  // Objects stay a little clearer than the rest in the dark.
  const objectBrush = (ctx, { brush }) => new Brush(ctx, { ...brush, noir: brush.noir && { ...brush.noir, keep: 0.62 } });

  /** `d` is one of DECOR. */
  function drawObject(ctx, set, d, scale) {
    put(ctx, `${set.id}/object ${d.sprite}`, { x: d.x - 6, y: d.y - 6, w: d.w + 12, h: d.h + 14 }, scale, (own) => {
      const b = objectBrush(own, set);
      b.at(d.x, d.y, () => OBJECTS[d.sprite](b));
    });
  }

  /** Two ice cubes in someone's arms, `x` and `y` at the bottom of the pile. */
  function drawIce(ctx, set, x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    put(ctx, `${set.id}/ice`, { x: -15, y: -18, w: 30, h: 22 }, scale, (own) => {
      const b = objectBrush(own, set);
      b.at(-5.5, 0, () => cube(b, 0, 0, 22, -0.12), { scale: 0.5 });
      b.at(6, 0.5, () => cube(b, 0, 0, 22, 0.1), { scale: 0.5 });
    });
    ctx.restore();
  }

  /** What floats in the rooms, and what stands at their front edge. */
  function drawAir(ctx, set, view, scale, t) {
    for (const [id, r] of visibleRooms(view)) {
      put(ctx, `${set.id}/front ${id}`, { x: r.x, y: r.y + r.h - 24, w: r.w, h: 28 }, scale, (own) => {
        const b = new Brush(own, set.brush);
        b.at(r.x, r.y, () => set.front(b, id, r));
      });
      const weather = set.weather(id);
      if (weather) drawWeather(ctx, weather, r, t);
    }
  }

  function drawLights(ctx, set, view, t, strength) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (const [id, r] of visibleRooms(view)) {
      for (const light of set.lights(id)) {
        const s = light.s * strength * (light.beat ? 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 2.6)) : 1);
        const [x, y] = [r.x + light.x, r.y + light.y];
        const glow = ctx.createRadialGradient(x, y, 0, x, y, light.r);
        glow.addColorStop(0, fade(light.colour, s));
        glow.addColorStop(0.5, fade(light.colour, s * 0.35));
        glow.addColorStop(1, fade(light.colour, 0));
        ctx.fillStyle = glow;
        ctx.fillRect(x - light.r, y - light.r, 2 * light.r, 2 * light.r);
      }
    }
    ctx.restore();
  }

  const mask = document.createElement('canvas').getContext('2d');
  const soft = document.createElement('canvas').getContext('2d');
  const fit = ({ canvas }, w, h) => {
    if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
  };

  /** Night everywhere except in `lit`, which fades out towards its radius. `ctx` is in screen pixels. */
  function drawNight(ctx, set, { width, height, zoom, camera, radius, lit }) {
    const { colour, mode, strength } = set.night;
    const [w, h] = [Math.ceil(width / NIGHT_STEP), Math.ceil(height / NIGHT_STEP)];
    fit(mask, w, h);
    fit(soft, 2 * w, 2 * h);
    const k = zoom / NIGHT_STEP;
    mask.setTransform(1, 0, 0, 1, 0, 0);
    mask.globalCompositeOperation = 'source-over';
    mask.fillStyle = colour;
    mask.fillRect(0, 0, w, h);
    mask.globalCompositeOperation = 'destination-out';
    mask.setTransform(k, 0, 0, k, width / 2 / NIGHT_STEP - camera.x * k, height / 2 / NIGHT_STEP - camera.y * k);
    const light = mask.createRadialGradient(camera.x, camera.y, radius * 0.6, camera.x, camera.y, radius);
    light.addColorStop(0, '#000');
    light.addColorStop(0.6, 'rgb(0 0 0 / 0.7)');
    light.addColorStop(1, 'transparent');
    mask.fillStyle = light;
    mask.fill(lit);
    // Enlarged in two steps, or the squares would show.
    soft.clearRect(0, 0, 2 * w, 2 * h);
    soft.imageSmoothingQuality = 'high';
    soft.drawImage(mask.canvas, 0, 0, 2 * w, 2 * h);
    ctx.save();
    ctx.globalAlpha = strength;
    ctx.globalCompositeOperation = mode;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(soft.canvas, 0, 0, w * NIGHT_STEP, h * NIGHT_STEP);
    ctx.restore();
  }

  return { drawSet, drawObject, drawIce, drawAir, drawLights, drawNight };
}

/** Snow, dust, steam… Positions depend on time only: nothing to remember. */
function drawWeather(ctx, { kind, n, colour = '#ffffff' }, r, t) {
  const d = dice(r.x + r.y);
  ctx.save();
  ctx.beginPath();
  ctx.rect(r.x + 4, r.y - 40, r.w - 8, r.h + 36);
  ctx.clip();
  const loop = (v, size) => ((v % size) + size) % size;
  for (let i = 0; i < n; i++) {
    const [px, py, k, phase] = [d.in(0, r.w), d.in(0, r.h + 40), d.in(0.5, 1), d.in(0, 6.28)];
    if (kind === 'snow') {
      ctx.fillStyle = fade('#ffffff', 0.55 + 0.4 * k);
      ctx.beginPath();
      ctx.arc(r.x + loop(px + 8 * Math.sin(t * 0.7 + phase) + t * 4, r.w), r.y - 40 + loop(py + t * 15 * k, r.h + 40), 0.9 + 1.5 * k, 0, 7);
      ctx.fill();
    } else if (kind === 'dust') {
      ctx.fillStyle = fade(colour, 0.22 + 0.3 * (0.5 + 0.5 * Math.sin(t + phase)));
      ctx.beginPath();
      ctx.arc(r.x + loop(px + 14 * Math.sin(t * 0.22 + phase), r.w), r.y - 40 + loop(py - t * 3 * k, r.h + 40), 0.6 + 0.9 * k, 0, 7);
      ctx.fill();
    } else if (kind === 'wind') {
      const x = r.x + loop(px - t * 130 * k, r.w + 60) - 30;
      const y = r.y + loop(py, r.h - 20) + 6 * Math.sin(t * 2 + phase);
      ctx.strokeStyle = fade('#F4FBFE', 0.2 + 0.2 * k);
      ctx.lineWidth = 1.1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 13, y - 4, x + 26 * k + 8, y);
      ctx.stroke();
    } else if (kind === 'steam') {
      const age = loop(t * 0.24 * k + phase, 1);
      const [sx, sy] = i % 2 ? [52, 150] : [142, 48];
      const g = 7 + 24 * age;
      const x = r.x + sx + (px / r.w - 0.5) * 36 + 10 * age;
      const y = r.y + sy - 62 * age;
      const puff = ctx.createRadialGradient(x, y, 0, x, y, g);
      puff.addColorStop(0, fade('#E9EEF0', 0.24 * Math.sin(Math.PI * age)));
      puff.addColorStop(1, fade('#E9EEF0', 0));
      ctx.fillStyle = puff;
      ctx.fillRect(x - g, y - g, 2 * g, 2 * g);
    } else if (kind === 'bubbles') {
      const age = loop(t * 0.13 * k + phase, 1);
      ctx.strokeStyle = fade('#ffffff', 0.6 * Math.sin(Math.PI * age));
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(r.x + (px < r.w / 2 ? 14 + px * 0.6 : r.w - 14 - (r.w - px) * 0.6) + 2 * Math.sin(t * 2 + phase), r.y + 4 - 100 * age, 1 + 1.6 * k, 0, 7);
      ctx.stroke();
    } else if (kind === 'fireflies') {
      const x = r.x + loop(px + 26 * Math.sin(t * 0.4 * k + phase), r.w);
      const y = r.y - 36 + loop(py + 18 * Math.cos(t * 0.5 * k + phase * 2), r.h + 30);
      const on = Math.max(0, Math.sin(t * 1.4 * k + phase));
      for (const [size, a] of [[6, 0.22], [1.5, 0.95]]) {
        ctx.fillStyle = fade('#F2FF9A', a * on);
        ctx.beginPath();
        ctx.arc(x, y, size, 0, 7);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}
