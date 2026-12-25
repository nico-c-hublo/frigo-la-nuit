// From the drawings of rooms.js to a set: walls, thickness, shadows, corridors, background.
// "Nuit noire" is the same set in the dark, with a wet floor.
import { WORLD, shortName } from '/shared/map.js';
import { Brush, INK, dice, el, fade, mix, rr } from './brush.js';
import { PIECES, TOP, tape } from './rooms.js';

const lightsOf = (id, look) => (look.neon ? PIECES[id].lights.map((l) => ({ ...l, colour: l.beat ? l.colour : PIECES[id].neon, s: Math.max(l.s, 0.42), r: l.r * 1.15 })) : PIECES[id].lights);

function shell(b, piece, w, h) {
  // Thickness of the compartment, below its front edge
  b.fill(rr(3, 8, w, h + 14, 8), fade('#050D13', 0.35));
  b.fill(rr(-2, h - 14, w + 4, 30, 7), b.sweep(0, h, 0, h + 16, [[0, piece.slab], [1, mix(piece.slab, '#0A1A26', 0.55)]]));
  b.line(`M4 ${h + 6.5} H${w - 4}`, fade('#ffffff', 0.28), 1.2);
  b.line(rr(-2, h - 14, w + 4, 30, 7), INK, 1.3);
}

function shade(b, piece, w, h) {
  // Corners and foot of the walls
  const { ctx } = b;
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  const dark = mix(piece.dark, '#ffffff', 0.25);
  const side = (x1, y1, x2, y2, a, x, y, sw, sh) => {
    const g = ctx.createLinearGradient(x1, y1, x2, y2);
    g.addColorStop(0, fade(dark, a));
    g.addColorStop(1, fade(dark, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x, y, sw, sh);
  };
  side(0, 4, 0, 30, 0.75, 4, 4, w - 8, 26);
  side(4, 0, 22, 0, 0.6, 4, 4, 18, h - 8);
  side(w - 4, 0, w - 18, 0, 0.4, w - 18, 4, 14, h - 8);
  side(0, h, 0, h - 26, 0.35, 4, h - 30, w - 8, 26);
  const g = ctx.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.35, w / 2, h * 0.5, Math.hypot(w, h) * 0.58);
  g.addColorStop(0, fade(dark, 0));
  g.addColorStop(1, fade(dark, 0.62));
  ctx.fillStyle = g;
  ctx.fillRect(4, 4, w - 8, h - 8);
  ctx.restore();
}

function caps(b, piece, w, h) {
  const top = { dx: 0, dy: 1.6, shade: 0.2, line: 1.2, ink: INK };
  b.shape(rr(-2, TOP - 6, 6, h - TOP + 6, [4, 0, 0, 3]), piece.cap, { ...top, dx: 1.4, dy: 0 });
  b.shape(rr(w - 4, TOP - 6, 6, h - TOP + 6, [0, 4, 3, 0]), piece.cap, { ...top, dx: 1.4, dy: 0 });
  b.shape(rr(-2, h - 4, w + 4, 6, 3), piece.cap, top);
}

function room(ctx, id, r, { canvas, box, scale }, look) {
  const piece = PIECES[id];
  const b = new Brush(ctx, look.brush);
  const [w, h] = [r.w, r.h];
  const back = (k) => {
    k.within(rr(0, TOP, w, 44), () => piece.wall(k, w, h));
    k.shape(rr(-2, TOP - 6, w + 4, 7, 3), piece.cap, { dx: 0, dy: 2, shade: 0.2, ink: INK });
    k.line(`M4 ${TOP + 1} V4 M${w - 4} ${TOP + 1} V4`, fade(INK, 0.4), 1);
    piece.hang?.(k, w, h);
    piece.props(k, w, h);
    if (piece.tape) tape(k, piece.tape[0], piece.tape[1], piece.tape[2], piece.tape[3]);
  };
  b.at(r.x, r.y, () => {
    shell(b, piece, w, h);
    b.within(rr(4, 0, w - 8, h - 2), () => {
      piece.floor(b, w, h);
      if (look.brush.noir) {
        // Wet floor: the back of the room is seen in it, upside down
        const copy = Object.assign(document.createElement('canvas'), { width: canvas.width, height: canvas.height });
        const c = copy.getContext('2d');
        c.scale(scale, scale);
        c.translate(-box.x, -box.y);
        const k = new Brush(c, { ...look.brush, noir: { ...look.brush.noir, keep: 0.5 } });
        k.at(r.x, r.y, () => back(k));
        ctx.save();
        ctx.globalAlpha = 0.42;
        ctx.translate(0, 14);
        ctx.scale(1, -1);
        ctx.drawImage(copy, box.x - r.x, box.y - r.y, box.w, box.h);
        ctx.restore();
        copy.width = 0; // phones are slow to give the memory back otherwise
        const fog = ctx.createLinearGradient(0, 10, 0, Math.min(h, 150));
        fog.addColorStop(0, fade(look.brush.noir.night, 0));
        fog.addColorStop(1, fade(look.brush.noir.night, 0.72));
        ctx.fillStyle = fog;
        ctx.fillRect(0, 0, w, h);
      }
      for (const light of lightsOf(id, look)) b.glow(light.x, light.y, light.r, light.colour, light.s * look.light);
      shade(b, piece, w, h);
    });
    back(b);
    caps(b, piece, w, h);
    if (look.neon) for (const light of lightsOf(id, look)) b.glow(light.x, Math.min(light.y, -6), light.r * 0.62, light.colour, light.s * look.light * 0.8);
  });
}

function corridor(b, c) {
  const [A, B] = [PIECES[c.a], PIECES[c.b]];
  const flat = c.dir === 'h';
  const [x, y, w, h] = flat ? [c.x - 4.5, c.y + 4, c.w + 9, c.h - 8] : [c.x + 4, c.y - 4.5, c.w - 8, c.h + 9];
  const cap = mix(A.cap, B.cap, 0.5);
  if (flat) {
    b.fill(rr(c.x + 3, c.y + c.h - 4, c.w - 6, 18, 4), b.sweep(0, c.y + c.h, 0, c.y + c.h + 14, [[0, mix(A.slab, B.slab, 0.5)], [1, '#0F2530']]));
    b.line(rr(c.x + 3, c.y + c.h - 4, c.w - 6, 18, 4), INK, 1.2);
  }
  b.within(rr(x, y, w, h), () => {
    b.fill(rr(x, y, w, h), flat ? b.sweep(x, 0, x + w, 0, [[0, A.floorTone], [1, B.floorTone]]) : b.sweep(0, y, 0, y + h, [[0, A.floorTone], [1, B.floorTone]]));
    // Ribs of the moulded plastic
    if (flat) for (let i = x + 10; i < x + w; i += 13) {
      b.line(`M${i} ${y} V${y + h}`, fade('#14303D', 0.2), 3.4);
      b.line(`M${i + 2.3} ${y} V${y + h}`, fade('#ffffff', 0.34), 1.1);
    }
    else for (let i = y + 10; i < y + h; i += 13) {
      b.line(`M${x} ${i} H${x + w}`, fade('#14303D', 0.2), 3.4);
      b.line(`M${x} ${i + 2.3} H${x + w}`, fade('#ffffff', 0.34), 1.1);
    }
    b.fill(rr(x, y, w, h), flat ? b.sweep(0, y, 0, y + 22, [[0, fade('#14303D', 0.45)], [1, fade('#14303D', 0)]]) : b.sweep(x, 0, x + 16, 0, [[0, fade('#14303D', 0.4)], [1, fade('#14303D', 0)]]));
  });
  if (!flat) {
    for (const side of [c.x - 2, c.x + c.w - 4]) b.shape(rr(side, c.y - 1, 6, c.h + 5, 2), cap, { dx: 1.4, dy: 0, ink: INK });
    return;
  }
  // Back wall of the corridor, with where it leads
  const [fx, fw] = [c.x + 1, c.w - 2];
  b.within(rr(fx, c.y + TOP, fw, 44), () => {
    b.fill(rr(fx, c.y + TOP, fw, 44), b.sweep(0, c.y + TOP, 0, c.y + 4, [[0, mix(cap, '#ffffff', 0.15)], [0.6, mix(cap, '#7FA3B0', 0.3)], [1, mix(cap, '#3F6474', 0.55)]]));
    for (let i = fx + 9; i < fx + fw; i += 13) b.line(`M${i} ${c.y + TOP + 2} V${c.y + 2}`, fade('#3F6474', 0.24), 1.6);
  });
  const middle = c.x + c.w / 2;
  const sign = (words, dy, side) => b.at(middle + side * 3, c.y - 19 + dy, () => {
    b.shape(`M${side * 40} 0 L${side * 33} -7 H${-side * 36} V7 H${side * 33} Z`, side < 0 ? A.cap : B.cap, { dx: 0, dy: 1.6, line: 1 });
    b.shape(el(side * 34, 0, 1.6), side < 0 ? A.accent : B.accent, { line: 0.6, dx: 0, dy: 0, light: 0 });
    b.text(words, -side * 2, 0.7, 8.6, INK, { max: 62 });
  });
  sign(shortName(c.a), -9, -1);
  sign(shortName(c.b), 9, 1);
  b.shape(rr(c.x, c.y + TOP - 6, c.w, 7, 2), cap, { dx: 0, dy: 2, shade: 0.2, ink: INK });
  b.shape(rr(c.x, c.y + c.h - 4, c.w, 6, 2), cap, { dx: 0, dy: 1.6, shade: 0.2, ink: INK });
}

/** Behind the rooms: the inside of the fridge, with huge things standing in the dark. */
function background(b, look) {
  const { x, y, w, h } = WORLD;
  const [deep, back, inner] = look.ground;
  b.ctx.fillStyle = deep;
  b.ctx.fillRect(x - 300, y - 300, w + 600, h + 600);
  const zone = (zx, zy, zw, zh, c) => {
    b.ctx.fillStyle = c;
    b.ctx.fill(rr(zx, zy, zw, zh, 40));
  };
  zone(24, 440, 480, 950, back);
  zone(24, 130, 920, 340, inner);
  zone(424, 130, 520, 1270, inner);
  zone(984, 130, 350, 1270, inner);
  // Condenser at the back of the fridge
  for (let i = 0; i < 9; i++) b.line(`M44 ${490 + i * 100} H470 q22 0 22 25 t-22 25 H66 q-22 0 -22 25`, look.pipe, 11, { raw: true });
  const big = (d, c = look.shape) => {
    b.ctx.fillStyle = c;
    b.ctx.fill(typeof d === 'string' ? new Path2D(d) : d);
  };
  for (let i = 0; i < 30; i++) big(rr(424 + i * 34, 130, 5, 1270, 2), look.rib);
  big('M470 1150 V880 q0 -26 20 -40 v-60 h34 v60 q20 14 20 40 V1150 Z');
  big(rr(890, 420, 90, 190, 18));
  big(el(470, 470, 80, 70));
  big(rr(880, 840, 120, 230, 14));
  big('M960 470 V250 q0 -20 16 -34 v-70 h30 v70 q16 14 16 34 V470 Z');
  big(rr(1270, 430, 80, 200, 20));
  big('M1260 980 V760 q0 -26 20 -40 v-60 h34 v60 q20 14 20 40 V980 Z');
  big(rr(400, 1130, 70, 150, 16));
  big(el(930, 1160, 66, 80));
  const d = dice(77);
  for (let i = 0; i < 90; i++) big(el(d.in(430, 1330), d.in(140, 1390), d.in(2, 5)), look.rib);
}

function make(id, look) {
  return {
    id,
    ...look,
    void: (b) => background(b, look),
    room: (ctx, name, r, target) => room(ctx, name, r, target, look),
    corridor,
    front: (b, name, r) => PIECES[name].front(b, r.w, r.h),
    live: (b, name, t, state) => PIECES[name].live?.(b, t, state),
    lights: (name) => lightsOf(name, look),
    weather: (name) => PIECES[name].weather,
  };
}

export const VEILLEUSE = make('veilleuse', {
  brush: { line: 1.2 },
  back: '#0B1B26',
  ground: ['#0B1B26', '#132833', '#17323F'],
  pipe: '#1D3643', shape: '#122A37', rib: '#1B3947',
  light: 0.75,
  night: { colour: '#3A5F8C', mode: 'multiply', strength: 0.97, glow: 0.4 },
});

export const NUIT_NOIRE = make('nuit-noire', {
  brush: { line: 1.1, noir: { night: '#050E16', keep: 0.46, rim: '#BFEFFF' } },
  back: '#03090E',
  ground: ['#03090E', '#050D14', '#07131C'],
  pipe: '#0A1923', shape: '#050F17', rib: '#0A1B26',
  light: 1.15,
  neon: true,
  mirror: true,
  night: { colour: '#2A3E5C', mode: 'multiply', strength: 0.97, glow: 0.4 },
});
