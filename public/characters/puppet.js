// Draws one character in any pose. Coordinates are those of the sprites: ground at y = 220, middle at x = 100.
import { FOODS } from './foods.js';
import { TAU, clamp, ellipse, finer, mix, noise, out, parse, rad, trace } from './shapes.js';

// Faces are written as SVG text: the same ones come back at every frame.
const known = new Map();
function read(d) {
  if (known.size > 3000) known.clear();
  if (!known.has(d)) known.set(d, parse(d));
  return known.get(d);
}

export const INK = '#10242E';
export const GROUND = 220;
const MAW = '#5A1424';
const TONGUE = '#FF7A8A';
export const MOULD = { edge: '#CFE8D6', skin: '#5FA08C', spot: '#2F6B62' };
const KRAFT = '#C79A62';
const still = (x, y) => { out[0] = x; out[1] = y; };

for (const food of Object.values(FOODS)) {
  for (const shape of [...food.body, ...food.dead]) {
    shape.subs = shape.e ? ellipse(...shape.e) : parse(shape.d);
    if (shape.turn) {
      const [a, cx, cy] = shape.turn;
      const [c, s] = [Math.cos(rad(a)), Math.sin(rad(a))];
      const move = (list, i) => {
        const [x, y] = [list[i] - cx, list[i + 1] - cy];
        [list[i], list[i + 1]] = [cx + x * c - y * s, cy + x * s + y * c];
      };
      for (const sub of shape.subs) {
        const start = [sub.x, sub.y];
        move(start, 0);
        [sub.x, sub.y] = start;
        for (const curve of sub.curves) for (const i of [0, 2, 4]) move(curve, i);
      }
    }
  }
  food.outline = food.body.find((s) => s.outline);
  // What the scissors follow, for the paper version.
  food.cut = food.body.filter((s) => s.outline || (s.part && (s.fill || s.w > 12)));
}
FOODS.brocoli.lower = 20; // its card arms would hide its eyes
export { FOODS };

let ruler = null;
/** Left and right edges of the body at this height. */
export function widthAt(food, y) {
  food.widths ??= new Map();
  if (!food.widths.has(y)) {
    ruler ??= document.createElement('canvas').getContext('2d');
    ruler.beginPath();
    trace(ruler, food.outline.subs, still);
    let [left, right] = [200, 0];
    for (let x = 10; x < 190; x += 2) if (ruler.isPointInPath(x, y)) [left, right] = [Math.min(left, x), Math.max(right, x)];
    food.widths.set(y, [left, right]);
  }
  return food.widths.get(y);
}

/** Takes the body to a block, row by row: whatever its outline, it ends up filling the ice cube tray. */
const BLOCK = { half: 72, top: 50, bottom: 192 };
function cubed(food, k) {
  if (!food.rows) {
    const full = [];
    for (let y = 10; y < 200; y += 2) if (widthAt(food, y)[1] > widthAt(food, y)[0]) full.push(y);
    food.rows = [full[0], full.at(-1)];
  }
  const [top, bottom] = food.rows;
  return (x, y) => {
    const inside = clamp(y, top, bottom);
    const [left, right] = widthAt(food, top + 2 * Math.round((inside - top) / 2));
    const scale = y < top ? 1 : BLOCK.half / Math.max(16, (right - left) / 2);
    const middle = y < top ? 100 : (left + right) / 2;
    const Y = BLOCK.top + ((inside - top) / (bottom - top)) * (BLOCK.bottom - BLOCK.top) + (y - inside);
    return [mix(x, 100 + clamp((x - middle) * scale, -BLOCK.half - 6, BLOCK.half + 6), k), mix(y, Y, k)];
  };
}

const tints = new Map();
function tint(colour) {
  if (!tints.has(colour)) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16) / 255);
    const k = Math.min(1, 0.15 + 0.3 * r + 0.59 * g + 0.11 * b);
    const channel = (from, to) => Math.round(mix(from, to, k));
    tints.set(colour, colour === INK ? '#3F7F9C' : `rgb(${channel(0x9f, 0xf6)} ${channel(0xd3, 0xfd)} ${channel(0xe8, 0xff)})`);
  }
  return tints.get(colour);
}

const REST = {
  x: 0, y: 0, flip: 1, alpha: 1, // place, and side: -1 looks left
  rot: 0, px: 100, py: 190, // the whole body turns around (px, py)
  sx: 1, sy: 1, // squash, from the base
  bend: 0, // the top leans forward, the base does not
  cube: 0, // 1: the body has taken the shape of an ice cube
  wave: 0, waveK: 5, wavePhase: 0, bulge: 0,
  top: null, lid: 0, slosh: 0, roe: null, // what moves on its own
  bands: null, // the body cut in slices: [{y0, y1, dx, dy, rot, hx, hy}]
  split: null, // {y, open}: the body opens like a mouth
  legs: null, legsTurn: false, noLegs: false, arms: null, noArms: false, armWidth: 8,
  look: null, blink: 0, lids: 0, eyes: null, brows: null, mouth: null, gape: 0, shift: 0,
  mould: 0, ghost: false, tail: null, paper: false, back: false, shadow: 1, over: null,
};

/** Where each point of the body goes, for this pose. */
function warpOf(food, p) {
  const [c, s] = [Math.cos(p.rot), Math.sin(p.rot)];
  const rigid = !p.bend && !p.wave && !p.bulge;
  const block = p.cube > 0.01 && cubed(food, p.cube);
  return (x, y) => {
    if (block) [x, y] = block(x, y);
    const h = (190 - y) / 150;
    let wide = p.sx;
    let [dx, dy] = [0, 0];
    if (!rigid) {
      const k = clamp(h, 0, 1.35);
      wide *= 1 + p.bulge * Math.sin(Math.PI * clamp(h));
      const swing = p.wave * 18 * Math.sin(h * p.waveK - p.wavePhase) * k;
      dx = p.bend * k * k * 70 + swing;
      dy = (x - 100) * p.bend * k * 0.9; // sections turn as the body bends
    }
    const X = 100 + (x - 100) * wide + dx - p.px;
    const Y = 190 - (190 - y) * p.sy + dy - p.py;
    out[0] = p.px + X * c - Y * s + p.x;
    out[1] = p.py + X * s + Y * c + p.y;
  };
}

function partWarp(food, p, part, base) {
  const [ox, oy] = food.pivot;
  if (part === 'top' && p.top) {
    const { rot = 0, bend = 0, sx = 1, sy = 1, dx = 0, dy = 0 } = p.top;
    return (x, y) => {
      const a = rot + (bend * Math.max(0, oy - y)) / 60;
      const [X, Y] = [(x - ox) * sx, (y - oy) * sy];
      base(ox + dx + X * Math.cos(a) - Y * Math.sin(a), oy + dy + X * Math.sin(a) + Y * Math.cos(a));
    };
  }
  if (part === 'lid' && p.lid) {
    const [c, s] = [Math.cos(-p.lid), Math.sin(-p.lid)];
    return (x, y) => base(ox + (x - ox) * c - (y - oy) * s, oy + (x - ox) * s + (y - oy) * c);
  }
  if (part === 'slosh' && p.slosh) return (x, y) => base(x, y < 175 ? y + clamp((x - 100) * p.slosh, -26, 26) : y);
  if (part?.startsWith('roe') && p.roe) return (x, y) => base(x, y + p.roe[part[3]]);
  return base;
}

function fuzz(ctx, food, amount, warp, colour) {
  food.patches.forEach(([cx, cy, r0], i) => {
    const r = r0 * amount * (1 + 0.06 * Math.sin(i * 2 + amount * 9));
    if (r < 2) return;
    const n = Math.max(8, Math.round(r0 * 0.62));
    const points = Array.from({ length: n }, (_, j) => {
      const [a, q] = [(TAU * j) / n, r * mix(0.88, 1.1, noise(i * 40 + j))];
      return [cx + q * Math.cos(a), cy + q * Math.sin(a) * 0.88];
    });
    ctx.beginPath();
    points.forEach(([x0, y0], j) => {
      const [x, y] = points[(j + 1) % n];
      const [mx, my] = [(x + x0) / 2 - cx, (y + y0) / 2 - cy]; // each tuft swells outwards
      warp(x0, y0);
      if (!j) ctx.moveTo(out[0], out[1]);
      warp(cx + mx * 1.42, cy + my * 1.42);
      const [qx, qy] = out;
      warp(x, y);
      ctx.quadraticCurveTo(qx, qy, out[0], out[1]);
    });
    ctx.closePath();
    paint(ctx, colour(MOULD.edge), colour(INK), 5);
    ctx.beginPath();
    trace(ctx, ellipse(cx, cy, r * 0.68, r * 0.58), warp);
    paint(ctx, colour(MOULD.skin));
    ctx.beginPath();
    for (let j = 0; j < 3; j++) trace(ctx, ellipse(cx + r * 0.38 * Math.cos(j * 2.2 + i), cy + r * 0.3 * Math.sin(j * 2.2 + i), 2.8), warp);
    paint(ctx, colour(MOULD.spot));
  });
}

function paint(ctx, fill, stroke, width) {
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

function face(ctx, food, p, warp, colour) {
  const [x0, fy, gap] = food.face;
  const fx = x0 + p.shift;
  const curve = (d, fill, stroke, width) => {
    ctx.beginPath();
    trace(ctx, typeof d === 'string' ? read(d) : d, warp);
    paint(ctx, fill && colour(fill), stroke && colour(stroke), width);
  };
  const eyes = p.eyes ?? (p.mould > 0.5 ? 'mould' : 'normal');
  const [lx, ly] = p.look ?? [2, 1];
  for (const side of [-1, 1]) {
    const x = fx + (side * gap) / 2;
    if (eyes === 'dead') curve(`M${x - 8} ${fy - 8} l16 16 m0 -16 l-16 16`, null, INK, 6);
    else if (eyes === 'happy') curve(`M${x - 11} ${fy + 4} q11 -17 22 0`, null, food.mouthColour, 6);
    else if (eyes === 'shut') curve(`M${x - 11} ${fy} q11 9 22 0`, null, food.mouthColour, 6);
    else {
      const open = 1 - 0.92 * p.blink;
      const [rx, ry] = eyes === 'wide' ? [15, 19] : [13, 15];
      curve(ellipse(x, fy, rx, ry * open), eyes === 'mould' ? '#FFE34D' : '#FFFFFF', INK, 5);
      if (open > 0.3) {
        if (eyes === 'mould') curve(ellipse(x + lx * 0.8, fy, 3.2, 10 * open), INK);
        else {
          const r = eyes === 'wide' ? 4.5 : 7.5;
          curve(ellipse(x + lx, fy + ly, r, r * open), INK);
          if (eyes !== 'wide') curve(ellipse(x + lx - 2.5, fy + ly - 3 * open, 2.6, 2.6 * open), '#FFFFFF');
        }
      }
      if (p.lids) curve(`M${x - 14} ${fy - 15 + 24 * p.lids} C${x - 16} ${fy - 20} ${x + 16} ${fy - 20} ${x + 14} ${fy - 15 + 24 * p.lids} Z`, food.main, INK, 5);
    }
  }
  const brows = p.brows ?? (p.mould > 0.5 ? 3 : food.brow);
  if (brows === 1) curve(`M${fx - gap / 2 - 9} ${fy - 20} l15 -6 M${fx + gap / 2 + 9} ${fy - 20} l-15 -6`, null, INK, 5);
  if (brows === 2) curve(`M${fx - gap / 2 - 11} ${fy - 24} l20 9 M${fx + gap / 2 + 11} ${fy - 24} l-20 9`, null, INK, 6);
  if (brows === 3) curve(`M${fx - gap / 2 - 14} ${fy - 24} l22 9 M${fx + gap / 2 + 14} ${fy - 24} l-22 9`, null, INK, 6);

  if (p.split) return; // the whole body is a mouth
  const y = fy + 25;
  const c = food.mouthColour;
  if (p.gape > 0.04) return maw(ctx, fx, y + p.gape * 12, 13 + p.gape * 40, 6 + p.gape * 42, warp, colour, p.mould > 0.5);
  switch (p.mouth ?? (p.mould > 0.5 ? 'fangs' : food.mouth)) {
    case 'smile': return curve(`M${fx - 8} ${y - 1} q8 8 16 0`, null, c, 5);
    case 'grin': return curve(`M${fx - 13} ${y - 5} h26 c0 21 -26 21 -26 0 Z`, '#7A1F2B', INK, 5);
    case 'open': return curve(`M${fx - 9} ${y - 3} h18 c0 14 -18 14 -18 0 Z`, '#7A1F2B', INK, 4.5);
    case 'o': return curve(ellipse(fx, y + 2, 5, 6), '#7A1F2B', INK, 4.5);
    case 'scream': return curve(ellipse(fx, y + 6, 10, 14), '#7A1F2B', INK, 5);
    case 'flat': return curve(`M${fx - 8} ${y + 2} h16`, null, c, 5);
    case 'worried': return curve(`M${fx - 11} ${y + 4} q5 -7 11 0 q6 7 11 0`, null, c, 5);
    case 'smirk': return curve(`M${fx - 8} ${y + 2} q10 4 17 -5`, null, c, 5);
    case 'tongue':
      curve(`M${fx - 1} ${y + 1} v7 a6 6 0 0 0 12 0 v-8`, TONGUE, INK, 4);
      return curve(`M${fx - 11} ${y - 2} q11 8 22 0`, null, c, 5);
    case 'fangs':
      curve(`M${fx - 20} ${y - 4} C${fx - 10} ${y + 2} ${fx + 10} ${y + 2} ${fx + 20} ${y - 4} C${fx + 18} ${y + 16} ${fx - 18} ${y + 16} ${fx - 20} ${y - 4} Z`, '#3A0F1E', INK, 5);
      return curve(`M${fx - 13} ${y - 1} l4 8 l5 -7 Z M${fx + 4} ${y} l5 7 l4 -8 Z`, '#FFFFFF');
  }
}

function maw(ctx, x, y, rx, ry, warp, colour, teeth) {
  ctx.beginPath();
  trace(ctx, ellipse(x, y, rx, ry), warp);
  paint(ctx, colour(MAW), colour(INK), 7);
  ctx.save();
  ctx.clip();
  ctx.beginPath();
  trace(ctx, ellipse(x, y + ry * 0.75, rx * 0.62, ry * 0.5), warp);
  paint(ctx, colour(TONGUE), colour(INK), 4);
  if (teeth) {
    ctx.beginPath();
    const n = 5;
    const w = (2 * rx) / n;
    for (let i = 0; i < n; i++) {
      const left = x - rx + i * w;
      const at = (k) => ry * Math.sqrt(Math.max(0, 1 - ((left + w * k - x) / rx) ** 2));
      trace(ctx, read(`M${left} ${y - at(0) - 6} L${left + w} ${y - at(1) - 6} L${left + w / 2} ${y - at(0.5) + ry * 0.36} Z M${left} ${y + at(0) + 6} L${left + w} ${y + at(1) + 6} L${left + w / 2} ${y + at(0.5) - ry * 0.3} Z`), warp);
    }
    paint(ctx, '#FFFFFF', colour(INK), 3);
  }
  ctx.restore();
}

/** A soft arm from the shoulder to the hand. `bend` pushes the elbow out. */
function limb(ctx, x0, y0, x, y, bend) {
  const [dx, dy] = [x - x0, y - y0];
  const [nx, ny] = [-dy * bend, dx * bend];
  ctx.moveTo(x0, y0);
  ctx.bezierCurveTo(x0 + dx * 0.3 + nx, y0 + dy * 0.3 + ny, x0 + dx * 0.7 + nx, y0 + dy * 0.7 + ny, x, y);
}

function drawArms(ctx, food, p, warp, colour) {
  const [al, ar, ay] = food.arms;
  const hands = p.arms ?? [];
  [[al + 4, al - 15, -1], [ar - 4, ar + 15, 1]].forEach(([sx, hx, side], i) => {
    const { x = hx - 100, y = ay + 28, bend = 0.28 } = hands[i] ?? {};
    warp(sx, ay + (p.paper ? food.lower ?? 0 : 0));
    const [X0, Y0] = out;
    warp(100 + x, y);
    const [X, Y] = out;
    ctx.beginPath();
    limb(ctx, X0, Y0, X, Y, side * bend);
    if (p.paper) {
      // A strip of card, cut out with its hand.
      ctx.moveTo(X, Y);
      ctx.arc(X, Y, 8, 0, TAU);
      paint(ctx, '#FFFFFF', '#FFFFFF', 27);
      ctx.beginPath();
      ctx.moveTo(X0, Y0);
      ctx.lineTo(X, Y);
      paint(ctx, null, colour(INK), 17);
      paint(ctx, null, colour(food.main), 7);
    } else paint(ctx, null, colour(INK), p.armWidth);
    const claws = p.mould > 0.5;
    if (claws) {
      const a = Math.atan2(Y - Y0, X - X0);
      ctx.beginPath();
      for (const da of [-0.6, 0, 0.6]) {
        ctx.moveTo(X + 8 * Math.cos(a + da), Y + 8 * Math.sin(a + da));
        ctx.lineTo(X + 21 * Math.cos(a + da), Y + 21 * Math.sin(a + da));
      }
      paint(ctx, null, colour(INK), 6);
    }
    ctx.beginPath();
    ctx.arc(X, Y, claws ? 10 : 9, 0, TAU);
    paint(ctx, colour(claws ? MOULD.skin : food.main), colour(INK), 5);
  });
}

function drawLegs(ctx, food, p, warp, colour) {
  const [ll, lr, ly] = food.legs;
  const feet = p.legs ?? [{}, {}];
  feet.forEach((step, i) => {
    const side = step.side ?? i % 2;
    const { x = (side ? lr : ll) - 100, y = 0, rot = 0, bend = 0, toe = p.legs ? 1 : side ? 1 : -1, alpha = 1 } = step;
    warp(step.hip === undefined ? (side ? lr : ll) : 100 + step.hip, ly - 2);
    const [X0, Y0] = out;
    let [X, Y, a] = [100 + p.x + x, 214 + y, rot];
    if (p.legsTurn) {
      warp(100 + x, 214 + y);
      [X, Y] = out;
      a += p.rot;
    }
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.beginPath();
    limb(ctx, X0, Y0, X, Y, -bend);
    const foot = new Path2D();
    foot.ellipse(X + 4 * toe * Math.cos(a), Y + 3 + 4 * toe * Math.sin(a), 15, 10, a, 0, TAU);
    if (p.paper) {
      paint(ctx, null, '#FFFFFF', 27);
      Object.assign(ctx, { strokeStyle: '#FFFFFF', lineWidth: 16 });
      ctx.stroke(foot);
    }
    paint(ctx, null, colour(INK), p.paper ? 12 : 9);
    ctx.fillStyle = colour(INK);
    ctx.fill(foot);
    ctx.restore();
  });
}

function drawBody(ctx, food, p, warp, colour) {
  if (p.lid > 0.02 && food.id === 'yaourt') {
    ctx.beginPath();
    trace(ctx, read('M50 80 C52 54 82 62 94 54 C108 44 150 56 150 80 Z'), warp);
    paint(ctx, colour('#FFE3EC'), colour(INK), 6);
  }
  for (const shape of food.body) {
    ctx.beginPath();
    trace(ctx, p.cube > 0.01 ? (shape.finer ??= finer(shape.subs)) : shape.subs, shape.part ? partWarp(food, p, shape.part, warp) : warp);
    paint(ctx, shape.fill && colour(shape.fill), shape.stroke && colour(shape.stroke), shape.w);
  }
}

/** Slices of the same body, each one moved on its own. */
function drawBands(ctx, food, p, bands, warp, colour) {
  for (const { y0, y1, dx = 0, dy = 0, rot = 0, hx = 100, hy = (y0 + y1) / 2 } of bands) {
    const [c, s] = [Math.cos(rot), Math.sin(rot)];
    const own = (x, y) => warp(hx + (x - hx) * c - (y - hy) * s + dx, hy + (x - hx) * s + (y - hy) * c + dy);
    ctx.save();
    ctx.beginPath();
    trace(ctx, read(`M-60 ${y0} H260 V${y1} H-60 Z`), own);
    ctx.clip();
    if (!p.noArms && food.arms[2] >= y0 && food.arms[2] < y1) {
      ctx.restore();
      ctx.save();
      drawArms(ctx, food, p, own, colour);
      ctx.beginPath();
      trace(ctx, read(`M-60 ${y0} H260 V${y1} H-60 Z`), own);
      ctx.clip();
    }
    drawBody(ctx, food, p, own, colour);
    if (p.mould > 0) fuzz(ctx, food, p.mould, own, colour);
    face(ctx, food, p, own, colour);
    ctx.beginPath();
    trace(ctx, food.outline.subs, own);
    ctx.clip();
    ctx.beginPath();
    trace(ctx, read(`M-60 ${y0} H260 M-60 ${y1} H260`), own);
    paint(ctx, null, colour(INK), 7);
    ctx.restore();
  }
}

function drawSplit(ctx, food, p, warp, colour) {
  const { y, open } = p.split;
  const [left, right] = widthAt(food, y);
  const hx = left + 10;
  const [c, s] = [Math.cos(-open), Math.sin(-open)];
  const up = (x, Y) => [hx + (x - hx) * c - (Y - y) * s, y + (x - hx) * s + (Y - y) * c];
  const tip = up(right - 3, y);
  const deep = up(right - 26, y);
  ctx.beginPath();
  trace(ctx, read(`M${left + 3} ${y} L${right - 3} ${y} L${right - 18} ${(y + deep[1]) / 2} L${tip[0]} ${tip[1]} Z`), warp);
  paint(ctx, MAW, INK, 6);
  if (open > 0.25) {
    ctx.beginPath();
    trace(ctx, ellipse(mix(left, right, 0.62), y - 1, (right - left) * 0.3, 13 + 6 * open), warp);
    paint(ctx, TONGUE, INK, 4);
  }
  const teeth = (n, down) => {
    ctx.beginPath();
    const w = (right - left - 18) / n;
    for (let i = 0; i < n; i++) {
      const x = left + 14 + i * w;
      const points = [[x, y], [x + w, y], [x + w / 2, y + (down ? 17 : -15) * clamp(open * 3)]].map(([X, Y]) => (down ? up(X, Y) : [X, Y]));
      trace(ctx, read(`M${points.map((q) => q.join(' ')).join(' L')} Z`), warp);
    }
    paint(ctx, '#FFFFFF', INK, 4);
  };
  teeth(5, false);
  drawBands(ctx, food, p, [{ y0: y, y1: 260 }, { y0: -60, y1: y, rot: -open, hx, hy: y }], warp, colour);
  teeth(4, true);
}

function drawTail(ctx, { kind, t }, p, warp, colour) {
  if (kind === 'jelly') {
    // A skirt whose hem waves, then trailing threads.
    const hem = [];
    for (let i = 0; i <= 12; i++) hem.push([46 + i * 9, 202 + 9 * Math.sin(i * 1.05 + t * 7) + 5 * Math.sin(t * 5)]);
    ctx.beginPath();
    for (let i = 1; i < 5; i++) {
      const x = 46 + i * 21.5;
      const sway = (k) => 9 * k * Math.sin(t * 5 - k * 2.2 + i);
      warp(x, 196);
      ctx.moveTo(out[0], out[1]);
      warp(x + sway(1), 216);
      const [ax, ay] = out;
      warp(x + sway(1.6), 232);
      const [bx, by] = out;
      warp(x + sway(2), 250);
      ctx.bezierCurveTo(ax, ay, bx, by, out[0], out[1]);
    }
    paint(ctx, null, colour(INK), 13);
    paint(ctx, null, '#D6EEF7', 5);
    ctx.beginPath();
    warp(48, 150);
    ctx.moveTo(out[0], out[1]);
    for (const [x, y] of hem) {
      warp(x, y);
      ctx.lineTo(out[0], out[1]);
    }
    warp(152, 150);
    ctx.lineTo(out[0], out[1]);
    ctx.closePath();
  } else if (kind === 'genie') {
    const spine = (k) => [100 + 44 * k * Math.sin(k * 4.2 - t * 5), 168 + 92 * k];
    ctx.beginPath();
    for (const side of [1, -1]) {
      for (let i = 0; i <= 10; i++) {
        const k = side > 0 ? i / 10 : 1 - i / 10;
        const [x, y] = spine(k);
        warp(x + side * 40 * (1 - k) ** 0.8, y);
        ctx[i || side < 0 ? 'lineTo' : 'moveTo'](out[0], out[1]);
      }
    }
    ctx.closePath();
  } else {
    // Paper: a hem cut with scissors.
    ctx.beginPath();
    const points = [[56, 160], [52, 218], [68, 204], [84, 222], [100, 204], [116, 222], [132, 204], [148, 218], [144, 160]];
    points.forEach(([x, y], i) => {
      warp(x, y);
      ctx[i ? 'lineTo' : 'moveTo'](out[0], out[1]);
    });
    ctx.closePath();
    paint(ctx, null, '#FFFFFF', 24);
  }
  paint(ctx, '#F6FDFF', colour(INK), 6);
}

/** The shape of the whole card: what the scissors left around the drawing. */
function card(ctx, food, p, warp) {
  ctx.beginPath();
  for (const shape of food.cut) trace(ctx, shape.subs, shape.part ? partWarp(food, p, shape.part, warp) : warp);
  if (p.mould > 0) for (const [x, y, r] of food.patches) trace(ctx, ellipse(x, y, r * p.mould), warp);
}

/** Patches, claws and a mask, with the tabs that fold over the doll. `tabs`: 1 open, 0 folded. */
export function drawCostume(ctx, food, { x = 0, y = 0, rot = 0, tabs = 1 } = {}) {
  const p = { ...REST, x, y, rot, py: 100, mould: 1, look: [0, 0] };
  const warp = warpOf(food, p);
  const [fx, fy, gap] = food.face;
  const mask = ellipse(fx, fy + 8, gap / 2 + 27, 45);
  const same = (c) => c;
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  const tab = (tx, ty, a) => {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const at = (u, v) => `${tx + u * c - v * s} ${ty + u * s + v * c}`;
    ctx.beginPath();
    trace(ctx, parse(`M${at(-11, 0)} L${at(-8, -24 * tabs)} L${at(8, -24 * tabs)} L${at(11, 0)} Z`), warp);
    paint(ctx, '#FFFFFF', INK, 4);
  };
  if (tabs > 0.05) {
    for (const side of [-1, 1]) {
      tab(fx + side * (gap / 2 + 14), fy - 28, side * 0.5);
      tab(fx + side * (gap / 2 + 28), fy + 12, side * 1.6);
    }
    for (const [cx, cy, r] of food.patches) tab(cx, cy - r * 0.9, cx > 100 ? 0.6 : -0.6);
  }
  ctx.beginPath();
  trace(ctx, mask, warp);
  for (const [cx, cy, r] of food.patches) trace(ctx, ellipse(cx, cy, r), warp);
  paint(ctx, '#FFFFFF', '#FFFFFF', 22);
  ctx.beginPath();
  trace(ctx, mask, warp);
  paint(ctx, MOULD.skin, INK, 5);
  fuzz(ctx, food, 1, warp, same);
  face(ctx, food, p, warp, same);
  ctx.restore();
}

export function drawPuppet(ctx, food, pose) {
  const p = { ...REST, ...pose };
  const colour = p.ghost ? tint : (c) => c;
  const warp = warpOf(food, p);
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.globalAlpha *= p.alpha;
  ctx.translate(100, 0);
  ctx.scale(p.flip, 1);
  ctx.translate(-100, 0);
  if (p.shadow > 0 && !p.ghost) {
    ctx.beginPath();
    ctx.ellipse(100 + p.x, GROUND, 54 * p.shadow, 9 * p.shadow, 0, 0, TAU);
    ctx.fillStyle = 'rgb(10 26 38 / 0.32)';
    ctx.fill();
  }
  if (p.tail) drawTail(ctx, p.tail, p, warp, colour);
  if (!p.noLegs && !p.ghost) drawLegs(ctx, food, p, warp, colour);
  if (p.paper) {
    const lifted = (x, y) => { warp(x, y); out[0] += 7; out[1] += 6; };
    card(ctx, food, p, lifted);
    paint(ctx, 'rgb(10 26 38 / 0.3)');
    card(ctx, food, p, warp);
    paint(ctx, '#FFFFFF', '#FFFFFF', 25);
    if (p.back) {
      card(ctx, food, p, warp);
      paint(ctx, KRAFT, KRAFT, 16);
      ctx.restore();
      return;
    }
  }
  if (p.split) drawSplit(ctx, food, p, warp, colour);
  else if (p.bands) drawBands(ctx, food, p, p.bands, warp, colour);
  else {
    if (!p.noArms && !p.paper) drawArms(ctx, food, p, warp, colour);
    drawBody(ctx, food, p, warp, colour);
    if (p.mould > 0) fuzz(ctx, food, p.mould, warp, colour);
    face(ctx, food, p, warp, colour);
  }
  if (p.paper && !p.noArms) {
    drawArms(ctx, food, p, warp, colour);
    // Brass fasteners where the arms turn.
    const [al, ar, ay] = food.arms;
    for (const x of [al + 4, ar - 4]) {
      warp(x, ay + (food.lower ?? 0));
      ctx.beginPath();
      ctx.arc(out[0], out[1], 6.5, 0, TAU);
      paint(ctx, colour('#FFD25E'), colour(INK), 4);
    }
  }
  p.over?.(ctx, warp);
  ctx.restore();
}

/** What is left of someone, standing on the same ground as the others. */
export function drawDead(ctx, food, { x = 0, y = 0, sx = 1, sy = 1, rot = 0, alpha = 1, flip = 1, wave = 0, phase = 0, paper = false } = {}) {
  const [c, s] = [Math.cos(rot), Math.sin(rot)];
  const warp = (px, py) => {
    const [X, Y] = [(px - 100) * sx, (py - 200) * sy + wave * 8 * Math.sin(px / 24 + phase)];
    out[0] = 100 + x + X * c - Y * s;
    out[1] = 220 + y + X * s + Y * c;
  };
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.globalAlpha *= alpha;
  ctx.translate(100, 0);
  ctx.scale(flip, 1);
  ctx.translate(-100, 0);
  if (paper) {
    ctx.beginPath();
    for (const { subs, stroke } of food.dead) if (stroke) trace(ctx, subs, warp);
    paint(ctx, '#FFFFFF', '#FFFFFF', 24);
  }
  for (const { subs, fill, stroke, w } of food.dead) {
    ctx.beginPath();
    trace(ctx, subs, warp);
    paint(ctx, fill, stroke, w);
  }
  ctx.restore();
}
