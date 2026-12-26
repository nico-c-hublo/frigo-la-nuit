import { CHARACTERS } from '/shared/characters.js';
import { DECOR, ROOMS, TILE, WORLD } from '/shared/map.js';
import { LOOK } from '/shared/rules.js';
import { SCALE, createCast } from './characters/cast.js';
import { out } from './characters/shapes.js';
import { TITLE_FONT, box, drawFloor } from './floor.js';
import { EMBLEMS, NUDGE, spriteOf } from './pictograms.js';
import { MAX_SCALE, NUIT_NOIRE, VEILLEUSE, createScenery, litPath } from './scenery.js';

// Everyone sees the same surface of map, whatever the shape of their screen.
export const VIEW_AREA = 460 * 270;

const INK = '#10242E';
const NIGHT = '#0C1C25';
const YOLK = '#FFB703';
const TARGET = '#E63B30';
const POSES = ['idle', 'ghost']; // on the map: there, characters do not move
const MAP_TILE = 44; // px: large enough to be recognised, and touched
const REFLECTION = 0.2; // of the characters, on a wet floor
export const NAME_AT = 43; // above the feet: most leaps end under it
const LEAP = 60; // how far outside of the screen someone may stand, and still be seen in part
const LABEL_FONTS = ['600 20px Fredoka', '400 20px "Caveat Brush"', '400 20px Shrikhand', '400 20px "Alfa Slab One"'];
const stillness = matchMedia('(prefers-reduced-motion: reduce)');

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Image introuvable : ${src}`));
    image.src = src;
  });
}

export async function createRenderer(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const scenery = createScenery();
  const cast = createCast();
  const images = {};
  const objects = new Map(DECOR.map(({ id, sprite }) => [id ?? sprite, `/sprites/${spriteOf(id ?? sprite)}.svg`]));
  await Promise.all([
    ...[...objects].map(async ([id, src]) => objects.set(id, await loadImage(src))),
    ...CHARACTERS.flatMap(({ id }) =>
      POSES.map(async (pose) => (images[`${id}-${pose}`] = await loadImage(`/sprites/${id}-${pose}.svg`))),
    ),
    ...LABEL_FONTS.map((font) => document.fonts.load(font, 'Aéœ').catch(() => {})),
  ]);

  let width = 0;
  let height = 0;
  let ratio = 1;
  let zoom = 1;
  let scale = 1; // pixels per unit of the scenery

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    zoom = Math.sqrt((width * height) / VIEW_AREA);
    // By steps, so that dragging the edge of the window does not redraw every room each time.
    scale = Math.min(MAX_SCALE, Math.max(0.5, Math.ceil(zoom * ratio * 2) / 2));
  }
  addEventListener('resize', resize);
  resize();

  /** An object on the map, in a square of `side` around (x, y). */
  function drawFitted(image, x, y, side) {
    const k = side / Math.max(image.naturalWidth, image.naturalHeight);
    const [w, h] = [image.naturalWidth * k, image.naturalHeight * k];
    ctx.drawImage(image, x - w / 2, y - h / 2, w, h);
  }

  function drawRing(x, y, size, colour) {
    ctx.beginPath();
    ctx.ellipse(x, y - 1, size, size * 0.4, 0, 0, 2 * Math.PI);
    ctx.lineWidth = 2;
    ctx.strokeStyle = colour;
    ctx.stroke();
  }

  function drawCharacter(player, targeted, set) {
    if (targeted) drawRing(player.x, player.y, 15, TARGET);
    const { marked, learning } = player;
    const over = player.ice ? (to, warp) => drawIce(to, warp, set) : undefined;
    const isGhost = player.look === LOOK.ghost;
    cast.draw(ctx, player, { alpha: isGhost ? 0.75 * player.alpha : player.alpha, reflection: set.mirror ? REFLECTION : 0, also: { over, marked, learning } });
  }

  /** Held against the belly: it leaps with whoever carries it. */
  function drawIce(to, warp, set) {
    warp(100, 200);
    to.save();
    to.translate(out[0], out[1]);
    to.scale(1 / SCALE, 1 / SCALE);
    scenery.drawIce(to, set, 0, 0, scale);
    to.restore();
  }

  /** Where one of our tasks waits, or a repair. Drawn over the darkness: we know the fridge by heart. */
  function drawMarker({ x, top, near, urgent }, now) {
    const y = top - 12 + 2 * Math.sin(now / 250);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, near ? 10 : 8, 0, 2 * Math.PI);
    ctx.fillStyle = urgent ? TARGET : YOLK;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.stroke();
    if (urgent) ctx.strokeStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(x, y - 4);
    ctx.lineTo(x, y + 0.5);
    ctx.moveTo(x, y + 4);
    ctx.lineTo(x, y + 4.1);
    ctx.lineCap = 'round';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.lineCap = 'butt';
  }

  function drawName(player, targeted) {
    ctx.globalAlpha = player.alpha;
    // Constant size on screen, whatever the zoom.
    const px = 1 / zoom;
    ctx.font = `600 ${14 * px}px ${TITLE_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const w = ctx.measureText(player.name).width + 14 * px;
    const y = player.y - NAME_AT - 11 * px;
    box(ctx, player.x - w / 2, y - 11 * px, w, 22 * px, 11 * px, player.self ? YOLK : targeted ? TARGET : 'rgb(12 28 37 / 0.8)');
    ctx.fillStyle = player.self ? INK : '#FFFFFF';
    ctx.fillText(player.name, player.x, y + px);
    ctx.globalAlpha = 1;
  }

  function drawStick(stick, reach) {
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    for (const [x, y, r] of [[stick.baseX, stick.baseY, reach + 16], [stick.baseX + stick.x, stick.baseY + stick.y, 24]]) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 2 * Math.PI);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  /**
   * `players` are {id, character, name, x, y, facing, moving, look, ice, alpha, self, marked, learning}, `bodies` {id, character, x, y},
   * `markers` {id, at, x, y, top, near, urgent}: the tasks left to do, and the repairs.
   * `overview`: null, or {left, top, right, bottom} to show the whole map there instead.
   * `radius` is how far the camera sees, or null when nothing is hidden.
   * `spread`: whom we are contaminating, {to: id, u, after}, or null.
   * `dark` turns the light of the fridge off, `temperature` is what its display says.
   * Returns a function that gives the pixels of a place in the fridge, on this picture.
   */
  function draw({ players: everyone, bodies, markers, camera, radius, targetId, reportId, spread, stick, reach, overview, dark, temperature, now }) {
    const players = cast.update(everyone, bodies, now / 1000);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.fillStyle = NIGHT;
    ctx.fillRect(0, 0, width, height);

    if (overview) {
      const { left, top, right, bottom } = overview;
      const scale = Math.max(0.1, Math.min((right - left) / WORLD.w, (bottom - top) / WORLD.h));
      const [w, h] = [WORLD.w * scale, WORLD.h * scale];
      const corner = { x: (left + right - w) / 2, y: (top + bottom - h) / 2 };
      ctx.translate(corner.x, corner.y);
      ctx.scale(scale, scale);
      ctx.translate(-WORLD.x, -WORLD.y);
      drawFloor(ctx, Math.min(40, 11 / scale));
      ctx.lineWidth = 2 / scale;
      ctx.strokeStyle = INK;
      ctx.globalAlpha = 0.55;
      for (const [id, room] of Object.entries(ROOMS)) drawFitted(objects.get(EMBLEMS[id]), room.x + 26 + 15 / scale, room.y + room.h - 20 - 15 / scale, 30 / scale);
      ctx.globalAlpha = 1;
      const side = MAP_TILE / scale;
      for (const { id, at, urgent, ...marker } of markers) {
        const y = marker.y + (NUDGE[id] ?? 0);
        const x = Math.max(WORLD.x + side / 2, Math.min(WORLD.x + WORLD.w - side / 2, marker.x));
        box(ctx, x - side / 2, y - side / 2, side, side, 11 / scale, urgent ? TARGET : YOLK, INK);
        drawFitted(objects.get(at ?? id), x, y, side * 0.74);
      }
      const me = everyone.find((p) => p.self);
      if (me) {
        const pose = me.look === LOOK.ghost ? 'ghost' : 'idle';
        const [w, h] = [38 / scale, 40 / scale];
        ctx.drawImage(images[`${me.character}-${pose}`], me.x - w / 2, me.y - h * 0.8, w, h);
      }
      return ({ x, y }) => ({ x: corner.x + (x - WORLD.x) * scale, y: corner.y + (y - WORLD.y) * scale });
    }

    const set = dark ? NUIT_NOIRE : VEILLEUSE;
    const t = stillness.matches ? 0 : now / 1000;
    const view = { x: camera.x - width / 2 / zoom, y: camera.y - height / 2 / zoom, w: width / zoom, h: height / zoom };
    const near = DECOR.filter((d) => d.x < view.x + view.w && d.x + d.w > view.x && d.y < view.y + view.h && d.y + d.h > view.y);
    const lit = radius && litPath(camera, radius);
    const aim = () => {
      ctx.translate(width / 2, height / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-camera.x, -camera.y);
    };
    ctx.save();
    aim();
    scenery.drawSet(ctx, set, view, scale, t, temperature);
    for (const d of near) scenery.drawObject(ctx, set, d, scale);
    scenery.drawAir(ctx, set, view, scale, t);
    ctx.restore();
    if (lit) scenery.drawNight(ctx, set, { width, height, zoom, camera, radius, lit });
    ctx.save();
    aim();
    scenery.drawLights(ctx, set, view, t, set.night.glow * (lit ? 1 : 0.5));

    // Characters are drawn over the darkness: the server only sends those we can see, and
    // their heads would otherwise vanish against the wall behind them.
    const standing = [
      ...bodies.map((b) => ({
        x: b.x,
        y: b.y,
        paint() {
          if (b.id === reportId) drawRing(b.x, b.y, 21, YOLK);
          cast.drawBody(ctx, b);
        },
      })),
      ...players.map((p) => ({ x: p.x, y: cast.depth(p), paint: () => drawCharacter(p, p.id === targetId, set) })),
    ].filter(({ x, y }) => x > view.x - LEAP && x < view.x + view.w + LEAP && y > view.y - LEAP && y < view.y + view.h + LEAP);
    // An object with someone behind it is painted again, over them.
    const inFront = near.filter((d) =>
      !d.flat && standing.some((s) => s.y < d.y + d.h && s.y > d.y && s.x > d.x - TILE && s.x < d.x + d.w + TILE),
    ).map((d) => ({
      y: d.y + d.h,
      paint() {
        ctx.save();
        if (lit) ctx.clip(lit);
        scenery.drawObject(ctx, set, d, scale);
        ctx.restore();
      },
    }));
    // Lowest on screen is drawn last, so it passes in front.
    for (const thing of [...standing, ...inFront].sort((a, b) => a.y - b.y)) thing.paint();
    const [from, to] = [players.find((p) => p.self), spread && players.find((p) => p.id === spread.to)];
    if (from && to) cast.drawSpread(ctx, from, to, spread);
    for (const marker of markers) drawMarker(marker, now);
    for (const player of players) drawName(player, player.id === targetId);
    ctx.restore();
    if (stick.pointer !== null) drawStick(stick, reach);
    return ({ x, y }) => ({ x: width / 2 + (x - camera.x) * zoom, y: height / 2 + (y - camera.y) * zoom });
  }

  return { draw };
}
