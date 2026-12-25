// Drawing tools for the scenery: cel-shaded shapes, text, glows.
export const INK = '#10242E';

const parts = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const byte = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
/** All colours are written #rrggbb. */
export const mix = (a, b, t) => {
  const B = parts(b);
  return `#${parts(a).map((v, i) => byte(v + (B[i] - v) * t)).join('')}`;
};
export const fade = (c, a) => c.slice(0, 7) + byte(a * 255);

/** Same drawing at every load. */
export function dice(seed) {
  let a = seed * 2654435761;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next, in: (low, high) => low + (high - low) * next(), pick: (list) => list[Math.floor(next() * list.length)] };
}

export const rr = (x, y, w, h, r = 0) => {
  const p = new Path2D();
  p.roundRect(x, y, w, h, r);
  return p;
};
export const el = (cx, cy, rx, ry = rx, turn = 0) => {
  const p = new Path2D();
  p.ellipse(cx, cy, rx, ry, turn, 0, 2 * Math.PI);
  return p;
};
const path = (d) => (typeof d === 'string' ? new Path2D(d) : d);

/** `noir`: {night, keep, rim} turns every colour into a dark shape with a lit edge. */
export class Brush {
  constructor(ctx, { noir = null, line = 1.2 } = {}) {
    this.ctx = ctx;
    this.noir = noir;
    this.width = line;
  }

  tone(c) {
    if (!this.noir) return c;
    const body = mix(c.slice(0, 7), this.noir.night, 1 - this.noir.keep);
    return c.length > 7 ? body + c.slice(7) : body;
  }

  /** Filled shape, with its shadow on the right and below, its light on the other side, and its outline. */
  shape(d, colour, { dx = 2, dy = 1.6, shade = 0.26, light = 0.4, edge = 0.9, line = this.width, ink } = {}) {
    const { ctx, noir } = this;
    const p = path(d);
    ctx.save();
    ctx.fillStyle = this.tone(colour);
    ctx.fill(p);
    ctx.clip(p);
    const crescent = (x, y, fill) => {
      const s = new Path2D();
      s.rect(-3000, -3000, 6000, 6000);
      s.addPath(p, new DOMMatrix([1, 0, 0, 1, x, y]));
      ctx.fillStyle = fill;
      ctx.fill(s, 'evenodd');
    };
    if (noir) {
      if (dx || dy) crescent(-dx, -dy, fade(noir.night, 0.55));
      if (light) crescent(edge * 0.8, edge * 0.8, fade(mix(colour.slice(0, 7), noir.rim, 0.55), Math.min(1, light + 0.35)));
    } else {
      if (dx || dy) crescent(-dx, -dy, fade(mix(colour.slice(0, 7), '#0E1E3C', 0.8), shade));
      if (light) crescent(edge, edge, fade('#ffffff', light));
    }
    ctx.restore();
    if (line) this.line(p, noir ? fade(noir.night, 0.9) : (ink ?? mix(colour.slice(0, 7), INK, 0.82)), noir ? line * 0.7 : line, { raw: true });
  }

  fill(d, colour) {
    this.ctx.fillStyle = typeof colour === 'string' ? this.tone(colour) : colour;
    this.ctx.fill(path(d));
  }

  line(d, colour, width = this.width, { cap = 'round', dash = [], raw = false } = {}) {
    const { ctx } = this;
    ctx.lineWidth = width;
    ctx.lineCap = cap;
    ctx.lineJoin = 'round';
    ctx.setLineDash(dash);
    ctx.strokeStyle = raw ? colour : this.tone(colour);
    ctx.stroke(path(d));
    ctx.setLineDash([]);
  }

  /** Draws `fn` with its origin at (x, y). */
  at(x, y, fn, { scale = 1, sx = scale, sy = scale, turn = 0 } = {}) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    if (turn) ctx.rotate(turn);
    if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
    fn(this);
    ctx.restore();
  }

  within(d, fn) {
    this.ctx.save();
    this.ctx.clip(path(d));
    fn(this);
    this.ctx.restore();
  }

  text(words, x, y, size, colour, { font = 'Fredoka', weight = 600, align = 'center', turn = 0, max = 0, raw = false } = {}) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    if (turn) ctx.rotate(turn);
    ctx.font = `${weight} ${size}px "${font}", Fredoka, system-ui, sans-serif`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    const w = ctx.measureText(words).width;
    if (max && w > max) ctx.scale(max / w, max / w);
    ctx.fillStyle = raw ? colour : this.tone(colour);
    ctx.fillText(words, 0, 0);
    ctx.restore();
  }

  /** Soft round light (or shadow, with `mode` multiply). */
  glow(x, y, r, colour, strength = 0.5, { mode = 'screen', squash = 1 } = {}) {
    const { ctx } = this;
    ctx.save();
    ctx.globalCompositeOperation = mode;
    ctx.translate(x, y);
    ctx.scale(1, squash);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, fade(colour, strength));
    g.addColorStop(0.45, fade(colour, strength * 0.42));
    g.addColorStop(1, fade(colour, 0));
    ctx.fillStyle = g;
    ctx.fillRect(-r, -r, 2 * r, 2 * r);
    ctx.restore();
  }

  shadow(x, y, rx, ry = rx * 0.28, strength = 0.34) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, rx * 0.35, 0, 0, rx);
    g.addColorStop(0, fade('#0A1A26', strength));
    g.addColorStop(1, fade('#0A1A26', 0));
    ctx.fillStyle = g;
    ctx.fillRect(-rx, -rx, 2 * rx, 2 * rx);
    ctx.restore();
  }

  sweep(x1, y1, x2, y2, stops) {
    const g = this.ctx.createLinearGradient(x1, y1, x2, y2);
    stops.forEach(([at, colour]) => g.addColorStop(at, this.tone(colour)));
    return g;
  }
}
