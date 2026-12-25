// The fridge seen from above, with everything the players must not know.
import { TITLE_FONT, box, drawFloor } from '/floor.js';
import { CHARACTERS } from '/shared/characters.js';
import { DECOR, SPAWNS, WORLD } from '/shared/map.js';
import { BLANK, COOLDOWN_MS, LOOK, VISION } from '/shared/rules.js';
import { PLACES, SABOTAGES } from '/shared/sabotage.js';
import { litArea } from '/shared/vision.js';
import { CELL } from './recording.js';
import { planPicture, taskPicture } from './words.js';

const INK = '#10242E';
const YOLK = '#FFB703';
const COLD = '#338CED';
const DANGER = '#E63B30';
const MOULD = '#1F9D62';
const POSES = ['idle', 'walk', 'walk2', 'mould', 'ghost', 'dead'];

const FACE_PX = 42; // characters never get smaller than this, however far the camera is
const FACE = 38; // their height in the fridge
const RATIO = 240 / 250;
const FEET = 230 / 250; // of the height of a sprite
const TRAIL_MS = 9000;
const FLASH_MS = 1800;
const TRAVEL = 0.12; // share of the way the camera covers at each frame
const MARGIN = { left: 122, right: 8, top: 34, bottom: 6 }; // px: the layer buttons, and room for the bubbles

// During a meeting everyone sits around the same spot: come closer.
const seats = {
  x1: Math.min(...SPAWNS.map((s) => s.x)) - 60,
  x2: Math.max(...SPAWNS.map((s) => s.x)) + 60,
  y1: Math.min(...SPAWNS.map((s) => s.y)) - 85,
  y2: Math.max(...SPAWNS.map((s) => s.y)) + 40,
};
const SEATS = { x: seats.x1, y: seats.y1, w: seats.x2 - seats.x1, h: seats.y2 - seats.y1 };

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

export function createMap(canvas, stamp, onSelect) {
  const ctx = canvas.getContext('2d');
  let width = 0;
  let height = 0;
  let ratio = 1;
  const camera = { x: 0, y: 0, scale: 0 };
  let shown = []; // who is on screen, for clicks
  const shifts = new Map(); // id -> how far to the side they are drawn

  function resize() {
    ratio = Math.min(devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    camera.scale = 0; // no travelling after a change of size
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  function aim(area) {
    const { left, right, top, bottom } = MARGIN;
    const scale = Math.min((width - left - right) / area.w, (height - top - bottom) / area.h);
    const goal = {
      x: area.x + area.w / 2 - (left - right) / 2 / scale,
      y: area.y + area.h / 2 - (top - bottom) / 2 / scale,
      scale,
    };
    const share = camera.scale && !matchMedia('(prefers-reduced-motion: reduce)').matches ? TRAVEL : 1;
    for (const key of ['x', 'y', 'scale']) camera[key] += (goal[key] - camera[key]) * share;
  }

  const toScreen = ({ x, y }) => ({
    x: width / 2 + (x - camera.x) * camera.scale,
    y: height / 2 + (y - camera.y) * camera.scale,
  });

  canvas.addEventListener('click', (event) => {
    const at = { x: event.offsetX, y: event.offsetY };
    const near = shown
      .map((p) => {
        const { x, y } = toScreen(p);
        return { id: p.id, distance: Math.hypot(x - at.x, y - 18 - at.y) };
      })
      .sort((a, b) => a.distance - b.distance)[0];
    onSelect(near && near.distance < 34 ? near.id : null);
  });

  /** Bots stop at the very same spot: draw them side by side, or only one would show. */
  function spread(players, size) {
    const groups = [];
    for (const player of players) {
      const group = groups.find(([first]) => Math.hypot(first.x - player.x, first.y - player.y) < size * 0.4);
      if (group) group.push(player);
      else groups.push([player]);
    }
    return groups.flatMap((group) =>
      group.map((player, i) => {
        const goal = (i - (group.length - 1) / 2) * size * 0.68;
        const shift = shifts.get(player.id) ?? goal;
        shifts.set(player.id, shift + (goal - shift) * TRAVEL);
        return { ...player, x: player.x + shift };
      }),
    );
  }

  function drawHeat(steps) {
    const most = Math.max(1, ...steps.values());
    for (const [cell, count] of steps) {
      const [x, y] = cell.split(' ').map(Number);
      ctx.fillStyle = `rgb(14 61 126 / ${(0.1 + 0.75 * Math.sqrt(count / most)).toFixed(3)})`;
      ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
    }
  }

  function line(points, colour, widthPx, dash = []) {
    if (points.length < 2) return;
    ctx.beginPath();
    for (const { x, y } of points) ctx.lineTo(x, y);
    ctx.lineWidth = widthPx / camera.scale;
    ctx.setLineDash(dash.map((d) => d / camera.scale));
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.strokeStyle = colour;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineCap = 'butt';
  }

  function arrow(from, to, colour, widthPx, bend = 0) {
    const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    const [nx, ny] = [-(to.y - from.y) / length, (to.x - from.x) / length];
    const middle = { x: (from.x + to.x) / 2 + nx * bend * length, y: (from.y + to.y) / 2 + ny * bend * length };
    const angle = Math.atan2(to.y - middle.y, to.x - middle.x);
    const tip = 11 / camera.scale;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.quadraticCurveTo(middle.x, middle.y, to.x - Math.cos(angle) * tip, to.y - Math.sin(angle) * tip);
    ctx.lineWidth = widthPx / camera.scale;
    ctx.strokeStyle = colour;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(to.x, to.y);
    for (const side of [-1, 1]) ctx.lineTo(to.x - Math.cos(angle + side * 0.45) * tip * 1.4, to.y - Math.sin(angle + side * 0.45) * tip * 1.4);
    ctx.closePath();
    ctx.fillStyle = colour;
    ctx.fill();
  }

  /** The rest of the way: from where they are to the end, without the points already passed. */
  function remaining(player) {
    const way = (player.plan?.path ?? []).map(([x, y]) => ({ x, y }));
    let from = 0;
    let closest = Infinity;
    for (let i = 0; i < way.length; i++) {
      const a = way[Math.max(0, i - 1)];
      const b = way[i];
      const length = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
      const t = length ? Math.max(0, Math.min(1, ((player.x - a.x) * (b.x - a.x) + (player.y - a.y) * (b.y - a.y)) / length)) : 1;
      const distance = Math.hypot(player.x - a.x - (b.x - a.x) * t, player.y - a.y - (b.y - a.y) * t);
      if (distance <= closest) [closest, from] = [distance, i];
    }
    return [player, ...way.slice(from)];
  }

  /** Darkens what this player does not see. */
  function drawVision(player, sabotage) {
    const area = litArea(player, player.mould ? VISION.mould : sabotage === 'light' ? VISION.dark : VISION.healthy);
    ctx.beginPath();
    ctx.rect(WORLD.x - 5000, WORLD.y - 5000, 12000, 12000);
    area.forEach(({ x, y }, i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = 'rgb(12 28 37 / 0.62)';
    ctx.fill('evenodd');
  }

  function drawFace(player, now, size) {
    const { x, y, look, facing } = player;
    let pose = 'idle';
    if (player.ghost) pose = 'ghost';
    else if (player.mould) pose = 'mould';
    else if (player.moving) pose = Math.floor(now / 130 + player.id) % 2 ? 'walk' : 'walk2';
    ctx.save();
    ctx.globalAlpha = player.away ? 0.35 : player.ghost ? 0.55 : 1;
    ctx.translate(x, y);
    ctx.scale(facing, 1);
    const big = look === LOOK.attacking ? size * 1.25 : size;
    stamp(ctx, `${player.character}-${pose}`, (-big * RATIO) / 2, -big * FEET, big * RATIO, big);
    if (player.ice) stamp(ctx, 'decor/glacons', -size * 0.32, -size * 0.5, size * 0.64, size * 0.6);
    ctx.restore();
  }

  function drawFeet(player, highlight, size, playing) {
    const ring = (colour, share = 1, grow = 0) => {
      ctx.beginPath();
      ctx.ellipse(player.x, player.y - size * 0.03, size * (0.42 + grow), size * (0.17 + grow * 0.5), 0, -Math.PI / 2, -Math.PI / 2 + share * 2 * Math.PI);
      ctx.lineWidth = 3 / camera.scale;
      ctx.strokeStyle = colour;
      ctx.stroke();
    };
    if (player.mould && !player.ghost && playing) {
      ring('rgb(16 36 46 / 0.25)');
      ring(player.cooldown ? MOULD : DANGER, 1 - Math.min(1, player.cooldown / COOLDOWN_MS));
    }
    if (highlight) ring(highlight, 1, 0.1);
  }

  function drawBubble(player, picture, size, colour) {
    const px = 1 / camera.scale;
    const r = 15 * px;
    const [x, y] = [player.x, player.y - size * 0.98 - r - 4 * px];
    ctx.globalAlpha = player.ghost ? 0.55 : 1;
    ctx.beginPath();
    ctx.moveTo(x - 5 * px, y + r * 0.8);
    ctx.lineTo(x, y + r + 6 * px);
    ctx.lineTo(x + 5 * px, y + r * 0.8);
    ctx.fillStyle = colour;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.lineWidth = 3 * px;
    ctx.strokeStyle = colour;
    ctx.stroke();
    if (picture === 'blank') {
      ctx.lineWidth = 2 * px;
      ctx.strokeStyle = INK;
      ctx.strokeRect(x - 6 * px, y - 7 * px, 12 * px, 14 * px);
    } else stamp(ctx, picture, x - 10.5 * px, y - 11 * px, 21 * px, 22 * px);
    ctx.globalAlpha = 1;
  }

  function drawName(player) {
    const px = 1 / camera.scale;
    ctx.font = `600 ${12 * px}px ${TITLE_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.globalAlpha = player.ghost ? 0.6 : 1;
    ctx.lineWidth = 4 * px;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#fff';
    ctx.strokeText(player.name, player.x, player.y + 5 * px);
    ctx.fillStyle = INK;
    ctx.fillText(player.name, player.x, player.y + 5 * px);
    ctx.globalAlpha = 1;
  }

  function flash({ x, y }, age, colour) {
    const share = age / FLASH_MS;
    ctx.beginPath();
    ctx.arc(x, y, (14 + 70 * share) / Math.min(1, camera.scale), 0, 2 * Math.PI);
    ctx.lineWidth = (7 * (1 - share)) / camera.scale;
    ctx.strokeStyle = colour;
    ctx.globalAlpha = 1 - share;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function drawKill({ x, y }, size) {
    const arm = size * 0.16;
    for (const [colour, extra] of [['#fff', 3], [DANGER, 0]]) {
      ctx.beginPath();
      ctx.moveTo(x - arm, y - arm);
      ctx.lineTo(x + arm, y + arm);
      ctx.moveTo(x + arm, y - arm);
      ctx.lineTo(x - arm, y + arm);
      ctx.lineCap = 'round';
      ctx.lineWidth = (3.5 + extra) / camera.scale;
      ctx.strokeStyle = colour;
      ctx.stroke();
      ctx.lineCap = 'butt';
    }
  }

  function bubbleOf(player, players) {
    if (player.work) return [taskPicture(player.work), COLD];
    if (player.vote !== null) return player.vote === BLANK ? ['blank', INK] : null;
    if (!player.plan || player.plan.kind === 'vote') return null;
    const picture = planPicture(player.plan, players);
    return picture && [picture, player.plan.kind === 'hunt' ? DANGER : player.plan.kind === 'report' ? YOLK : INK];
  }

  /** What is broken, and where the others have to go. */
  function drawSabotage(kind, now) {
    if (!SABOTAGES[kind]) return;
    const beat = 0.5 + 0.5 * Math.sin(now / 200);
    for (const place of SABOTAGES[kind].places) {
      const { x, y } = PLACES[place];
      ctx.beginPath();
      ctx.arc(x, y, (26 + 7 * beat) / Math.min(1, camera.scale), 0, 2 * Math.PI);
      ctx.lineWidth = 5 / camera.scale;
      ctx.strokeStyle = DANGER;
      ctx.stroke();
    }
  }

  /** `state` comes from Recording.stateAt(), `layers` is {bubbles, trails, paths, heat}. */
  function draw(state, recording, { selected, layers, now }) {
    if (width < 100 || height < 100) return; // the window is too small to show anything
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const voting = state?.phase === 'meeting' || state?.phase === 'verdict';
    aim(voting ? SEATS : WORLD);
    ctx.translate(width / 2, height / 2);
    ctx.scale(camera.scale, camera.scale);
    ctx.translate(-camera.x, -camera.y);
    drawFloor(ctx, Math.min(30, 13 / camera.scale));
    if (layers.heat) drawHeat(recording.steps);
    for (const d of DECOR) stamp(ctx, `decor/${d.sprite}`, d.x, d.y, d.w, d.h);
    if (!state) return;
    if (state.sabotage) drawSabotage(state.sabotage, now);

    const size = Math.max(FACE, FACE_PX / camera.scale);
    // At a meeting, ghosts are left out, except the one who has just been thrown out.
    const present = voting
      ? state.players.filter((p) => !p.ghost || p.id === state.ejected).map((p) => ({ ...p, ghost: false }))
      : spread(state.players, size);
    shown = present;
    const byId = new Map(present.map((p) => [p.id, p]));
    const chosen = byId.get(selected);
    const playing = state.phase === 'play';
    if (chosen && playing && !chosen.ghost) drawVision(state.players.find((p) => p.id === selected), state.sabotage);

    if (layers.trails && !voting) {
      for (const p of present) {
        if (p.ghost && p !== chosen) continue;
        const points = recording.trail(p.id, state.at, TRAIL_MS);
        const colour = p.mould ? '31 157 98' : '51 90 110';
        const part = Math.ceil(points.length / 4);
        for (let i = 0; i < 4 && part; i++) line(points.slice(i * part, (i + 1) * part + 1), `rgb(${colour} / ${0.6 - i * 0.14})`, 4);
      }
    }
    if (playing) {
      for (const p of present) {
        if (p.plan?.kind === 'hunt' && !p.ghost && byId.has(p.plan.target)) arrow(p, byId.get(p.plan.target), DANGER, 3);
        else if (!p.work && (p === chosen || (layers.paths && !p.ghost))) line(remaining(p), p === chosen ? YOLK : 'rgb(16 36 46 / 0.45)', p === chosen ? 4 : 2, [7, 6]);
      }
    }

    for (const kill of state.kills) if (!voting) drawKill(kill, size);
    const standing = [
      ...state.bodies.map((b) => ({ y: b.y, paint: () => stamp(ctx, `${b.character}-dead`, b.x - (size * RATIO) / 2, b.y - size * FEET, size * RATIO, size) })),
      ...present.map((p) => ({
        y: p.y,
        paint() {
          drawFeet(p, p === chosen ? YOLK : p.id === state.ejected ? DANGER : null, size, playing);
          drawFace(p, now, size);
        },
      })),
    ].sort((a, b) => a.y - b.y);
    for (const thing of standing) thing.paint();

    if (voting) {
      const heart = (p) => ({ x: p.x, y: p.y - size * 0.45 });
      for (const p of present) {
        const target = byId.get(p.vote);
        if (!target) continue;
        const [a, b] = [heart(p), heart(target)];
        const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const gap = Math.min(size * 0.4, length / 3);
        const at = (from, to) => ({ x: from.x + ((to.x - from.x) / length) * gap, y: from.y + ((to.y - from.y) / length) * gap });
        arrow(at(a, b), at(b, a), p.mould ? MOULD : INK, 3, 0.16);
      }
    }
    for (const p of present) drawName(p);
    if (layers.bubbles) {
      for (const p of present) {
        const bubble = bubbleOf(p, recording.players);
        if (bubble) drawBubble(p, bubble[0], size, bubble[1]);
      }
    }
    for (const kill of state.kills) if (state.at - kill.at < FLASH_MS) flash(kill, state.at - kill.at, DANGER);
  }

  return { draw };
}
