// SVG paths as cubic curves, so that every point can be moved: that is what makes a drawing soft.
const K = 0.5523;
export const out = new Float64Array(2); // where the warp functions leave their result

const line = (curves, x0, y0, x, y) => {
  const n = Math.max(1, Math.ceil(Math.hypot(x - x0, y - y0) / 34));
  for (let i = 0; i < n; i++) {
    const at = (k) => [x0 + (x - x0) * k, y0 + (y - y0) * k];
    curves.push([...at((i + 1 / 3) / n), ...at((i + 2 / 3) / n), ...at((i + 1) / n)]);
  }
};

/** Elliptical arc without rotation of its axes, which is all we use. */
function arc(curves, x0, y0, rx, ry, large, sweep, x, y) {
  const [dx, dy] = [(x0 - x) / 2, (y0 - y) / 2];
  const lambda = (dx / rx) ** 2 + (dy / ry) ** 2;
  if (lambda > 1) [rx, ry] = [rx * Math.sqrt(lambda), ry * Math.sqrt(lambda)];
  const q = Math.sqrt(Math.max(0, (rx * rx * ry * ry) / (rx * rx * dy * dy + ry * ry * dx * dx) - 1)) * (large === sweep ? -1 : 1);
  const [ux, uy] = [(q * rx * dy) / ry, (-q * ry * dx) / rx];
  const [cx, cy] = [ux + (x0 + x) / 2, uy + (y0 + y) / 2];
  const from = Math.atan2((dy - uy) / ry, (dx - ux) / rx);
  let turn = Math.atan2((-dy - uy) / ry, (-dx - ux) / rx) - from;
  if (sweep && turn < 0) turn += 2 * Math.PI;
  if (!sweep && turn > 0) turn -= 2 * Math.PI;
  const n = Math.ceil(Math.abs(turn) / 1.6);
  const step = turn / n;
  const k = (4 / 3) * Math.tan(step / 4);
  for (let i = 0; i < n; i++) {
    const [a, b] = [from + i * step, from + (i + 1) * step];
    curves.push([
      cx + rx * (Math.cos(a) - k * Math.sin(a)), cy + ry * (Math.sin(a) + k * Math.cos(a)),
      cx + rx * (Math.cos(b) + k * Math.sin(b)), cy + ry * (Math.sin(b) - k * Math.cos(b)),
      cx + rx * Math.cos(b), cy + ry * Math.sin(b),
    ]);
  }
}

export function parse(d) {
  const tokens = d.match(/[a-z]|-?(?:\d+\.?\d*|\.\d+)/gi);
  const subs = [];
  let [i, x, y, command, sub] = [0, 0, 0, '', null];
  const next = () => Number(tokens[i++]);
  while (i < tokens.length) {
    if (/[a-z]/i.test(tokens[i])) command = tokens[i++];
    const [ox, oy] = command === command.toLowerCase() ? [x, y] : [0, 0];
    const [x0, y0] = [x, y];
    switch (command.toUpperCase()) {
      case 'M':
        [x, y] = [ox + next(), oy + next()];
        subs.push((sub = { x, y, curves: [], closed: false }));
        command = command === 'm' ? 'l' : 'L';
        break;
      case 'L': [x, y] = [ox + next(), oy + next()]; line(sub.curves, x0, y0, x, y); break;
      case 'H': x = ox + next(); line(sub.curves, x0, y0, x, y); break;
      case 'V': y = oy + next(); line(sub.curves, x0, y0, x, y); break;
      case 'C': {
        const c = [ox + next(), oy + next(), ox + next(), oy + next(), ox + next(), oy + next()];
        sub.curves.push(c);
        [x, y] = [c[4], c[5]];
        break;
      }
      case 'Q': {
        const [qx, qy] = [ox + next(), oy + next()];
        [x, y] = [ox + next(), oy + next()];
        sub.curves.push([x0 + (qx - x0) * 2 / 3, y0 + (qy - y0) * 2 / 3, x + (qx - x) * 2 / 3, y + (qy - y) * 2 / 3, x, y]);
        break;
      }
      case 'A': {
        const [rx, ry, , large, sweep] = [next(), next(), next(), next(), next()];
        [x, y] = [ox + next(), oy + next()];
        arc(sub.curves, x0, y0, rx, ry, large, sweep, x, y);
        break;
      }
      case 'Z':
        line(sub.curves, x, y, sub.x, sub.y);
        sub.closed = true;
        [x, y] = [sub.x, sub.y];
        break;
      default: throw new Error(`Commande SVG inconnue : ${command}`);
    }
  }
  return subs;
}

/** The same drawing in shorter curves, for warps too strong for the long ones. */
export function finer(subs, n = 6) {
  return subs.map((sub) => {
    let [x0, y0] = [sub.x, sub.y];
    const curves = [];
    for (let [x1, y1, x2, y2, x3, y3] of sub.curves) {
      for (let left = n; left > 1; left--) {
        const k = 1 / left;
        const m = (a, b) => a + (b - a) * k;
        const [ax, ay, bx, by, cx, cy] = [m(x0, x1), m(y0, y1), m(x1, x2), m(y1, y2), m(x2, x3), m(y2, y3)];
        const [dx, dy, ex, ey] = [m(ax, bx), m(ay, by), m(bx, cx), m(by, cy)];
        const [fx, fy] = [m(dx, ex), m(dy, ey)];
        curves.push([ax, ay, dx, dy, fx, fy]);
        [x0, y0, x1, y1, x2, y2] = [fx, fy, ex, ey, cx, cy];
      }
      curves.push([x1, y1, x2, y2, x3, y3]);
      [x0, y0] = [x3, y3];
    }
    return { ...sub, curves };
  });
}

export function ellipse(cx, cy, rx, ry = rx) {
  const [a, b] = [rx * K, ry * K];
  return [{
    x: cx + rx, y: cy, closed: true,
    curves: [
      [cx + rx, cy + b, cx + a, cy + ry, cx, cy + ry],
      [cx - a, cy + ry, cx - rx, cy + b, cx - rx, cy],
      [cx - rx, cy - b, cx - a, cy - ry, cx, cy - ry],
      [cx + a, cy - ry, cx + rx, cy - b, cx + rx, cy],
    ],
  }];
}

/** Adds the curves to the current path of `ctx`, each point moved by `warp`, which writes in `out`. */
export function trace(ctx, subs, warp) {
  for (const { x, y, curves, closed } of subs) {
    warp(x, y);
    ctx.moveTo(out[0], out[1]);
    for (const c of curves) {
      warp(c[0], c[1]);
      const [ax, ay] = out;
      warp(c[2], c[3]);
      const [bx, by] = out;
      warp(c[4], c[5]);
      ctx.bezierCurveTo(ax, ay, bx, by, out[0], out[1]);
    }
    if (closed) ctx.closePath();
  }
}

// --- Small mathematics shared by all the animations

export const TAU = 2 * Math.PI;
export const rad = (degrees) => (degrees * Math.PI) / 180;
export const clamp = (v, low = 0, high = 1) => Math.max(low, Math.min(high, v));
export const mix = (a, b, k) => a + (b - a) * k;
export const smooth = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };
export const fract = (v) => v - Math.floor(v);
/** 0 → 1, going past 1 then back. */
export const elastic = (k, bounces = 3) => (k <= 0 ? 0 : k >= 1 ? 1 : 1 - Math.exp(-6 * k) * Math.cos(k * bounces * TAU));
export const noise = (seed) => fract(Math.sin(seed * 127.1 + 311.7) * 43758.5453);
/** Value at `t` along [[time, value], …], easing in and out of each. */
export function key(t, stops) {
  if (t <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    const [[a, from], [b, to]] = [stops[i - 1], stops[i]];
    if (t < b) return mix(from, to, smooth((t - a) / (b - a)));
  }
  return stops.at(-1)[1];
}

/** Where a foot is during a step: on the ground going back, then in the air coming forward. */
export function footAt(phase, stride, lift) {
  const u = fract(phase);
  if (u < 0.5) return { x: stride * (1 - 4 * u), y: 0, rot: 0 };
  const k = (u - 0.5) * 2;
  return { x: stride * (2 * k - 1), y: -lift * Math.sin(Math.PI * k), rot: mix(0.75, -0.35, k) };
}
