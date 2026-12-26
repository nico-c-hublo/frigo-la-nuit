// A bulb that really breaks. Its glass is cut into pieces that still fit together at the first instant; then they fly
// off, turn over, bounce and lie on the floor. In the units of `bulb` in draw.js: the cap is at (0, 0).
import { GLASS, ICE, TAU, at, clamp, disc, ink, mix, noise, smooth, star } from './draw.js';

const HEART = [-5, 124]; // where the glass gives way
const RAYS = 12;
const PULL = 1150;
const DRAG = 2.4; // a blast is fast, then the air slows it
const HELD_S = 0.055; // an instant when everything is broken and nothing has moved yet: the eye needs it

/** Points along the glass, from one side of the cap to the other. */
const OUTLINE = GLASS.slice(1).reduce(
  (points, [a, b, c, d, e, f]) => {
    const [x, y] = points.at(-1);
    for (let i = 1; i <= 9; i++) {
      const k = i / 9;
      const u = 1 - k;
      points.push([u ** 3 * x + 3 * u * u * k * a + 3 * u * k * k * c + k ** 3 * e, u ** 3 * y + 3 * u * u * k * b + 3 * u * k * k * d + k ** 3 * f]);
    }
    return points;
  },
  [GLASS[0]],
);

/** How the glass breaks, for this `seed`: {cracks, pieces}. The neck stays in the cap. */
export function breakGlass(seed) {
  const cuts = Array.from({ length: RAYS }, (_, i) => Math.round(3 + (30 * i) / (RAYS - 1) + (i % (RAYS - 1) ? 1.8 * (noise(seed + i) - 0.5) : 0)));
  const hubs = cuts.map((cut, i) => {
    const [dx, dy] = [OUTLINE[cut][0] - HEART[0], OUTLINE[cut][1] - HEART[1]];
    const share = 0.34 + 0.3 * noise(seed + i + 20);
    const aside = 0.16 * (noise(seed + i + 30) - 0.5);
    return [HEART[0] + dx * share - dy * aside, HEART[1] + dy * share + dx * aside];
  });
  const piece = (points, rim, i) => {
    const [x, y] = [0, 1].map((axis) => points.reduce((sum, p) => sum + p[axis], 0) / points.length);
    const local = ([px, py]) => [px - x, py - y];
    const [dx, dy] = [x - HEART[0], y - HEART[1]];
    const far = Math.hypot(dx, dy) || 1;
    const speed = (rim ? 560 : 330) * (0.6 + 0.7 * noise(seed + i + 40));
    return {
      x, y, points: points.map(local), rim: rim?.map(local), size: Math.max(...points.map((p) => Math.hypot(...local(p)))),
      vx: (dx / far) * speed, vy: (dy / far) * speed * 0.8 - 130,
      turn: (noise(seed + i + 50) - 0.5) * 11, tumble: 4 + 9 * noise(seed + i + 60), tilt: noise(seed + i + 70) * Math.PI, low: noise(seed + i + 80),
    };
  };
  const pieces = [];
  for (let i = 0; i + 2 < RAYS; i += 2) pieces.push(piece([HEART, hubs[i], hubs[i + 1], hubs[i + 2]], null, pieces.length));
  for (let i = 0; i + 1 < RAYS; i++) {
    const rim = OUTLINE.slice(cuts[i], cuts[i + 1] + 1);
    pieces.push(piece([hubs[i], ...rim, hubs[i + 1]], rim, pieces.length));
  }
  return { cracks: cuts.map((cut, i) => [HEART, hubs[i], OUTLINE[cut]]), hubs, pieces };
}

/** The cracks run over the glass before it breaks: `k` from 0 to 1. */
export function drawCracks(ctx, { cracks, hubs }, k) {
  ctx.beginPath();
  cracks.forEach(([from, by, to], i) => {
    const own = clamp(k * 1.6 - 0.6 * noise(i));
    const [first, second] = [clamp(own * 2), clamp(own * 2 - 1)];
    ctx.moveTo(...from);
    ctx.lineTo(mix(from[0], by[0], first), mix(from[1], by[1], first));
    if (second) ctx.lineTo(mix(by[0], to[0], second), mix(by[1], to[1], second));
  });
  if (k > 0.65) hubs.forEach((hub, i) => i % 3 !== 2 && i + 1 < hubs.length && (ctx.moveTo(...hub), ctx.lineTo(...hubs[i + 1])));
  ink(ctx, { width: 3.6 });
}

/** A piece of glass around (0, 0): its thickness, its face, what it reflects. `hot` from 1, white, to 0, cold. */
function drawPiece(ctx, { points, rim, size, tilt }, { hot, isBack }) {
  const path = (x = 0, y = 0) => {
    ctx.beginPath();
    for (const p of points) ctx.lineTo(p[0] + x, p[1] + y);
    ctx.closePath();
  };
  path(3, 4.5);
  ink(ctx, { fill: hot > 0.5 ? '#E9A23B' : '#4B7686', width: 5 });
  path();
  ink(ctx, { fill: isBack ? '#8DB9C8' : `rgb(${mix(200, 255, hot)} ${mix(228, 246, hot)} ${mix(238, 214, hot)})`, stroke: null });
  ctx.save();
  ctx.clip();
  ctx.rotate(tilt);
  ctx.fillStyle = `rgb(255 255 255 / ${isBack ? 0.35 : 0.85})`;
  ctx.fillRect(-size, -size * 0.34, 2 * size, size * 0.3);
  ctx.fillRect(-size, size * 0.1, 2 * size, size * 0.1);
  ctx.restore();
  if (rim) {
    // The round side of the bulb, seen from inside.
    ctx.beginPath();
    for (const [x, y] of rim) ctx.lineTo(x * 0.8, y * 0.8);
    ink(ctx, { stroke: isBack ? '#6E9DAE' : '#8DB9C8', width: 3 });
  }
  path();
  ink(ctx, { width: 5 });
}

/** Where something is, `t` seconds after the blast: it flies, bounces once on `floor`, then lies there. */
function fly({ x, y, vx, vy, turn, tumble }, t, floor) {
  const X = (u) => x + (vx * (1 - Math.exp(-DRAG * u))) / DRAG;
  const Y = (u) => y + (vy * (1 - Math.exp(-DRAG * u))) / DRAG + (PULL * u * u) / 2;
  if (Y(t) < floor || t < 0.05) return { x: X(t), y: Y(t), rot: turn * t, spin: tumble * t, lies: 0 };
  let [before, lands] = [0.05, t]; // when did it touch the floor?
  for (let i = 0; i < 12; i++) {
    const half = (before + lands) / 2;
    if (Y(half) < floor) before = half;
    else lands = half;
  }
  const up = 0.27 * (PULL * lands);
  const lasts = (2 * up) / PULL;
  const u = Math.min(t - lands, lasts);
  const lies = smooth((t - lands - 0.6 * lasts) / (0.4 * lasts));
  return { x: X(lands) + 0.28 * vx * u, y: floor - up * u + (PULL * u * u) / 2, rot: turn * lands + 0.6 * turn * u, spin: tumble * (lands + 0.6 * u), lies };
}

/** The filament, a spring that goes out as it cools. */
function spring(ctx, heat) {
  ctx.beginPath();
  for (let i = 0; i <= 30; i++) ctx.lineTo(-27 + i * 1.8, 9 * Math.sin(i * 1.45));
  ink(ctx, { width: 9 });
  ink(ctx, { stroke: `rgb(${mix(130, 255, heat)} ${mix(140, 150, heat)} ${mix(146, 40, heat)})`, width: 4.5 });
}

/**
 * Everything that flies off, `since` seconds after the blast. `floor` is where it lands, Infinity when there is none;
 * `leaves` from 0 to 1 takes away what lies there; `bits` is how much dust goes with it.
 */
export function drawBlast(ctx, { pieces }, since, { seed, floor = Infinity, leaves = 0, bits = 1 }) {
  const t = Math.max(since * 0.12, since - HELD_S);
  const hot = 1 - smooth((since - 0.06) / 0.35);
  const size = 1 - smooth(leaves);
  const lie = (low) => floor + 34 * (low - 0.3);

  // Dust, that twinkles.
  for (let i = 0; i < 26 * bits; i++) {
    const a = noise(seed + i + 200) * TAU;
    const speed = 420 + 520 * noise(seed + i + 230);
    const p = fly({ x: HEART[0], y: HEART[1], vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, turn: 0, tumble: 0 }, t * (0.7 + 0.3 * noise(i)), Infinity);
    const k = since / (0.7 + 0.6 * noise(seed + i + 260));
    if (k < 1) disc(ctx, p.x, p.y, (2 + 3 * noise(seed + i)) * (1 - k) * (Math.sin(since * 30 + i * 2) > -0.4 ? 1 : 0.4), { fill: i % 3 ? '#FFFFFF' : ICE, stroke: null });
  }
  // Splinters, long and thin.
  for (let i = 0; i < 16 * bits; i++) {
    const a = noise(seed + i + 300) * TAU;
    const speed = 380 + 520 * noise(seed + i + 330);
    const p = fly({ x: HEART[0] + 40 * Math.cos(a), y: HEART[1] + 40 * Math.sin(a), vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 120, turn: 16 * (noise(seed + i + 360) - 0.5), tumble: 9 }, t, lie(noise(seed + i + 390)));
    at(ctx, p.x, p.y, { size }, () => {
      ctx.scale(1, mix(1, 0.4, p.lies));
      ctx.rotate(a + p.rot);
      ctx.beginPath();
      ctx.moveTo(-15 - 9 * noise(i), 0);
      ctx.lineTo(4, -4.5);
      ctx.lineTo(16, 1);
      ctx.lineTo(0, 4);
      ctx.closePath();
      ink(ctx, { fill: i % 2 ? '#FFFFFF' : ICE, width: 3.4 });
    });
  }
  const loose = fly({ x: 0, y: 92, vx: 150 * (noise(seed + 7) - 0.5), vy: -330, turn: 9, tumble: 0 }, t, lie(0.6));
  at(ctx, loose.x, loose.y, { rot: loose.rot * (1 - loose.lies), size }, () => spring(ctx, 1 - smooth(since / 1.1)));

  pieces.forEach((piece, i) => {
    const p = fly(piece, t, lie(piece.low));
    const turned = Math.cos(p.spin);
    at(ctx, p.x, p.y, { size }, () => {
      ctx.scale(1, mix(1, 0.42, p.lies)); // flat on the floor
      ctx.rotate(p.rot);
      ctx.scale(mix(Math.sign(turned || 1) * Math.max(0.14, Math.abs(turned)), 1, p.lies), 1);
      drawPiece(ctx, piece, { hot, isBack: turned < 0 && p.lies < 0.5 });
    });
    // It catches the light when it faces us.
    if (i % 3 === 0 && t > 0.1 && turned > 0.93 && p.lies === 0) at(ctx, p.x, p.y, { rot: 0.4 }, () => star(ctx, 21, { fill: '#FFFFFF', width: 0 }));
  });
}
