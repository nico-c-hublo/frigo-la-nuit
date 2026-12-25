import { CHARACTERS } from '/shared/characters.js';
import { CORRIDORS, DECOR, ROOMS, TILE, WALL, WORLD } from '/shared/map.js';
import { LOOK } from '/shared/rules.js';
import { litArea } from '/shared/vision.js';

// Everyone sees the same surface of map, whatever the shape of their screen.
export const VIEW_AREA = 460 * 270;

const INK = '#10242E';
const NIGHT = '#0C1C25';
const LIGHT = '#C4DCE5';
const BACK = '#29424E';
const YOLK = '#FFB703';
const TITLE_FONT = 'Fredoka, ui-rounded, "Trebuchet MS", system-ui, sans-serif';
const TARGET = '#E63B30';
const DARKNESS = 0.8; // the layout stays readable, the characters do not show
const POSES = ['idle', 'walk', 'walk2', 'mould', 'ghost', 'dead'];
const WALK_FRAME_MS = 130;

// Sprites are 240 x 250 with the feet at (120, 230).
const SPRITE_SCALE = 34 / 228;
const SPRITE = { w: 240 * SPRITE_SCALE, h: 250 * SPRITE_SCALE, footX: 120 * SPRITE_SCALE, footY: 230 * SPRITE_SCALE };

const ICE_CUBES = { w: 24, h: 22 }; // in someone's arms

// Fridge shell, from the plan: [x, y, w, h, colour]
const SHELL = [
  [64, 200, 860, 240, LIGHT],
  [64, 470, 440, 900, BACK],
  [444, 200, 480, 1170, LIGHT],
  [1004, 200, 310, 1170, LIGHT],
];

// Wire shelf pattern: without it, a plain floor hides the movement.
const FLOOR_LINES = 'rgb(16 36 46 / 0.09)';
const GRID = 2 * TILE;
const floorLines = new Path2D();
for (const { x, y, w, h, dir } of [...Object.values(ROOMS), ...CORRIDORS]) {
  const [ix, iy] = [dir === 'h' ? -WALL : WALL, dir === 'v' ? -WALL : WALL]; // corridors run into the rooms
  const [x1, y1, x2, y2] = [x + ix, y + iy, x + w - ix, y + h - iy];
  for (let gx = Math.ceil(x1 / GRID) * GRID; gx < x2; gx += GRID) floorLines.rect(gx - 0.75, y1, 1.5, y2 - y1);
  for (let gy = Math.ceil(y1 / GRID) * GRID; gy < y2; gy += GRID) floorLines.rect(x1, gy - 0.75, x2 - x1, 1.5);
}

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
  const mask = document.createElement('canvas').getContext('2d');
  const images = {};
  await Promise.all([
    ...CHARACTERS.flatMap(({ id }) =>
      POSES.map(async (pose) => (images[`${id}-${pose}`] = await loadImage(`/sprites/${id}-${pose}.svg`))),
    ),
    ...DECOR.map(async ({ sprite }) => (images[`decor/${sprite}`] = await loadImage(`/sprites/decor/${sprite}.svg`))),
    document.fonts.load(`600 20px Fredoka`).catch(() => {}),
  ]);

  let width = 0;
  let height = 0;
  let ratio = 1;
  let zoom = 1;
  let cache = new Map();

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    zoom = Math.sqrt((width * height) / VIEW_AREA);
    cache = new Map();
    // Half the size is enough for a soft shadow, and four times cheaper.
    mask.canvas.width = Math.ceil(width / 2);
    mask.canvas.height = Math.ceil(height / 2);
  }
  addEventListener('resize', resize);
  resize();

  /** SVG drawn once at the right size: redrawing the vector every frame is slow on phones. */
  function bitmap(name, w, h) {
    const key = `${name} ${w}`; // the ice cubes exist in two sizes
    if (!cache.has(key)) {
      const copy = document.createElement('canvas');
      copy.width = Math.ceil(w * zoom * ratio);
      copy.height = Math.ceil(h * zoom * ratio);
      copy.getContext('2d').drawImage(images[name], 0, 0, copy.width, copy.height);
      cache.set(key, copy);
    }
    return cache.get(key);
  }

  function box(x, y, w, h, radius, fill, stroke) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }

  function drawFloor(titleSize) {
    for (const [x, y, w, h, colour] of SHELL) box(x, y, w, h, 28, colour);
    ctx.lineWidth = WALL;
    for (const r of Object.values(ROOMS)) {
      box(r.x + WALL / 2, r.y + WALL / 2, r.w - WALL, r.h - WALL, 16, r.color, INK);
    }
    for (const c of CORRIDORS) {
      const [ox, oy] = c.dir === 'h' ? [WALL, 0] : [0, WALL];
      ctx.fillStyle = INK;
      ctx.fillRect(c.x - ox, c.y - oy, c.w + 2 * ox, c.h + 2 * oy);
      // Overlaps both rooms by a hair, or a seam shows between the two floors.
      const [fx, fy] = c.dir === 'h' ? [WALL + 0.5, -WALL] : [-WALL, WALL + 0.5];
      ctx.fillStyle = '#F1F7F9';
      ctx.fillRect(c.x - fx, c.y - fy, c.w + 2 * fx, c.h + 2 * fy);
    }
    ctx.fillStyle = FLOOR_LINES;
    ctx.fill(floorLines);
    ctx.fillStyle = INK;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    for (const r of Object.values(ROOMS)) {
      ctx.font = `600 ${titleSize}px ${TITLE_FONT}`;
      const fit = Math.min(1, (r.w - 32) / ctx.measureText(r.name).width);
      if (fit < 1) ctx.font = `600 ${titleSize * fit}px ${TITLE_FONT}`;
      ctx.fillText(r.name, r.x + 18, r.y + 18);
    }
  }

  function drawSprite(character, pose, x, y, facing = 1, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.scale(facing, 1);
    ctx.drawImage(bitmap(`${character}-${pose}`, SPRITE.w, SPRITE.h), -SPRITE.footX, -SPRITE.footY, SPRITE.w, SPRITE.h);
    ctx.restore();
  }

  function drawRing(x, y, size, colour) {
    ctx.beginPath();
    ctx.ellipse(x, y - 1, size, size * 0.4, 0, 0, 2 * Math.PI);
    ctx.lineWidth = 2;
    ctx.strokeStyle = colour;
    ctx.stroke();
  }

  function drawCharacter(player, now, targeted) {
    if (targeted) drawRing(player.x, player.y, 15, TARGET);
    if (player.look === LOOK.ghost) {
      const float = 2 * Math.sin(now / 350 + player.id);
      drawSprite(player.character, 'ghost', player.x, player.y - 3 + float, player.facing, 0.75 * player.alpha);
      return drawIce(player);
    }
    let pose = 'idle';
    if (player.look === LOOK.attacking) pose = 'mould';
    else if (player.moving) pose = Math.floor(now / WALK_FRAME_MS + player.id) % 2 ? 'walk' : 'walk2';
    drawSprite(player.character, pose, player.x, player.y, player.facing, player.alpha);
    drawIce(player);
  }

  function drawIce({ ice, x, y, alpha }) {
    if (!ice) return;
    const { w, h } = ICE_CUBES;
    ctx.globalAlpha = alpha;
    ctx.drawImage(bitmap('decor/glacons', w, h), x - w / 2, y - 18, w, h);
    ctx.globalAlpha = 1;
  }

  function outline(points) {
    const path = new Path2D();
    for (const { x, y } of points) path.lineTo(x, y);
    path.closePath();
    return path;
  }

  /** Night everywhere except in `lit`, which fades out towards its radius. */
  function drawDarkness(camera, radius, lit) {
    const k = zoom / 2;
    mask.setTransform(1, 0, 0, 1, 0, 0);
    mask.globalCompositeOperation = 'source-over';
    mask.clearRect(0, 0, mask.canvas.width, mask.canvas.height);
    mask.fillStyle = NIGHT;
    mask.fillRect(0, 0, mask.canvas.width, mask.canvas.height);
    mask.globalCompositeOperation = 'destination-out';
    mask.setTransform(k, 0, 0, k, width / 4 - camera.x * k, height / 4 - camera.y * k);
    const light = mask.createRadialGradient(camera.x, camera.y, radius * 0.65, camera.x, camera.y, radius);
    light.addColorStop(0, '#000');
    light.addColorStop(1, 'transparent');
    mask.fillStyle = light;
    mask.fill(lit);
    ctx.save();
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.globalAlpha = DARKNESS;
    ctx.drawImage(mask.canvas, 0, 0, mask.canvas.width * 2, mask.canvas.height * 2);
    ctx.restore();
  }

  /** Where one of our tasks waits. Drawn over the darkness: we know the fridge by heart. */
  function drawMarker({ x, top, near }, now) {
    const y = top - 12 + 2 * Math.sin(now / 250);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, near ? 10 : 8, 0, 2 * Math.PI);
    ctx.fillStyle = YOLK;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.stroke();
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
    box(player.x - w / 2, y - 11 * px, w, 22 * px, 11 * px, player.self ? YOLK : targeted ? TARGET : 'rgb(12 28 37 / 0.8)');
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
   * `markers` {x, y, top, near}: the tasks left to do.
   * `radius` is how far the camera sees, or null when nothing is hidden.
   */
  function draw({ players, bodies, markers, camera, radius, targetId, reportId, stick, reach, overview, now }) {
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.fillStyle = NIGHT;
    ctx.fillRect(0, 0, width, height);

    if (overview) {
      // Beside the list of tasks when the screen is wide, under it when it is tall.
      const wide = width > height;
      const top = wide ? 12 : 70;
      const left = wide ? 290 : 12;
      const scale = Math.min((width - left - 12) / WORLD.w, (height - top - 12) / WORLD.h);
      const [w, h] = [WORLD.w * scale, WORLD.h * scale];
      ctx.translate(Math.max(left, (width - w) / 2), Math.max(top, (height - h) / 2));
      ctx.scale(scale, scale);
      ctx.translate(-WORLD.x, -WORLD.y);
      drawFloor(Math.min(40, 11 / scale));
      ctx.lineWidth = 2 / scale;
      ctx.strokeStyle = INK;
      for (const { x, y } of markers) box(x - 7 / scale, y - 7 / scale, 14 / scale, 14 / scale, 4 / scale, YOLK, INK);
      const me = players.find((p) => p.self);
      if (me) {
        const pose = me.look === LOOK.ghost ? 'ghost' : 'idle';
        const [w, h] = [38 / scale, 40 / scale];
        ctx.drawImage(images[`${me.character}-${pose}`], me.x - w / 2, me.y - h * 0.8, w, h);
      }
      return;
    }

    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-camera.x, -camera.y);
    drawFloor(15);
    const drawDecor = (d) => ctx.drawImage(bitmap(`decor/${d.sprite}`, d.w, d.h), d.x, d.y, d.w, d.h);
    DECOR.forEach(drawDecor);
    const lit = radius && outline(litArea(camera, radius));
    if (lit) drawDarkness(camera, radius, lit);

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
      ...players.map((p) => ({ x: p.x, y: p.y, paint: () => drawCharacter(p, now, p.id === targetId) })),
    ];
    // An object with someone behind it is painted again, over them.
    const inFront = DECOR.filter((d) =>
      !d.flat && standing.some((s) => s.y < d.y + d.h && s.y > d.y && s.x > d.x - TILE && s.x < d.x + d.w + TILE),
    ).map((d) => ({
      y: d.y + d.h,
      paint() {
        ctx.save();
        if (lit) ctx.clip(lit);
        drawDecor(d);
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
