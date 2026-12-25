import { CHARACTERS } from '/shared/characters.js';
import { DECOR, TILE, WORLD } from '/shared/map.js';
import { LOOK } from '/shared/rules.js';
import { TITLE_FONT, box, drawFloor } from './floor.js';
import { MAX_SCALE, NUIT_NOIRE, VEILLEUSE, createScenery, litPath } from './scenery.js';

// Everyone sees the same surface of map, whatever the shape of their screen.
export const VIEW_AREA = 460 * 270;

const INK = '#10242E';
const NIGHT = '#0C1C25';
const YOLK = '#FFB703';
const TARGET = '#E63B30';
const POSES = ['idle', 'walk', 'walk2', 'mould', 'ghost', 'dead'];
const WALK_FRAME_MS = 130;

// Sprites are 240 x 250 with the feet at (120, 230).
const SPRITE_SCALE = 34 / 228;
const SPRITE = { w: 240 * SPRITE_SCALE, h: 250 * SPRITE_SCALE, footX: 120 * SPRITE_SCALE, footY: 230 * SPRITE_SCALE };

const REFLECTION = 0.2; // of the characters, on a wet floor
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
  const images = {};
  await Promise.all([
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
  let cache = new Map();

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    zoom = Math.sqrt((width * height) / VIEW_AREA);
    // By steps, so that dragging the edge of the window does not redraw every room each time.
    scale = Math.min(MAX_SCALE, Math.max(0.5, Math.ceil(zoom * ratio * 2) / 2));
    cache = new Map();
  }
  addEventListener('resize', resize);
  resize();

  /** SVG drawn once at the right size: redrawing the vector every frame is slow on phones. */
  function bitmap(name, w, h) {
    if (!cache.has(name)) {
      const copy = document.createElement('canvas');
      copy.width = Math.ceil(w * zoom * ratio);
      copy.height = Math.ceil(h * zoom * ratio);
      copy.getContext('2d').drawImage(images[name], 0, 0, copy.width, copy.height);
      cache.set(name, copy);
    }
    return cache.get(name);
  }

  function drawSprite(character, pose, x, y, facing = 1, alpha = 1, reflected = false) {
    const picture = bitmap(`${character}-${pose}`, SPRITE.w, SPRITE.h);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing, 1);
    if (reflected) {
      ctx.save();
      ctx.scale(1, -0.8);
      ctx.globalAlpha = REFLECTION * alpha;
      ctx.drawImage(picture, -SPRITE.footX, -SPRITE.footY + 2, SPRITE.w, SPRITE.h);
      ctx.restore();
    }
    ctx.globalAlpha = alpha;
    ctx.drawImage(picture, -SPRITE.footX, -SPRITE.footY, SPRITE.w, SPRITE.h);
    ctx.restore();
  }

  function drawRing(x, y, size, colour) {
    ctx.beginPath();
    ctx.ellipse(x, y - 1, size, size * 0.4, 0, 0, 2 * Math.PI);
    ctx.lineWidth = 2;
    ctx.strokeStyle = colour;
    ctx.stroke();
  }

  function drawCharacter(player, now, targeted, set) {
    if (targeted) drawRing(player.x, player.y, 15, TARGET);
    if (player.look === LOOK.ghost) {
      const float = 2 * Math.sin(now / 350 + player.id);
      drawSprite(player.character, 'ghost', player.x, player.y - 3 + float, player.facing, 0.75 * player.alpha);
      return drawIce(player, set);
    }
    let pose = 'idle';
    if (player.look === LOOK.attacking) pose = 'mould';
    else if (player.moving) pose = Math.floor(now / WALK_FRAME_MS + player.id) % 2 ? 'walk' : 'walk2';
    drawSprite(player.character, pose, player.x, player.y, player.facing, player.alpha, set.mirror);
    drawIce(player, set);
  }

  function drawIce({ ice, x, y, alpha }, set) {
    if (!ice) return;
    ctx.globalAlpha = alpha;
    scenery.drawIce(ctx, set, x, y - 3, scale);
    ctx.globalAlpha = 1;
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
    const y = player.y - 36 - 11 * px;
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
   * `players` are {id, character, name, x, y, facing, moving, look, ice, alpha, self}, `bodies` {id, character, x, y},
   * `markers` {x, y, top, near, urgent}: the tasks left to do, and the repairs.
   * `overview`: null, or {top} to show the whole map, under what is written above `top`.
   * `radius` is how far the camera sees, or null when nothing is hidden.
   * `dark` turns the light of the fridge off, `temperature` is what its display says.
   */
  function draw({ players, bodies, markers, camera, radius, targetId, reportId, stick, reach, overview, dark, temperature, now }) {
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.fillStyle = NIGHT;
    ctx.fillRect(0, 0, width, height);

    if (overview) {
      // Beside the list of tasks when the screen is wide, under it when it is tall.
      const wide = width > height;
      const top = wide ? 12 : overview.top;
      const left = wide ? 290 : 12;
      const scale = Math.min((width - left - 12) / WORLD.w, (height - top - 12) / WORLD.h);
      const [w, h] = [WORLD.w * scale, WORLD.h * scale];
      ctx.translate(Math.max(left, (width - w) / 2), Math.max(top, (height - h) / 2));
      ctx.scale(scale, scale);
      ctx.translate(-WORLD.x, -WORLD.y);
      drawFloor(ctx, Math.min(40, 11 / scale));
      ctx.lineWidth = 2 / scale;
      ctx.strokeStyle = INK;
      for (const { x, y, urgent } of markers) {
        const side = (urgent ? 20 : 14) / scale;
        box(ctx, x - side / 2, y - side / 2, side, side, 4 / scale, urgent ? TARGET : YOLK, INK);
      }
      const me = players.find((p) => p.self);
      if (me) {
        const pose = me.look === LOOK.ghost ? 'ghost' : 'idle';
        const [w, h] = [38 / scale, 40 / scale];
        ctx.drawImage(images[`${me.character}-${pose}`], me.x - w / 2, me.y - h * 0.8, w, h);
      }
      return;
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
          drawSprite(b.character, 'dead', b.x, b.y);
        },
      })),
      ...players.map((p) => ({ x: p.x, y: p.y, paint: () => drawCharacter(p, now, p.id === targetId, set) })),
    ];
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
    for (const marker of markers) drawMarker(marker, now);
    for (const player of players) drawName(player, player.id === targetId);
    ctx.restore();
    if (stick.pointer !== null) drawStick(stick, reach);
  }

  return { draw };
}
