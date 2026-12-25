// "Veilleuse": every room is a small stage set, with a back wall, a floor of its own and food as furniture.
// Coordinates are local to the room: (0, 0) is its top left corner, the back wall goes from -40 to 4.
// `floorTone` colours the corridors that lead here, `neon` is the only light left in "Nuit noire".
// Scenery only stands where nobody can walk: against the walls, or flat on the floor.
import { INK, dice, el, fade, mix, rr } from './brush.js';
import { cube, egg } from './objects.js';

export const TOP = -40; // top of the back wall
const BASE = 9; // where things standing against it touch the floor

// --- Food and containers. Origin: middle of the base.

function bottle(b, { w = 30, h = 110, glass, label, words, ink = '#2C3B30', cap = '#D9A441', font = 'Shrikhand', level = 0 }) {
  const n = w * 0.19;
  const s = w / 2;
  b.shadow(2, 0, w * 0.75, 6);
  b.shape(`M${-n} ${-h + 5} V${-h * 0.7} C${-n} ${-h * 0.6} ${-s} ${-h * 0.6} ${-s} ${-h * 0.46} V-4 Q${-s} 0 ${-s + 4} 0 H${s - 4} Q${s} 0 ${s} -4 V${-h * 0.46} C${s} ${-h * 0.6} ${n} ${-h * 0.6} ${n} ${-h * 0.7} V${-h + 5} Z`, glass, { dx: w * 0.2, dy: 2 });
  if (level) b.fill(`M${-s + 1.5} ${-h * level} H${s - 1.5} V-4 Q${s - 1.5} -1.5 ${s - 4} -1.5 H${-s + 4} Q${-s + 1.5} -1.5 ${-s + 1.5} -4 Z`, fade(mix(glass, '#1B2A20', 0.35), 0.6));
  b.shape(rr(-n - 1.4, -h, 2 * n + 2.8, 9, 2), cap);
  b.line(`M${-s + 4} ${-h * 0.43} V${-h * 0.36} M${-s + 4} -9 V-6 M${-n + 2} ${-h * 0.88} V${-h * 0.72}`, fade('#ffffff', 0.8), 2);
  if (label) {
    b.shape(rr(-s + 0.6, -h * 0.34, w - 1.2, h * 0.23, 1), label, { dx: w * 0.12, dy: 0, line: 0.8 });
    if (words) b.text(words, 0, -h * 0.225, w * 0.3, ink, { font, weight: 400, max: w - 5 });
  }
}

function jar(b, { w = 32, h = 40, inside, lid = '#D8452F', label, words, ink = INK, glass = '#DCEBE6' }) {
  const s = w / 2;
  b.shadow(2, 0, w * 0.72, 6);
  b.shape(rr(-s, -h + 5, w, h - 5, 6), glass, { dx: w * 0.12 });
  b.fill(rr(-s + 2.4, -h + 12, w - 4.8, h - 14.4, 4), inside);
  b.fill(rr(-s + w * 0.68, -h + 12, w * 0.32 - 2.4, h - 14.4, 4), fade('#0E1E3C', 0.16));
  if (label) {
    b.shape(rr(-s + 3, -h * 0.55, w - 6, h * 0.34, 1.5), label, { line: 0.8, dx: 0, dy: 0, light: 0 });
    b.text(words, 0, -h * 0.37, h * 0.17, ink, { max: w - 10 });
  }
  b.line(`M${-s + 4.5} ${-h + 13} V-7`, fade('#ffffff', 0.75), 1.8);
  b.shape(rr(-s + 1, -h, w - 2, 8, 2.5), lid);
}

function carton(b, { w = 36, h = 74, colour, words, sub, ink = '#ffffff', band = '#ffffff', fruit }) {
  const s = w / 2;
  b.shadow(3, 0, w * 0.8, 7);
  b.shape(`M${s} ${-h * 0.78} L${s + 8} ${-h * 0.8} V-5 L${s} 0 Z`, mix(colour, '#0E1E3C', 0.3), { light: 0, dx: 0 });
  b.shape(`M${s} ${-h * 0.78} L${s + 4} ${-h + 6} L${s + 8} ${-h * 0.8} Z`, mix(colour, '#0E1E3C', 0.4), { light: 0, dx: 0 });
  b.shape(rr(-s, -h * 0.78, w, h * 0.78, 1), colour, { dx: 3 });
  b.shape(`M${-s} ${-h * 0.78} L${-s + 2} ${-h + 6} H${s + 4} L${s} ${-h * 0.78} Z`, mix(colour, '#ffffff', 0.25), { dx: 0 });
  b.shape(rr(-s + 1, -h, w + 3, 7, 1), mix(colour, '#ffffff', 0.5), { dx: 0 });
  b.fill(rr(-s + 0.7, -h * 0.3, w - 1.4, h * 0.12, 0), band);
  b.text(words, 0, -h * 0.56, w * 0.32, ink, { max: w - 6 });
  if (sub) b.text(sub, 0, -h * 0.24, w * 0.16, colour, { max: w - 6 });
  if (fruit) fruit(b);
}

function postit(b, x, y, words, colour, turn = 0) {
  b.at(x, y, () => {
    b.fill(rr(-9.5, -8, 21, 20, 1), fade('#0A1A26', 0.2));
    b.shape(rr(-10, -10, 20, 20, 0.8), colour, { line: 0.7, dx: 0, dy: 2, shade: 0.12 });
    words.split('|').forEach((line, i, all) => b.text(line, 0, (i - (all.length - 1) / 2) * 6.2 + 0.5, 6.4, '#33424A', { font: 'Caveat Brush', weight: 400, max: 18 }));
  }, { turn });
}

/** The name of the room, on a strip of masking tape like on any leftover in the fridge. */
export function tape(b, x, y, words, turn = -0.02, size = 11) {
  b.at(x, y, () => {
    b.ctx.font = `400 ${size}px "Caveat Brush", Fredoka, sans-serif`;
    const w = b.ctx.measureText(words).width + 16;
    const s = w / 2;
    b.fill(rr(-s, -6, w + 1, 15, 1), fade('#0A1A26', 0.22));
    b.shape(`M${-s} -7.5 H${s} l-1.500 2.500 l2 2.500 l-2 2.500 l2 2.500 l-2 2.500 l1.500 2.500 H${-s} l1.500 -2.500 l-2 -2.500 l2 -2.500 l-2 -2.500 l2 -2.500 Z`, '#F7EBC8', { line: 0.7, dx: 0, dy: 1.4, shade: 0.12 });
    b.text(words, 0, 0.6, size, '#22333D', { font: 'Caveat Brush', weight: 400 });
  }, { turn });
}

function leaf(b, x, y, size, turn, colour, vein = mix(colour, '#23401F', 0.4)) {
  b.at(x, y, () => {
    b.shape('M0 0 C-5 -4 -6 -13 0 -20 C6 -13 5 -4 0 0 Z', colour, { dx: 1.6, line: 0.8 });
    b.line('M0 0 V-16 M0 -5 L-3 -8 M0 -5 L3 -8 M0 -10 L-2.500 -12.500 M0 -10 L2.500 -12.500', vein, 0.7);
  }, { scale: size / 20, turn });
}

// --- Rooms

const congelateur = {
  dark: '#2C6A93', cap: '#F2FBFE', slab: '#5C9EC2', accent: '#8FE0FF', floorTone: '#A5D8EE', neon: '#1FB4FF',
  floor(b, w, h) {
    const d = dice(11);
    b.fill(rr(0, 0, w, h), b.sweep(0, 0, w * 0.7, h, [[0, '#CBEBF7'], [0.5, '#9FD5EC'], [1, '#74B8DC']]));
    for (let i = 0; i < 9; i++) b.fill(el(d.in(20, w - 20), d.in(20, h - 15), d.in(18, 46), d.in(8, 20), d.in(-0.4, 0.4)), fade('#4E9FCB', 0.2));
    for (const [x, y] of [[118, 138], [206, 52], [58, 74]]) {
      for (let i = 0; i < 9; i++) {
        const [px, py] = [x + d.in(-20, 20), y + d.in(-9, 9)];
        b.fill(el(px, py, 3.6, 3.2), fade('#4F9A57', 0.5));
        b.fill(el(px - 1, py - 1, 1.2), fade('#ffffff', 0.4));
      }
    }
    const crack = (points) => {
      b.at(1.2, 1.4, () => b.line(points, fade('#3E86B4', 0.55), 1.6));
      b.line(points, fade('#ffffff', 0.85), 1.1);
    };
    crack('M8 118 L42 104 L70 116 L108 96 L150 108 L176 84 L222 92 M108 96 L100 62 L120 36 M150 108 L164 142 L150 178 M42 104 L34 82');
    crack('M176 84 L186 58 M222 92 L252 80 L290 86');
    b.line('M96 170 C150 150 180 184 232 160 M88 60 C120 78 150 40 196 64', fade('#ffffff', 0.45), 1.2);
    for (let i = 0; i < 34; i++) b.fill(el(d.in(8, w - 8), d.in(12, h - 8), d.in(0.6, 1.8)), fade('#ffffff', 0.6));
    b.shape('M0 16 C30 26 40 18 62 24 C90 30 110 16 140 20 C176 26 190 14 226 18 C262 24 292 16 320 26 V0 H0 Z', '#F4FCFF', { line: 0, dx: 0, dy: 4, shade: 0.16, light: 0 });
    b.shape(`M0 20 C16 34 8 58 14 70 C18 90 6 110 10 130 C16 150 4 168 16 178 C18 186 14 194 18 ${h} H0 Z`, '#F4FCFF', { line: 0, dx: 4, dy: 0, shade: 0.16, light: 0 });
    b.shape(`M88 ${h} C98 186 120 192 140 188 C170 184 200 194 226 190 C262 184 292 182 ${w} 170 V${h} Z`, '#F4FCFF', { line: 0, dx: 0, dy: 0, light: 0.8, edge: 2 });
  },
  wall(b, w) {
    b.fill(rr(0, TOP, w, 44), b.sweep(0, TOP, 0, 4, [[0, '#E6F6FC'], [0.6, '#B5DDEE'], [1, '#86BEDB']]));
    for (const y of [-28, -17, -6]) {
      b.line(`M4 ${y} H${w - 4}`, '#5E93B3', 5.4);
      b.line(`M4 ${y} H${w - 4}`, '#BBD9E6', 3.6);
      b.line(`M4 ${y - 1} H${w - 4}`, '#F1FAFD', 1);
    }
    const d = dice(5);
    for (let i = 0; i < 16; i++) b.fill(el(d.in(4, w - 4), d.in(-34, 0), d.in(6, 16), d.in(2, 5)), fade('#F6FCFF', 0.75));
  },
  hang(b, w) {
    const d = dice(8);
    let line = `M0 ${TOP - 7} H${w} V${TOP + 1}`;
    for (let x = w; x > 4; ) {
      const step = d.in(7, 13);
      line += ` L${(x - step / 2).toFixed(1)} ${(TOP + d.in(7, 23)).toFixed(1)} L${(x - step).toFixed(1)} ${TOP + 2}`;
      x -= step;
    }
    b.within(rr(0, TOP - 8, w, 60), () => b.shape(`${line} L0 ${TOP} Z`, '#EAF8FD', { dx: 1.4, dy: 1, line: 0.9, ink: '#4B86A8' }));
  },
  props(b) {
    // Frozen peas
    b.at(46, BASE, () => {
      b.shadow(4, 0, 44, 8);
      b.shape('M-32 -52 L-27 -57 L-22 -53 L-16 -58 L-10 -54 L-3 -59 L4 -54 L11 -58 L17 -53 L23 -56 L30 -50 C28 -40 34 -20 31 -4 Q30 0 24 0 H-26 Q-32 0 -33 -5 C-36 -22 -30 -38 -32 -52 Z', '#3C9A5B', { dx: 5 });
      b.fill('M-31 -44 C-10 -36 10 -52 30 -42 L31 -30 C10 -40 -10 -24 -32 -32 Z', '#F4FBF3');
      b.text('PETITS POIS', -1, -37.6, 9, '#22713F', { turn: -0.02, max: 54 });
      for (const [x, y] of [[-18, -16], [-9, -12], [-2, -18], [7, -13], [-13, -7], [-3, -7], [14, -19], [16, -8]]) b.shape(el(x, y, 5), '#8ED069', { line: 0.8, dx: 1.4 });
      b.line('M-26 -28 q3 10 0 22 M24 -26 q-3 8 1 18', fade('#ffffff', 0.45), 1.6);
    }, { turn: -0.03 });
    for (const [x, y] of [[84, 14], [92, 17], [89, 11], [101, 13]]) b.shape(el(x, y, 3.2), '#7CC65A', { line: 0.8, dx: 1 });
    // Ice lolly, leaning
    b.at(122, BASE, () => {
      b.shadow(6, 0, 20, 5);
      b.at(0, 0, () => {
        b.shape(rr(-3, -16, 6, 17, 2.5), '#E5C08A', { dx: 1.4 });
        b.shape('M-13 -14 V-46 C-13 -62 13 -62 13 -46 V-14 Q13 -11 10 -11 H-10 Q-13 -11 -13 -14 Z', '#F0567E', { dx: 4 });
        b.within('M-13 -14 V-46 C-13 -62 13 -62 13 -46 V-14 Z', () => {
          b.fill(rr(-14, -34, 28, 12), '#FFC94D');
          b.fill(rr(-14, -22, 28, 12), '#FFF1DA');
        });
        b.line('M-7.500 -48 V-20 M7 -50 V-20', fade('#ffffff', 0.5), 2);
      }, { turn: 0.16 });
    });
    // Ice cream tub
    b.at(174, BASE, () => {
      b.shadow(3, 0, 36, 7);
      b.shape('M-26 -32 H26 L22 -3 Q21.500 0 18 0 H-18 Q-21.500 0 -22 -3 Z', '#F9E7BF', { dx: 5 });
      b.shape('M-25 -26 H25 L23.500 -14 H-23.500 Z', '#7A4A2B', { dx: 5, line: 0.8 });
      b.text('VANILLE', 0, -19.700, 9, '#FFF3D6', { font: 'Shrikhand', weight: 400, max: 40 });
      b.shape(rr(-28, -38, 56, 8, 3), '#7A4A2B', { dx: 3 });
      b.shape('M-20 -38 C-22 -44 -8 -47 0 -45 C10 -48 24 -44 20 -38 Z', '#FFFFFF', { line: 0.9 });
    });
    b.at(306, BASE, () => { cube(b, 0, 2, 15, 0.1); cube(b, -3, -12, 12, -0.12); });
  },
  front(b, w, h) {
    b.shape(`M92 ${h} C104 ${h - 11} 122 ${h - 6} 138 ${h - 9} C160 ${h - 13} 184 ${h - 5} 208 ${h - 8} C222 ${h - 11} 232 ${h - 4} 236 ${h} Z`, '#FFFFFF', { line: 0.9, ink: '#6BA9CB', dx: 0, dy: -2, light: 0 });
  },
  tape: [252, -22, 'Le congélateur', -0.03],
  lights: [{ x: 150, y: 30, r: 190, colour: '#9FE6FF', s: 0.34 }],
  weather: { kind: 'snow', n: 46 },
};

const plafonnier = {
  dark: '#8A4A16', cap: '#FFF6D8', slab: '#A9702B', accent: '#FFC24A', floorTone: '#F0C070', neon: '#FF9A12',
  floor(b, w, h) {
    b.fill(rr(0, 0, w, h), '#EDB04A');
    b.glow(w / 2, 6, 230, '#FFF3BE', 1, { mode: 'source-over', squash: 0.86 });
    // Moulded diffuser: small prisms, each with a lit and a shaded side
    for (let y = 0, row = 0; y < h + 12; y += 12, row++) {
      for (let x = row % 2 ? 0 : -12; x < w + 12; x += 24) {
        b.fill(`M${x} ${y} l12 -12 l12 12 Z`, fade('#FFFDF0', 0.34));
        b.fill(`M${x} ${y} l12 12 l12 -12 Z`, fade('#A85F18', 0.13));
      }
    }
    b.line('M262 176 C222 196 210 158 172 170 C128 184 102 150 78 160 C40 176 20 130 44 104 C64 84 40 50 58 8', fade('#6B3A12', 0.35), 4.6);
    b.line('M262 174 C222 194 210 156 172 168 C128 182 102 148 78 158 C40 174 20 128 44 102 C64 82 40 48 58 6', '#33414A', 3);
    b.line('M262 173.200 C222 193.200 210 155.200 172 167.200 C128 181.200 102 147.200 78 157.200', fade('#8FA3AD', 0.9), 0.8);
    const d = dice(3);
    for (let i = 0; i < 10; i++) b.fill(el(d.in(20, w - 20), d.in(26, h - 14), d.in(1, 2.4), 1.1, d.in(0, 3)), fade('#8A4A16', 0.4));
  },
  wall(b, w) {
    b.fill(rr(0, TOP, w, 44), b.sweep(0, TOP, 0, 4, [[0, '#FFF4CC'], [0.55, '#F7D27C'], [1, '#D8963F']]));
    for (let x = 14; x < w; x += 13) b.line(`M${x} ${TOP + 4} V1`, fade('#B87526', 0.3), 1.2);
    b.line(`M0 -1 H${w}`, fade('#8A4A16', 0.4), 3, { cap: 'butt' });
  },
  hang(b, w) {
    // The ceiling light itself
    b.shape(rr(84, -58, 172, 58, 16), '#D9E0DF', { dx: 6, dy: 4 });
    b.fill(rr(90, -52, 160, 46, 12), '#FFFBE6');
    b.glow(170, -30, 92, '#FFE48A', 0.85, { mode: 'source-over', squash: 0.4 });
    for (let x = 100; x < 248; x += 10) b.line(`M${x} -51 V-7`, fade('#E4A63A', 0.42), 1.5);
    for (const x of [130, 170, 210]) {
      b.fill(el(x, -28, 11, 12), '#FFFFFF');
      b.line(`M${x - 4} -20 l2 -10 l2 5 l2 -5 l2 10`, '#F2962B', 1.3);
    }
    b.line('M96 -47 H232', fade('#ffffff', 0.9), 2.4);
    for (const x of [90, 250]) for (const y of [-52, -6]) b.shape(el(x, y, 2.6), '#A6B4B8', { line: 0.8, dx: 0.8 });
    // Fairy lights on both sides
    for (const [from, to] of [[4, 82], [258, w - 4]]) {
      const m = (from + to) / 2;
      b.line(`M${from} -36 Q${(from + m) / 2} -14 ${m} -32 Q${(m + to) / 2} -14 ${to} -36`, '#5B4327', 1.3);
      for (let i = 1; i < 8; i++) {
        const t = (i % 4) / 4 || 0.02;
        const [p, q] = i < 4 ? [from, m] : [m, to];
        const y = i < 4 ? -36 + 38 * t * (1 - t) + 4 * t : -32 + 38 * t * (1 - t) - 4 * t;
        b.shape(el(p + (q - p) * t, y + 4.5, 2.7, 3.8), ['#FF7A59', '#FFD54A', '#7FD8C4', '#F28CB1'][i % 4], { line: 0.8, dx: 0.8 });
      }
    }
  },
  props(b) {
    // Door switch
    b.at(296, BASE, () => {
      b.shadow(2, 0, 26, 6);
      b.shape(rr(-20, -30, 40, 30, 4), '#F4F1E4', { dx: 4 });
      b.shape(rr(-7, -42, 14, 14, 3), '#E5533D', { dx: 3 });
      b.text('PORTE', 0, -18, 7.500, '#5B4327');
      b.line('M-12 -9 H12', '#C9BFA2', 2);
    });
    // Spare bulb and its box
    b.at(30, BASE, () => {
      b.shadow(4, 0, 34, 7);
      b.shape(rr(-20, -34, 30, 34, 1.500), '#4B7FB8', { dx: 5 });
      b.fill('M-20 -20 H10 V-9 H-20 Z', '#FFD54A');
      b.text('15 W', -5, -14.200, 9, '#22333D');
      b.shape('M-20 -34 L-14 -42 H16 L10 -34 Z', '#7FA9D6', { dx: 0 });
      b.at(26, 1, () => {
        b.shape(rr(-5, -8, 10, 9, 2), '#A6B4B8', { dx: 2 });
        b.shape('M-5 -8 C-6 -14 -13 -15 -13 -23 A13 12 0 0 1 13 -23 C13 -15 6 -14 5 -8 Z', '#F2F0E2', { dx: 3 });
        b.line('M-3 -9 L-4 -20 L0 -16 L4 -20 L3 -9', '#8C7A5A', 0.9);
        b.fill(el(-6, -26, 2, 4, 0.6), '#ffffff');
      }, { turn: 0.1 });
    });
  },
  front() {},
  tape: [45, -45, 'Le plafonnier', -0.04],
  lights: [{ x: 170, y: -20, r: 210, colour: '#FFD777', s: 0.5 }, { x: 294, y: 140, r: 74, colour: '#FFE79A', s: 0.6 }],
  weather: { kind: 'dust', n: 26, colour: '#FFF7D0' },
};

const condiments = {
  dark: '#5A1E1B', cap: '#FFF3E4', slab: '#8E3A2E', accent: '#FF7A59', floorTone: '#EFC0A8', neon: '#FF3A22',
  floor(b, w, h) {
    // Checked tablecloth
    b.fill(rr(0, 0, w, h), '#FBEAD2');
    for (let x = 4; x < w; x += 32) b.fill(rr(x, 0, 16, h), fade('#D8503D', 0.42));
    for (let y = 4; y < h; y += 32) b.fill(rr(0, y, w, 16), fade('#D8503D', 0.42));
    for (let x = 4; x < w; x += 32) for (let y = 4; y < h; y += 32) b.fill(rr(x, y, 16, 16), fade('#A82A20', 0.3));
    b.line('M34 0 C28 60 42 130 32 200 M176 0 C184 70 170 140 180 200', fade('#ffffff', 0.28), 5);
    // Ketchup, mustard, and whoever stepped in it
    b.shape('M62 58 C50 50 60 38 74 42 C84 34 104 40 100 52 C112 58 100 70 88 66 C80 76 62 72 62 58 Z', '#C72F22', { dx: 0, dy: 2.500, line: 0.9 });
    b.fill(el(76, 48, 7, 2.200, -0.2), fade('#ffffff', 0.6));
    for (const [x, y, t] of [[112, 78, 0.5], [120, 92, 0.6], [132, 100, 0.8], [141, 113, 0.8]]) b.fill(el(x, y, 4.200, 2.500, t), fade('#C72F22', 0.55));
    b.line('M40 164 q8 -14 16 0 t16 0 t16 0 t14 -6', '#8E5A0C', 6.6);
    b.line('M40 164 q8 -14 16 0 t16 0 t16 0 t14 -6', '#F2B92B', 4.800);
    b.line('M41 161 q7 -10 13 0', fade('#ffffff', 0.7), 1);
    const d = dice(4);
    for (let i = 0; i < 18; i++) b.fill(el(d.in(8, w - 8), d.in(20, h - 8), 1, 0.8), d.pick(['#3B2A20', '#7A4A2B']));
  },
  wall(b, w) {
    // Bistro tiles
    b.fill(rr(0, TOP, w, 44), '#F8F1E1');
    for (let y = TOP, row = 0; y < 4; y += 9, row++) for (let x = row % 2 ? -9 : 0; x < w; x += 18) {
      b.fill(rr(x + 0.7, y + 0.7, 16.6, 7.6, 1), row === 3 ? '#C9402F' : '#FFFBF0');
      b.fill(rr(x + 2, y + 1.500, 14, 1.200, 0.6), fade('#ffffff', 0.7));
    }
    b.fill(rr(0, TOP, w, 44), b.sweep(0, TOP, 0, 4, [[0, fade('#5A1E1B', 0)], [1, fade('#5A1E1B', 0.34)]]));
  },
  hang(b, w) {
    b.line(`M6 -14 H${w - 6}`, INK, 5);
    b.line(`M6 -14 H${w - 6}`, '#D5E0E5', 3.2);
    b.line(`M6 -15 H${w - 6}`, '#ffffff', 0.9);
  },
  props(b) {
    // Ketchup
    b.at(27, BASE, () => {
      b.shadow(3, 0, 24, 6);
      b.shape('M-4 -78 H4 L6 -68 C16 -62 17 -54 17 -44 V-5 Q17 0 12 0 H-12 Q-17 0 -17 -5 V-44 C-17 -54 -16 -62 -6 -68 Z', '#D33425', { dx: 6 });
      b.shape('M-7 -66 L-3 -82 H3 L7 -66 Z', '#FBF7EC', { dx: 2 });
      b.shape('M-16 -42 H16 V-16 H-16 Z', '#FFF4DC', { dx: 5, line: 0.8 });
      b.text('Ketchup', 0, -29, 9, '#B3271A', { font: 'Shrikhand', weight: 400, max: 28 });
      b.line('M-12 -52 V-46 M-12 -12 V-6', fade('#ffffff', 0.8), 2);
    });
    b.at(66, BASE, () => jar(b, { w: 30, h: 38, inside: '#E8B021', lid: '#2F5B45', label: '#FFF4DC', words: 'MOUTARDE', ink: '#6E4A05' }));
    // Pickles
    b.at(103, BASE, () => {
      jar(b, { w: 36, h: 54, inside: '#8FB453', lid: '#D9A441' });
      for (const [x, y, t] of [[-9, -20, 0.1], [0, -26, -0.12], [9, -19, 0.08], [-4, -13, 0.2]]) b.shape(el(x, y, 4, 10, t), '#4F8231', { line: 0.8, dx: 1.500 });
      b.line('M-13 -40 V-8', fade('#ffffff', 0.8), 1.8);
    });
    // Mayonnaise tube standing on its cap
    b.at(141, BASE, () => {
      b.shadow(2, 0, 18, 5);
      b.shape(rr(-8, -10, 16, 10, 2), '#2F6FB0', { dx: 3 });
      b.shape('M-9 -10 L-15 -62 H15 L9 -10 Z', '#FFF9E3', { dx: 4 });
      b.shape(rr(-16, -67, 32, 7, 1), '#E8DCB4', { dx: 2 });
      b.text('MAYO', 0, -40, 9.500, '#2F6FB0', { max: 22 });
      b.fill('M-12.500 -30 H12.500 L11.500 -22 H-11.500 Z', '#F2B92B');
    });
    b.at(174, BASE, () => bottle(b, { w: 19, h: 66, glass: '#B3271A', cap: '#2F5B45', label: '#F2B92B', words: 'AÏE', ink: '#7A130B' }));
    // Pepper mill
    b.at(207, BASE, () => {
      b.shadow(2, 0, 20, 5);
      b.shape('M-12 0 C-10 -12 -6 -14 -7 -24 C-8 -32 -12 -34 -11 -42 H11 C12 -34 8 -32 7 -24 C6 -14 10 -12 12 0 Z', '#7A4A2B', { dx: 5 });
      b.shape('M-11 -42 C-11 -56 11 -56 11 -42 Z', '#8F5A36', { dx: 4 });
      b.shape(el(0, -55, 4), '#D5E0E5', { dx: 1.400 });
      b.line('M-9 -42 H9', '#D5E0E5', 1.8);
    });
    // Lemon half
    b.at(228, BASE + 2, () => {
      b.shape(el(0, -8, 9, 9), '#F6D33C', { dx: 2 });
      b.fill(el(0, -8, 6.500), '#FFF6BF');
      for (let i = 0; i < 6; i++) b.at(0, -8, () => b.line('M0 -1 V-5.500', '#E8B021', 1), { turn: (i * Math.PI) / 3 });
    });
  },
  front() {},
  tape: [72, -44, 'Les condiments', 0.03],
  lights: [{ x: 90, y: 40, r: 160, colour: '#FFB08A', s: 0.32 }],
  weather: { kind: 'dust', n: 10, colour: '#FFE3C4' },
};

const ventilateur = {
  dark: '#233A48', cap: '#DCE7EB', slab: '#4A616E', accent: '#BFE6F5', floorTone: '#8FA6B2', neon: '#5FA8E8',
  floor(b, w, h) {
    b.fill(rr(0, 0, w, h), b.sweep(0, 0, w, h, [[0, '#A9BDC7'], [0.5, '#8DA5B1'], [1, '#6E8896']]));
    for (let x = 10; x < w; x += 9) for (let y = 34; y < h - 4; y += 9) {
      if (x % 81 < 9 || (y - 34) % 72 < 9) continue;
      b.fill(el(x, y, 1.9, 1.500), fade('#1B323E', 0.5));
      b.fill(el(x + 0.3, y + 0.9, 1.600, 0.7), fade('#ffffff', 0.25));
    }
    for (const x of [6, 87, 168, 249]) b.line(`M${x} 6 V${h}`, fade('#3D5563', 0.55), 1.300);
    for (const y of [38, 110, 182]) b.line(`M0 ${y} H${w}`, fade('#3D5563', 0.55), 1.300);
    for (const x of [6, 87, 168, 249]) for (const y of [38, 110, 182]) b.shape(el(x, y, 2.6), '#C6D4DA', { line: 0.8, dx: 0.8 });
    // Do not stand here
    b.within(rr(92, 16, 162, 10), () => {
      b.fill(rr(92, 16, 162, 10), '#F2B92B');
      for (let x = 84; x < 264; x += 14) b.fill(`M${x} 26 l7 -10 h7 l-7 10 Z`, '#22333D');
    });
    b.line('M40 178 C90 150 130 190 158 150 M100 60 C140 80 200 48 244 74 M20 96 C60 84 90 120 140 98', fade('#F4FBFE', 0.6), 2);
    b.line('M50 186 C96 160 130 196 152 170 M110 68 C146 86 200 58 236 82', fade('#F4FBFE', 0.35), 1.2);
  },
  wall(b, w) {
    b.fill(rr(0, TOP, w, 44), b.sweep(0, TOP, 0, 4, [[0, '#B7C8D0'], [1, '#6B8492']]));
    for (let x = 0; x < w; x += 8) b.fill(rr(x, TOP, 3.600, 44), fade('#3D5563', 0.28));
    b.fill(rr(0, -8, w, 12), '#54697A');
    b.line(`M0 -8 H${w}`, fade('#ffffff', 0.4), 1);
  },
  hang(b) {
    // Mouth of the big fan: its blades turn, see live()
    b.shape(rr(116, -72, 92, 76, 8), '#CBD8DE', { dx: 5, dy: 3 });
    b.shape(el(162, -33, 36), '#EEF4F6', { dx: 4 });
    b.fill(el(162, -33, 31), '#142A36');
    for (const [x, y] of [[122, -66], [202, -66], [122, -2], [202, -2]]) b.shape(el(x, y, 2.600), '#8DA5B1', { line: 0.8, dx: 0.8 });
    // Duct
    b.shape('M214 4 V-26 Q214 -46 234 -46 H262 V-22 H242 Q238 -22 238 -16 V4 Z', '#C6D4DA', { dx: 5, dy: 4 });
    for (const y of [-2, -9, -16]) b.line(`M214 ${y} H238`, '#6E8896', 1.500);
    b.line('M246 -46 V-22 M254 -46 V-22', '#6E8896', 1.500);
  },
  props(b) {
    b.at(98, BASE, () => {
      b.shadow(2, 0, 18, 5);
      b.shape(rr(-12, -28, 24, 28, 2), '#E9EEF0', { dx: 3 });
      for (let y = -24; y < -3; y += 4) b.line(`M-8 ${y} H8`, '#9FB3BD', 1.800);
      b.shape(rr(-13, -31, 26, 5, 1.500), '#4B7FB8');
    });
    b.at(246, BASE, () => {
      b.shape(el(-10, -4, 6, 5), '#B7C3C8', { line: 0.8 });
      b.shape(el(0, -5, 8, 6), '#CBD5D9', { line: 0.8 });
      b.line('M-14 -8 l-3 -3 M4 -11 l2 -4 M8 -6 l4 -1', '#9FB3BD', 0.9);
    });
  },
  live(b, t) {
    for (let i = 0; i < 5; i++) b.at(162, -33, () => b.shape('M0 0 C-5 -12 0 -27 12 -28 C22 -24 17 -8 0 0 Z', '#7F9AA8', { line: 1, dx: 1.600, light: 0.3 }), { turn: t * 3.2 + (i * 2 * Math.PI) / 5 });
    for (const r of [12, 22, 31]) b.line(el(162, -33, r), fade('#E4EDF0', 0.85), 1.200);
    for (let i = 0; i < 8; i++) b.at(162, -33, () => b.line('M0 6 V32', fade('#E4EDF0', 0.85), 1.200), { turn: (i * Math.PI) / 4 });
    b.shape(el(162, -33, 7), '#E5533D', { dx: 1.800 });
    [['#FF7A59', 140], ['#FFD54A', 162], ['#7FD8C4', 184]].forEach(([c, x], i) => {
      const wave = (k) => 3.500 * Math.sin(t * 9 + i * 1.7 + k);
      b.line(`M${x} -14 C${x + wave(0)} -6 ${x + wave(1)} 0 ${x + wave(2) * 1.4} ${8 + i % 2 * 4}`, c, 2.400);
    });
  },
  front() {},
  tape: [162, -71, 'Le ventilateur', -0.03],
  lights: [{ x: 160, y: 10, r: 150, colour: '#D9F1FA', s: 0.3 }],
  weather: { kind: 'wind', n: 22 },
};

const etagere = {
  dark: '#1F4C5F', cap: '#FBFEFF', slab: '#6FB3B0', accent: '#BDEBF5', floorTone: '#9CCBD7', neon: '#38B6E8', glass: true,
  floor(b, w, h) {
    b.fill(rr(0, 0, w, h), b.sweep(0, 0, w * 0.5, h, [[0, '#B9DEE6'], [0.5, '#93C6D3'], [1, '#6DAABD']]));
    // The shelf below, through the glass
    const under = (d, c, a) => b.fill(d, fade(c, a));
    under(el(92, 92, 58, 34), '#3F7F96', 0.3);
    under(el(92, 92, 40, 22), '#C9E9EF', 0.28);
    under(rr(300, 128, 104, 58, 12), '#3F7F96', 0.3);
    under(rr(312, 138, 80, 38, 8), '#D8A7B4', 0.3);
    under(el(330, 236, 46, 26), '#3F7F96', 0.28);
    under(el(330, 236, 30, 15), '#E8C98A', 0.32);
    under(rr(120, 206, 60, 44, 20), '#3F7F96', 0.26);
    under(el(24, 214, 40, 24), '#3F7F96', 0.24);
    // Reflections
    for (const [x, s, a] of [[40, 46, 0.24], [104, 14, 0.3], [250, 70, 0.17], [338, 18, 0.26], [400, 34, 0.14]]) b.fill(`M${x + 90} 0 H${x + 90 + s} L${x + s - 50} ${h} H${x - 50} Z`, fade('#ffffff', a));
    // Placemat: everyone starts here, and meets here
    b.at(220, 122, () => {
      b.fill(el(3, 5, 112, 70), fade('#1F4C5F', 0.28));
      const lace = new Path2D();
      const n = 30;
      for (let i = 0; i <= n; i++) {
        const [a, m] = [(i / n) * 2 * Math.PI, ((i - 0.5) / n) * 2 * Math.PI];
        if (i) lace.quadraticCurveTo(121 * Math.cos(m), 77 * Math.sin(m), 110 * Math.cos(a), 69 * Math.sin(a));
        else lace.moveTo(110, 0);
      }
      b.shape(lace, '#FBF4E4', { dx: 0, dy: 2, shade: 0.14, line: 1 });
      for (let i = 0; i < n; i++) {
        const a = ((i + 0.5) / n) * 2 * Math.PI;
        b.fill(el(105 * Math.cos(a), 65.500 * Math.sin(a), 2, 1.600), '#A9CBD3');
      }
      b.line(el(0, 0, 97, 59.500), '#D8503D', 2.200);
      b.line(el(0, 0, 91, 55), fade('#D8503D', 0.5), 1, { dash: [4, 3.500] });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * 2 * Math.PI;
        b.at(70 * Math.cos(a), 42 * Math.sin(a), () => b.shape('M0 -7 C5 -4 5 3 0 7 C-5 3 -5 -4 0 -7 Z', i % 2 ? '#8CC3CF' : '#E98A78', { line: 0, dx: 0, dy: 0, light: 0 }), { turn: a, sy: 0.9, sx: 0.9 });
      }
      b.line(el(0, 0, 44, 26), fade('#D8503D', 0.55), 1.200);
      b.at(0, 0, () => {
        for (let i = 0; i < 6; i++) b.line('M0 0 V-17 M0 -11 l-4 -4 M0 -11 l4 -4', fade('#8CC3CF', 0.95), 1.800), b.ctx.rotate(Math.PI / 3);
      }, { sy: 0.62 });
    });
    b.line(el(388, 214, 15, 9.500), fade('#ffffff', 0.6), 2);
    b.line(el(52, 40, 13, 8), fade('#ffffff', 0.5), 1.600);
    const d = dice(21);
    for (let i = 0; i < 26; i++) {
      const [x, y] = [d.in(10, w - 10), d.in(24, h - 14)];
      if (Math.hypot((x - 220) / 120, (y - 122) / 78) < 1) continue;
      const r = d.in(1.200, 3.200);
      b.fill(el(x, y, r, r * 0.75), fade('#ffffff', 0.42));
      b.fill(el(x + r * 0.2, y + r * 0.25, r * 0.7, r * 0.45), fade('#4F93A8', 0.4));
    }
    for (const [x, y] of [[300, 40], [307, 44], [296, 47], [314, 39], [120, 40], [127, 36]]) b.shape(el(x, y, 2, 1.500), '#E8B863', { line: 0.6, dx: 0.5 });
  },
  wall(b, w) {
    b.fill(rr(0, TOP, w, 44), b.sweep(0, TOP, 0, 4, [[0, '#F7FCFD'], [0.6, '#D5E7EC'], [1, '#9FC2CD']]));
    for (let x = 11; x < w; x += 22) {
      b.line(`M${x} ${TOP + 3} V-2`, fade('#6F9DAC', 0.34), 2.400);
      b.line(`M${x + 1.800} ${TOP + 3} V-2`, fade('#ffffff', 0.7), 1.100);
    }
    const d = dice(9);
    for (let i = 0; i < 30; i++) {
      const [x, y, r] = [d.in(6, w - 6), d.in(-36, -4), d.in(0.9, 1.900)];
      b.fill(el(x, y, r, r * 1.300), fade('#7FB4C6', 0.6));
      b.fill(el(x - 0.3, y - 0.4, r * 0.4), '#ffffff');
      if (i % 4 === 0) b.line(`M${x} ${y} v${d.in(5, 12)}`, fade('#7FB4C6', 0.35), 1);
    }
  },
  hang(b) {
    // Cold air vents
    b.shape(rr(136, -34, 46, 22, 4), '#C6DAE1', { dx: 2 });
    for (let y = -29; y < -14; y += 5) b.line(`M142 ${y} H176`, '#5B8595', 2.400);
    // Tear-off calendar, above the expired food
    b.at(376, -18, () => {
      b.shape(rr(-14, -18, 28, 32, 1.500), '#FFFDF6', { dx: 2 });
      b.fill(rr(-13.500, -17.500, 27, 9), '#D8452F');
      b.text('DÉC', 0, -12.600, 6.600, '#ffffff');
      b.text('25', 0, 2.600, 15, '#22333D');
    }, { turn: 0.04 });
  },
  props(b) {
    b.at(30, BASE, () => carton(b, { w: 38, h: 84, colour: '#F08A2C', words: 'ORANGE', sub: 'PUR JUS', fruit: () => {
      b.shape(el(0, -8.500, 7), '#FFC24A', { line: 0.8, dx: 1.500 });
    } }));
    // Butter dish
    b.at(82, BASE, () => {
      b.shadow(3, 0, 32, 6);
      b.shape(rr(-19, -16, 34, 14, 2), '#FFE083', { dx: 5 });
      b.shape('M-22 -4 V-16 Q-22 -26 -12 -26 H12 Q22 -26 22 -16 V-4 Z', fade('#D9F0F6', 0.55), { dx: 4, line: 1.100, ink: '#3F7F96' });
      b.shape(el(0, -28, 3.500), '#BFE3EC', { dx: 1.200, ink: '#3F7F96' });
      b.line('M-16 -20 Q-14 -23 -8 -23', '#ffffff', 2);
      b.shape(rr(-27, -4, 54, 5, 2.500), '#F2F7F8', { dx: 3 });
    });
    // Cheese wheel
    b.at(136, BASE, () => {
      b.shadow(3, 0, 36, 7);
      b.shape('M-28 -16 V-5 C-28 3 28 3 28 -5 V-16 Z', '#C9402F', { dx: 6 });
      b.shape(el(0, -17, 28, 8), '#E15A45', { dx: 0, dy: 1 });
      b.shape('M0 -17 L25 -20.500 C31 -16 24 -11 14 -9.800 Z', '#FFD966', { dx: 0, line: 0.9 });
      b.shape('M0 -17 L14 -9.800 V1 L0 -6 Z', '#F2BC45', { dx: 0, line: 0.9 });
      b.fill(el(8, -7, 2, 2.600), '#D8962A');
      b.fill(el(4, -11, 1.200, 1.600), '#D8962A');
    });
    b.at(268, BASE, () => jar(b, { w: 30, h: 42, inside: '#8E2246', lid: '#E8EDEF', label: '#FFF4DC', words: 'MÛRES', ink: '#6B1735' }));
    // Pile of yoghurts
    b.at(306, BASE, () => {
      b.shadow(2, 0, 28, 6);
      const pot = (x, y, c) => b.at(x, y, () => {
        b.shape('M-9.500 -17 H9.500 L7 0 H-7 Z', '#FBFDFD', { dx: 3 });
        b.shape('M-8.800 -12 H8.800 L7.800 -5 H-7.800 Z', c, { dx: 3, line: 0.7 });
        b.shape(rr(-10.500, -19, 21, 3.600, 1.200), mix(c, '#ffffff', 0.55), { line: 0.9 });
      });
      pot(-10.500, 0, '#E86B8F');
      pot(10.500, 0, '#5FA8D8');
      pot(0, -19, '#8CC65A');
    });
  },
  live(b, t, { temperature }) {
    // Thermometer on the wall: the last reading, as in the panel
    b.at(416, -20, () => {
      b.shape(rr(-19, -11, 38, 21, 4), '#22333D', { dx: 3, light: 0.25 });
      b.text(temperature, 0, 0.4, 11, '#8CF0C4', { raw: true, max: 32 });
    });
  },
  front(b, w, h) {
    b.fill(rr(0, h - 6, w, 3), fade('#E8FFFB', 0.8));
  },
  tape: [106, -41, 'L’étagère centrale', -0.03],
  lights: [{ x: 220, y: 0, r: 260, colour: '#E9FBFF', s: 0.3 }],
  weather: { kind: 'dust', n: 16, colour: '#ffffff' },
};

const oeufs = {
  dark: '#5E4325', cap: '#E9D3A9', slab: '#8C6B41', accent: '#FFE2A8', floorTone: '#D2B384', neon: '#FFA030',
  floor(b, w, h) {
    b.fill(rr(0, 0, w, h), b.sweep(0, 0, w * 0.6, h, [[0, '#E3CB9F'], [0.5, '#D2B384'], [1, '#B8966A']]));
    for (let y = 40, row = 0; y < h + 10; y += 34, row++) for (let x = row % 2 ? 44 : 20; x < w + 10; x += 48) {
      b.fill(el(x, y, 17, 11.500), fade('#7A5A33', 0.26));
      b.fill(el(x + 1.500, y + 2.200, 14.500, 9), fade('#EBD6AE', 0.8));
      b.fill(el(x + 0.5, y + 0.6, 10, 5.800), fade('#8C6B41', 0.2));
    }
    const d = dice(7);
    for (let i = 0; i < 130; i++) b.fill(el(d.in(4, w - 4), d.in(8, h - 4), d.in(0.4, 1.300), 0.5, d.in(0, 3)), fade(d.pick(['#7A5A33', '#F6E6C6']), 0.5));
    for (let i = 0; i < 46; i++) {
      const [x, y, a] = [d.pick([d.in(8, 74), d.in(160, 232), d.in(8, 232)]), d.pick([d.in(16, 40), d.in(190, 230)]), d.in(-0.7, 0.7)];
      b.line(`M${x} ${y} q${8 * Math.cos(a)} ${8 * Math.sin(a) - 4} ${17 * Math.cos(a)} ${12 * Math.sin(a)}`, d.pick(['#E4B94F', '#C9963A', '#F3D27C']), 1.200);
    }
    // Feather and broken shell
    b.at(72, 178, () => {
      b.fill('M2 2 C10 -10 30 -16 42 -10 C34 2 18 8 2 4 Z', fade('#5E4325', 0.25));
      b.shape('M0 0 C8 -12 28 -18 40 -12 C32 0 16 6 0 2 Z', '#FFFDF6', { line: 0.9 });
      b.line('M-5 4 C8 -2 24 -8 38 -12 M12 -3 l-2 -6 M20 -6 l-2 -6 M26 -8 l4 6', '#B9A27C', 0.8);
    });
    b.at(60, 78, () => {
      b.shadow(1, 1, 14, 5);
      b.shape('M-11 -6 L-7 -10 L-3 -6 L1 -11 L5 -6 L9 -10 L12 -5 C12 3 5 6 0 6 C-6 6 -11 2 -11 -6 Z', '#FFF6E6', { dx: 3 });
    });
  },
  wall(b, w) {
    b.fill(rr(0, TOP, w, 44), b.sweep(0, TOP, 0, 4, [[0, '#DCC190'], [1, '#A98757']]));
    for (let x = 0; x < w; x += 30) {
      b.fill(`M${x + 2} 4 L${x + 8} -30 Q${x + 15} -40 ${x + 22} -30 L${x + 28} 4 Z`, fade('#F1DDB4', 0.55));
      b.fill(`M${x + 19} 4 L${x + 17} -34 Q${x + 21} -34 ${x + 22} -30 L${x + 28} 4 Z`, fade('#7A5A33', 0.3));
    }
  },
  hang(b, w) {
    // Scalloped edge of the box
    let line = `M0 ${TOP + 3}`;
    for (let x = 0; x < w; x += 30) line += ` Q${x + 15} ${TOP - 20} ${x + 30} ${TOP + 3}`;
    b.within(rr(-2, TOP - 20, w + 4, 30), () => b.shape(`${line} V${TOP + 6} H0 Z`, '#E9D3A9', { dy: 2, dx: 0 }));
    b.at(44, -22, () => {
      b.line(rr(-27, -9, 54, 18, 3), fade('#A83A26', 0.75), 1.500);
      b.text('6 ŒUFS FRAIS', 0, 0.8, 8.400, fade('#A83A26', 0.85), { font: 'Alfa Slab One', weight: 400, max: 47 });
    }, { turn: -0.07 });
  },
  props(b) {
    const tray = (x, w, eggs) => b.at(x, BASE, () => {
      b.shadow(3, 0, w * 0.62, 7);
      eggs.forEach(([colour, h, turn], i) => egg(b, -w / 2 + 13 + i * 24, -7, h, colour, turn));
      let top = `M${-w / 2} -14`;
      eggs.forEach((_, i) => (top += ` q12 11 ${w / eggs.length} 0`));
      b.shape(`${top} L${w / 2 - 3} -2 Q${w / 2 - 4} 1 ${w / 2 - 7} 1 H${-w / 2 + 7} Q${-w / 2 + 4} 1 ${-w / 2 + 3} -2 Z`, '#8FA79B', { dx: 4 });
      eggs.forEach((_, i) => i && b.line(`M${-w / 2 + (i * w) / eggs.length} -13 V-1`, '#647C70', 1.300));
    });
    tray(43, 76, [['#FFF6E6', 45, -0.02], ['#E2AE7F', 55, 0.03], ['#F7DDBE', 49, 0]]);
    tray(196, 76, [['#D99A68', 48, 0.02], ['#FFF6E6', 56, 0], ['#F2CFA6', 45, 0.02]]);
  },
  front(b, w, h) {
    for (const [x, c] of [[24, '#E4B94F'], [40, '#C9963A'], [66, '#F3D27C'], [184, '#E4B94F'], [212, '#C9963A']]) b.line(`M${x - 12} ${h - 4} q10 -9 24 -3 M${x - 4} ${h - 3} q8 -10 14 -6`, c, 1.400);
  },
  tape: [196, -55, 'Les œufs', 0.03],
  lights: [{ x: 120, y: 60, r: 180, colour: '#FFE2A8', s: 0.34 }],
  weather: { kind: 'dust', n: 14, colour: '#FFF1CC' },
};

const moteur = {
  dark: '#0D1C25', cap: '#5C727E', slab: '#1D2E38', accent: '#FF7A3C', floorTone: '#4E626E', neon: '#FF4A12',
  floor(b, w, h) {
    b.fill(rr(0, 0, w, h), b.sweep(0, 0, w, h, [[0, '#5F7480'], [0.5, '#4E626E'], [1, '#3A4D58']]));
    for (let y = 14; y < h; y += 14) for (let x = (y / 14) % 2 ? 6 : 15; x < w; x += 18) {
      b.at(x, y, () => b.line('M-2.600 0 H2.600', fade('#90A6B1', 0.6), 1.700), { turn: (y / 14) % 2 ? 0.7 : -0.7 });
    }
    for (const x of [94, 188]) b.line(`M${x} 6 V${h}`, '#2B3C46', 1.800);
    b.line(`M0 112 H${w}`, '#2B3C46', 1.800);
    for (const x of [8, 86, 102, 180, 196, 272]) for (const y of [104, 120]) b.shape(el(x, y, 2.300), '#8DA2AD', { line: 0.7, dx: 0.7 });
    // Hot pipes under the grates
    for (const [x, y, gw, gh] of [[24, 134, 56, 50], [112, 34, 60, 48]]) {
      b.shape(rr(x - 4, y - 4, gw + 8, gh + 8, 4), '#7F939E', { dx: 2 });
      b.fill(rr(x, y, gw, gh, 2), '#2A1210');
      b.glow(x + gw / 2, y + gh / 2, gw * 0.62, '#FF8A3C', 0.95, { mode: 'source-over', squash: 0.75 });
      b.line(`M${x + 4} ${y + gh * 0.36} H${x + gw - 4} M${x + 4} ${y + gh * 0.72} H${x + gw - 4}`, '#FFD08A', 4);
      for (let i = 5; i < gw; i += 8) b.shape(rr(x + i - 1.700, y - 1, 3.400, gh + 2, 1), '#5C717D', { line: 0.7, dx: 1 });
    }
    b.at(-34, 26, () => {
      b.fill('M150 158 C140 148 158 140 170 144 C186 138 200 150 190 160 C196 172 170 176 162 170 C152 176 142 168 150 158 Z', '#17252E');
      b.line('M156 152 C164 146 176 147 182 151', fade('#8FB4D8', 0.7), 1.800);
      b.line('M160 164 C168 168 178 167 184 163', fade('#D88CC0', 0.45), 1.200);
    });
    b.line('M92 8 C104 30 88 60 98 84 C108 108 90 140 104 200', '#0E1A21', 3.600);
    b.line('M92 8 C104 30 88 60 98 84 C108 108 90 140 104 200', '#D8503D', 2);
  },
  wall(b, w) {
    b.fill(rr(0, TOP, w, 44), b.sweep(0, TOP, 0, 4, [[0, '#3B505C'], [1, '#1F303A']]));
    for (let x = 6; x < w; x += 7) b.line(`M${x} ${TOP + 2} V2`, fade('#0D1C25', 0.7), 1.800);
  },
  hang(b) {
    // Condenser: one copper pipe, back and forth
    const pipe = 'M84 -66 V-34 H172 Q178 -34 178 -28.500 Q178 -23 172 -23 H104 Q98 -23 98 -17.500 Q98 -12 104 -12 H184 V2';
    b.line(pipe, INK, 7.200);
    b.line(pipe, '#D07A3E', 4.900);
    b.at(-0.8, -1, () => b.line(pipe, '#F6B98A', 1.300));
    for (const [x, y, v] of [[212, -26, 0.8], [240, -26, -0.6]]) {
      b.shape(el(x, y, 11.500), '#E9EEF0', { dx: 2.600 });
      b.line(`M${x - 7} ${y + 3} A7.500 7.500 0 1 1 ${x + 7} ${y + 3}`, '#5FA844', 2);
      b.line(`M${x + 2.500} ${y - 7} A7.500 7.500 0 0 1 ${x + 7} ${y + 3}`, '#E5533D', 2);
      b.at(x, y, () => b.line('M0 1 V-7', INK, 1.500), { turn: v });
      b.line(`M${x} ${y + 12} V4`, '#B8652F', 3.200);
    }
  },
  props(b) {
    // Electric box
    b.at(262, BASE, () => {
      b.shadow(0, 0, 16, 5);
      b.shape(rr(-11, -52, 22, 48, 2.500), '#F2B92B', { dx: 4 });
      b.shape('M2 -42 L-6 -28 H-1 L-3 -17 L6 -32 H1 Z', '#22333D', { line: 0, dx: 0, light: 0 });
    });
    // Tank
    b.at(124, BASE, () => {
      b.shadow(3, 0, 30, 6);
      b.shape(rr(-20, -30, 40, 30, 11), '#7A8F9B', { dx: 7, dy: 4 });
      b.line('M-12 -30 V0 M12 -30 V0', '#4C616D', 1.500);
      b.shape(rr(-6, -21, 12, 9, 1.500), '#FFF4DC', { line: 0.8, dx: 0 });
      b.text('R600', 0, -16, 5, '#22333D');
      b.shape(el(0, -34, 6, 3), '#E5533D', { dx: 1.500 });
    });
    b.at(212, BASE, () => {
      b.shape(el(-8, -4, 7, 5), '#7D8D95', { line: 0.8 });
      b.shape(el(4, -6, 10, 7.500), '#98A8AF', { line: 0.8 });
      b.shape(el(16, -3.500, 6, 4.500), '#86969D', { line: 0.8 });
      b.line('M-2 -13 l-3 -4 M8 -13 l2 -5 M20 -7 l4 -3 M-14 -6 l-4 -2', '#98A8AF', 1);
    });
  },
  live(b, t) {
    const beat = 0.5 + 0.5 * Math.sin(t * 2.600);
    b.shape(el(262, -50, 4), beat > 0.5 ? '#FF5A3C' : '#7A2A20', { line: 1 });
  },
  front() {},
  tape: [146, -46, 'Le moteur', -0.03],
  lights: [{ x: 52, y: 158, r: 110, colour: '#FF7A3C', s: 0.5 }, { x: 142, y: 58, r: 110, colour: '#FF7A3C', s: 0.5 }, { x: 262, y: -44, r: 60, colour: '#FF3C2A', s: 0.6, beat: true }],
  weather: { kind: 'steam', n: 9 },
};

const restes = {
  dark: '#7A2F4C', cap: '#FFE3EB', slab: '#B0627C', accent: '#FFB3C7', floorTone: '#EFABBE', neon: '#FF4A94',
  floor(b, w, h) {
    b.fill(rr(0, 0, w, h), b.sweep(0, 0, w * 0.5, h, [[0, '#F9CBD7'], [0.5, '#EFABBE'], [1, '#D98AA3']]));
    // Moulded bottom of the box
    for (const [inset, r] of [[13, 16], [24, 11]]) {
      b.line(rr(inset, inset + 6, w - 2 * inset, h - 2 * inset - 4, r), fade('#A84C6C', 0.4), 2.400);
      b.line(rr(inset + 1.600, inset + 7.600, w - 2 * inset, h - 2 * inset - 4, r), fade('#ffffff', 0.55), 1.300);
    }
    b.at(170, 92, () => {
      b.line('M-12 11 L0 -11 L12 11 Z', fade('#A84C6C', 0.42), 3);
      b.text('5', 0, 5.500, 11, fade('#A84C6C', 0.55));
      b.text('PP', 0, 20, 8, fade('#A84C6C', 0.55));
    });
    // Tin foil
    const d = dice(14);
    const foil = 'M26 118 L44 110 L62 116 L84 108 L104 114 L112 128 L106 146 L114 160 L92 166 L70 160 L48 168 L30 160 L34 142 L22 132 Z';
    b.at(2, 3, () => b.fill(foil, fade('#7A2F4C', 0.3)));
    b.shape(foil, '#C9D3D8', { dx: 3, line: 1 });
    b.within(foil, () => {
      for (let i = 0; i < 34; i++) {
        const [x, y] = [d.in(22, 112), d.in(106, 166)];
        b.fill(`M${x} ${y} l${d.in(4, 16)} ${d.in(-9, 9)} l${d.in(-12, 6)} ${d.in(3, 12)} Z`, d.pick([fade('#ffffff', 0.6), fade('#8FA3AD', 0.55), fade('#EEF3F5', 0.7)]));
      }
    });
    b.shape('M54 136 C50 126 66 122 76 126 C90 122 98 134 90 142 C82 150 58 148 54 136 Z', '#C9402F', { line: 0.8, dx: 0, dy: 1.600 });
    // Spaghetti getaway
    b.line('M210 62 C226 50 240 74 256 60 C268 50 280 66 292 58 M214 70 C232 62 236 82 254 74', '#B57A1E', 4.200);
    b.line('M210 62 C226 50 240 74 256 60 C268 50 280 66 292 58 M214 70 C232 62 236 82 254 74', '#F7D37C', 2.600);
    for (let i = 0; i < 22; i++) b.fill(el(d.in(10, w - 10), d.in(24, h - 10), d.in(0.8, 2), 1), d.pick(['#B5763A', '#8C4A22', '#F6E6C6']));
  },
  wall(b, w) {
    b.fill(rr(0, TOP, w, 44), b.sweep(0, TOP, 0, 4, [[0, '#FFE6ED'], [0.6, '#F6BFCE'], [1, '#D88BA4']]));
    // Cling film
    for (let x = -20; x < w; x += 46) b.fill(`M${x + 26} ${TOP} h10 L${x + 12} 4 h-10 Z M${x + 42} ${TOP} h3 L${x + 21} 4 h-3 Z`, fade('#ffffff', 0.42));
    b.line(`M0 -4 H${w}`, fade('#A84C6C', 0.35), 2);
  },
  hang(b, w) {
    for (const x of [20, 104, 226, 312]) {
      b.shape(rr(x - 15, TOP - 12, 30, 21, 5), '#4FA3C7', { dx: 4, dy: 3 });
      b.line(`M${x - 8} ${TOP - 2} H${x + 8}`, '#2F7899', 2.200);
    }
    postit(b, 64, -22, 'Pas|touche !', '#FFE27A', -0.08);
    postit(b, 268, -23, 'À finir|jeudi', '#BDE7A8', 0.07);
  },
  props(b) {
    // Take-away noodles
    b.at(28, BASE, () => {
      b.shadow(3, 0, 28, 6);
      b.line('M8 -44 L22 -76 M4 -44 L13 -78', '#8C3B22', 2.400);
      b.fill('M-16 -40 C-14 -52 -4 -46 0 -51 C6 -56 14 -46 17 -41 Z', '#F2C45A');
      b.line('M-13 -42 q4 -8 8 -1 M-3 -44 q4 -9 8 -1 M6 -42 q4 -7 8 0', '#C98F2A', 1.200);
      b.shape('M-19 -40 H19 L14 0 H-14 Z', '#FFFDF6', { dx: 5 });
      b.shape('M-19 -40 L-9 -32 H9 L19 -40 Z', '#F1E6DA', { dx: 0, light: 0 });
      b.line(el(0, -16, 8.500), '#D8452F', 1.800);
      b.line('M-4 -16 H4 M0 -20 V-12 M-3 -20 L3 -12', '#D8452F', 1.400);
    });
    // Slice of pizza
    b.at(98, BASE, () => {
      b.shadow(4, 0, 30, 6);
      b.shape('M-24 -2 L8 -54 Q22 -48 32 -36 Z', '#FFD15C', { dx: 3 });
      b.shape('M6 -57 Q24 -52 36 -37 Q38 -31 32 -33 Q22 -45 7 -50 Q2 -54 6 -57 Z', '#C98343', { dx: 2 });
      for (const [x, y, r] of [[8, -36, 6], [19, -30, 4.600], [-3, -17, 5]]) b.shape(el(x, y, r, r * 0.9), '#C9402F', { line: 0.9, dx: 1.400 });
      leaf(b, 2, -24, 9, 1, '#5FA844');
      b.shape('M-20 -4 q2 8 5 1 q2 11 5 -2 Z', '#FFD15C', { line: 0.8, dx: 0 });
    });
    // Yule log
    b.at(238, BASE, () => {
      b.shadow(3, 0, 34, 7);
      b.shape(el(0, -1.500, 31, 4.500), '#F2F7F8', { dx: 0, dy: 1 });
      b.shape('M-22 -22 H16 C28 -22 28 -2 16 -2 H-22 Z', '#6B3E22', { dx: 0, dy: 4 });
      b.line('M-12 -18 H12 M-14 -13 H16 M-12 -7.500 H14', '#8F5A36', 1.500);
      b.shape(el(-21, -12, 7, 10), '#F6DDB0', { dx: 1.600 });
      b.line('M-21 -12 c3 0 3 -5 0 -5 c-5 0 -6 10 0 10', '#6B3E22', 1.800);
      b.shape(el(2, -25, 4, 3.200), '#D8452F', { line: 0.8, dx: 1 });
      leaf(b, 4, -23, 10, 1.100, '#3F8F4C');
      leaf(b, 0, -23, 10, -1.100, '#3F8F4C');
      b.fill('M8 -22 q3 -3 6 0 q4 -2 6 2 q-6 4 -12 -2 Z', '#ffffff');
    });
    // Sandwich
    b.at(298, BASE, () => {
      b.shadow(3, 0, 30, 6);
      b.shape('M-24 0 L20 -38 V0 Z', '#F3D9A4', { dx: 3 });
      b.shape('M-14 0 L12 -23 V0 Z', '#FFF1D0', { dx: 0, line: 0.7 });
      b.line('M-19 -2 L16 -32', '#6FB24A', 3.200);
      b.line('M-15 -1.500 L16 -28', '#D8452F', 2.400);
      b.fill('M-24 0 L20 -38 L25 -40 L24 2 Z', fade('#ffffff', 0.24));
      b.line('M-2 -8 L8 -26 M4 -4 L15 -22', fade('#ffffff', 0.8), 1.500);
    });
  },
  front() {},
  tape: [269, -47, 'Les restes', 0.02],
  lights: [{ x: 170, y: 50, r: 190, colour: '#FFD3DE', s: 0.3 }],
  weather: { kind: 'dust', n: 8, colour: '#ffffff' },
};

const bouteilles = {
  dark: '#123C35', cap: '#E6F3EC', slab: '#3C6E5C', accent: '#8CF0BE', floorTone: '#8CBDA3', neon: '#16D67E',
  floor(b, w, h) {
    b.fill(rr(0, 0, w, h), b.sweep(0, 0, w * 0.4, h, [[0, '#B4D9C2'], [0.4, '#86B99E'], [1, '#5E957F']]));
    for (let y = 26; y < h; y += 20) {
      b.fill(rr(0, y, w, 8), fade('#2F6A55', 0.16));
      b.line(`M0 ${y} H${w}`, fade('#ffffff', 0.4), 1.200);
    }
    // Light through the glass, stretched on the floor
    const ray = (x, reach, spread, c) => {
      b.fill(`M${x - 11} 8 H${x + 11} L${x + 11 + spread} ${reach} Q${x + spread} ${reach + 16} ${x - 11 + spread} ${reach} Z`, b.sweep(0, 8, 0, reach, [[0, fade(c, 0.62)], [0.6, fade(c, 0.3)], [1, fade(c, 0)]]));
      b.line(`M${x - 4} 14 L${x - 4 + spread * 0.8} ${reach * 0.82}`, fade('#ffffff', 0.4), 2.600);
      b.fill(el(x + spread * 0.45, reach * 0.5, 7, 20, -0.12), fade('#ffffff', 0.18));
    };
    ray(24, 190, 14, '#C2284E');
    ray(62, 220, 20, '#2FA868');
    ray(170, 180, -22, '#F0A02C');
    ray(204, 210, -14, '#2FA868');
    b.fill('M34 176 C24 166 44 156 58 160 C78 154 92 168 82 176 C88 188 60 194 50 188 C36 194 26 186 34 176 Z', fade('#D9F4FB', 0.75));
    b.line('M42 170 C50 164 62 164 70 168', '#ffffff', 2);
    const cap = (x, y, c, t) => b.at(x, y, () => {
      b.shadow(1, 2, 10, 4);
      const crown = new Path2D();
      for (let i = 0; i <= 36; i++) {
        const r = i % 2 ? 8.500 : 7.200;
        crown.lineTo(r * Math.cos((i * Math.PI) / 18), r * 0.72 * Math.sin((i * Math.PI) / 18));
      }
      b.shape(crown, c, { dx: 1.500 });
      b.line(el(0, 0, 4.500, 3), fade('#ffffff', 0.7), 1.100);
    }, { turn: t });
    cap(56, 268, '#D8452F', 0);
    cap(76, 280, '#F2B92B', 0.4);
    cap(24, 322, '#4FA3C7', 0.2);
    cap(196, 140, '#D8452F', 0);
    b.at(86, 116, () => {
      b.shadow(1, 4, 13, 4);
      b.shape(rr(-11, -5, 22, 10, 3), '#D2A26C', { dx: 0, dy: 3 });
      b.fill(el(-4, -1, 1), '#8C6134');
      b.fill(el(3, 1, 1.200), '#8C6134');
      b.shape(el(11, 0, 2.600, 5), '#B9437A', { line: 0.9, dx: 0 });
    }, { turn: 0.35 });
  },
  wall(b, w) {
    b.fill(rr(0, TOP, w, 44), b.sweep(0, TOP, 0, 4, [[0, '#DDEFE5'], [1, '#86B39E']]));
    for (let x = 0; x < w; x += 40) b.line(`M${x} ${TOP + 2} V2`, fade('#3C6E5C', 0.35), 1.500);
  },
  hang() {},
  props(b) {
    b.at(24, BASE, () => bottle(b, { w: 36, h: 132, glass: '#A3264A', cap: '#5A1730', label: '#FFF4DC', words: 'Cassis', ink: '#7A1735', level: 0.42 }));
    b.at(66, BASE, () => bottle(b, { w: 34, h: 114, glass: '#3F9A66', cap: '#D9A441', label: '#FFE27A', words: 'Limonade', ink: '#1F5C3A', level: 0.4 }));
    b.at(172, BASE, () => bottle(b, { w: 34, h: 122, glass: '#E39A33', cap: '#D8452F', label: '#FFF4DC', words: 'Pomme', ink: '#8A4A16', level: 0.44 }));
    b.at(212, BASE, () => bottle(b, { w: 38, h: 140, glass: '#2F8A6A', cap: '#E8EDEF', label: '#D9F4FB', words: 'Bulles', ink: '#1F5C6A', level: 0.42 }));
    // Rail of the door
    for (const [from, to] of [[4, 88], [152, 236]]) {
      b.line(`M${from} 3 H${to}`, INK, 6);
      b.line(`M${from} 3 H${to}`, '#DCE6EA', 4);
      b.line(`M${from} 1.800 H${to}`, '#ffffff', 1.200);
    }
  },
  front() {},
  tape: [45, -47, 'Les bouteilles', -0.03],
  lights: [{ x: 60, y: 60, r: 170, colour: '#A8F5CC', s: 0.26 }, { x: 180, y: 260, r: 170, colour: '#8CEBC4', s: 0.24 }],
  weather: { kind: 'bubbles', n: 14 },
};

const bac = {
  dark: '#1F3D22', cap: '#E9F6DA', slab: '#4C7340', accent: '#C8F08A', floorTone: '#93BC69', neon: '#8CD62A',
  floor(b, w, h) {
    const d = dice(31);
    b.fill(rr(0, 0, w, h), b.sweep(0, 0, w * 0.5, h, [[0, '#B8D68C'], [0.5, '#93BC69'], [1, '#6F9C50']]));
    for (let x = 22; x < w; x += 44) {
      b.line(`M${x} 8 V${h}`, fade('#3F6B2E', 0.2), 5);
      b.line(`M${x + 3.500} 8 V${h}`, fade('#ffffff', 0.26), 1.400);
    }
    // Earth left by the vegetables
    const earth = (x, y, rx, ry) => {
      let line = '';
      for (let i = 0; i <= 14; i++) {
        const a = (i / 14) * 2 * Math.PI;
        const k = i === 14 ? 1 : d.in(0.82, 1.120);
        line += `${i ? 'L' : 'M'}${(x + rx * k * Math.cos(a)).toFixed(1)} ${(y + ry * k * Math.sin(a)).toFixed(1)} `;
      }
      b.shape(`${line}Z`, '#7B5A3A', { line: 0, dx: 0, dy: -2.500, shade: 0.2, light: 0 });
      for (let i = 0; i < rx * 0.7; i++) b.fill(el(x + d.in(-1.150, 1.150) * rx, y + d.in(-1.150, 1.150) * ry, d.in(0.7, 2.200), d.in(0.6, 1.500)), d.pick(['#5C4128', '#9A7650', '#6B4E30']));
    };
    earth(60, 22, 58, 13);
    earth(330, 20, 86, 12);
    earth(250, 138, 40, 15);
    earth(424, 160, 30, 16);
    earth(14, 158, 26, 20);
    for (const [x, y, s, t, c] of [[156, 52, 22, 1.200, '#5FA844'], [176, 62, 18, 2.300, '#8CC65A'], [292, 70, 24, -1, '#4C8F3E'], [310, 82, 16, 0.6, '#A8D66C'], [36, 76, 20, 2, '#8CC65A'], [214, 158, 20, -2, '#5FA844'], [150, 128, 17, 0.4, '#B8D84E'], [386, 48, 18, 1.700, '#8CC65A'], [30, 112, 14, -0.6, '#C98F2A']]) {
      b.at(1.500, 2.500, () => b.at(x, y, () => b.fill('M0 0 C-5 -4 -6 -13 0 -20 C6 -13 5 -4 0 0 Z', fade('#1F3D22', 0.25)), { scale: s / 20, turn: t }));
      leaf(b, x, y, s, t, c);
    }
    for (const [x, y] of [[262, 60], [271, 56], [268, 65], [184, 100], [318, 146]]) b.shape(el(x, y, 3.400), '#8ED069', { line: 0.8, dx: 1 });
    b.line('M196 34 c12 -6 18 8 30 2 c10 -4 14 6 22 2', '#B55A14', 5);
    b.line('M196 34 c12 -6 18 8 30 2 c10 -4 14 6 22 2', '#F28C28', 3.600);
    for (let i = 0; i < 40; i++) {
      const [x, y, r] = [d.in(8, w - 8), d.in(18, h - 8), d.in(1, 2.800)];
      b.fill(el(x, y, r, r * 0.75), fade('#EFFFE8', 0.55));
      b.fill(el(x + r * 0.25, y + r * 0.25, r * 0.6, r * 0.4), fade('#3F6B2E', 0.3));
    }
  },
  wall(b, w) {
    b.fill(rr(0, TOP, w, 44), b.sweep(0, TOP, 0, 4, [[0, '#E4F3D0'], [0.6, '#B9D99A'], [1, '#7FA860']]));
    for (let x = 14; x < w; x += 28) b.shape(rr(x, TOP + 9, 9, 26, 4.500), '#6F9C50', { line: 0.8, dx: 0, dy: -2, light: 0 });
  },
  hang() {},
  props(b) {
    const leek = (x, h, t) => b.at(x, BASE, () => {
      b.shape(`M-5 ${-h * 0.45} C-13 ${-h * 0.8} -14 ${-h * 0.9} -9 ${-h} C-6 ${-h * 0.82} -3 ${-h * 0.72} 0 ${-h * 0.62} C1 ${-h * 0.86} 4 ${-h * 0.98} 11 ${-h * 1.040} C12 ${-h * 0.84} 9 ${-h * 0.66} 5 ${-h * 0.45} Z`, '#3F8246', { dx: 3 });
      b.shape(`M-5 ${-h * 0.5} H5 L5.500 -4 Q5 0 0 0 Q-5 0 -5.500 -4 Z`, '#EAF3D2', { dx: 3 });
      b.line(`M-1 ${-h * 0.45} V-6`, '#B8D08C', 1);
      b.line('M-3 0 l-2 4 M0 0 v5 M3 0 l2 4', '#D8CBA0', 1);
    }, { turn: t });
    b.shadow(28, BASE, 32, 7);
    leek(14, 92, -0.05);
    leek(40, 86, 0.08);
    leek(27, 100, 0.01);
    // Lettuce
    b.at(86, BASE, () => {
      b.shadow(3, 0, 44, 8);
      const frill = (r, y, c, n) => {
        const p = new Path2D();
        for (let i = 0; i <= n; i++) {
          const a = Math.PI + (i / n) * Math.PI;
          const k = i % 2 ? 1.080 : 0.95;
          p.lineTo(r * k * Math.cos(a), y + r * 0.95 * k * Math.sin(a));
        }
        p.quadraticCurveTo(r * 0.8, 2, 0, 2);
        p.quadraticCurveTo(-r * 0.8, 2, -r, y);
        b.shape(p, c, { dx: 3 });
      };
      frill(34, -12, '#5FA844', 18);
      b.at(-9, 0, () => frill(24, -10, '#7CC65A', 14), { turn: -0.15 });
      b.at(11, 0, () => frill(23, -9, '#8CD066', 14), { turn: 0.18 });
      frill(17, -8, '#BCE68A', 12);
      b.line('M0 0 V-19 M0 -6 L-7 -14 M0 -6 L7 -14 M-20 -3 L-27 -22 M21 -3 L27 -20', '#EAF7CC', 1.300);
    });
    // Carrots
    b.at(148, BASE, () => {
      b.shadow(2, 0, 34, 7);
      for (const [x, t] of [[-10, -0.3], [2, 0.06], [12, 0.34]]) {
        b.at(x, 0, () => {
          b.line('M0 -38 C-6 -50 -12 -56 -13 -66 M0 -38 C0 -52 2 -60 1 -72 M0 -38 C6 -50 10 -54 14 -63 M-7 -52 l-6 -1 M1 -56 l6 -3 M8 -51 l6 1', '#4C8F3E', 2);
          b.shape('M-8 -36 Q0 -43 8 -36 C8 -20 4 -6 0 3 C-4 -6 -8 -20 -8 -36 Z', '#F28C28', { dx: 3.500 });
          b.line('M-5 -28 h5 M1 -20 h4 M-3 -13 h3', '#B55A14', 1);
        }, { turn: t, scale: 0.95 });
      }
      b.shape(rr(-13, -28, 27, 7, 3), '#4FA3C7', { dx: 3 });
    });
    // Mushrooms
    b.at(180, BASE + 1, () => {
      for (const [x, s] of [[-5, 1], [6, 0.72]]) b.at(x, 0, () => {
        b.shape('M-3.500 -9 H3.500 L4.500 0 H-4.500 Z', '#FFF6E6', { dx: 2 });
        b.shape('M-10 -8 C-10 -21 10 -21 10 -8 Q0 -5 -10 -8 Z', '#D8B48C', { dx: 3 });
      }, { scale: s });
    });
    // Broccoli, as tall as trees
    const tree = (x, s, t) => b.at(x, BASE, () => {
      b.shadow(3, 0, 24, 6);
      b.shape('M-7 0 C-6 -14 -8 -22 -16 -32 L-8 -36 L0 -28 L9 -37 L16 -31 C8 -22 6 -14 7 0 Z', '#A8CF7C', { dx: 4 });
      for (const [cx, cy, r] of [[-19, -38, 12], [18, -39, 12], [-9, -52, 13], [10, -53, 13], [0, -42, 14]]) b.shape(el(cx, cy, r, r * 0.92), '#3F8246', { dx: 3.500, dy: 3 });
      for (const [cx, cy] of [[-22, -43], [-12, -59], [7, -59], [15, -45], [-3, -48], [3, -40]]) b.fill(el(cx, cy, 2.600, 2), fade('#8CD066', 0.8));
    }, { scale: s, turn: t });
    tree(284, 1.080, -0.02);
    tree(326, 0.82, 0.04);
    // Beetroot, courgette, garlic
    b.at(358, BASE, () => {
      b.shadow(2, 0, 22, 6);
      b.line('M-3 -28 C-6 -40 -12 -46 -12 -56 M2 -28 C4 -42 10 -46 12 -54', '#A3264A', 2.600);
      leaf(b, -11, -46, 24, -0.25, '#4C8F3E', '#C2447A');
      leaf(b, 11, -44, 24, 0.3, '#5FA844', '#C2447A');
      b.shape('M0 -30 C20 -30 22 -8 6 -1 L0 5 L-6 -1 C-22 -8 -20 -30 0 -30 Z', '#8E2246', { dx: 5 });
    });
    b.at(397, BASE, () => {
      b.shadow(2, 0, 18, 5);
      b.shape('M-10 -62 C-10 -70 9 -70 10 -62 C13 -40 13 -16 10 -4 C7 2 -8 2 -10 -4 C-13 -20 -11 -44 -10 -62 Z', '#4C8F3E', { dx: 5 });
      b.line('M-4 -58 C-6 -40 -6 -20 -4 -6 M3 -60 C5 -40 5 -20 3 -5', '#8CC65A', 1.500);
      b.shape(rr(-5, -74, 10, 9, 2), '#B8CF8C', { dx: 2 });
    }, { turn: 0.05 });
    b.at(424, BASE + 1, () => {
      b.shape('M0 -30 C2 -22 11 -20 12 -10 C12 -1 6 0 0 0 C-6 0 -12 -1 -12 -10 C-11 -20 -2 -22 0 -30 Z', '#FBF4EC', { dx: 3.500 });
      b.line('M0 -22 C-4 -16 -5 -8 -4 -2 M0 -22 C4 -16 5 -8 4 -2', '#CDB4C4', 1);
    });
  },
  front(b, w, h) {
    for (const [x, t, c, s] of [[14, -0.9, '#5FA844', 17], [26, -0.3, '#8CC65A', 15], [38, 0.7, '#4C8F3E', 16], [150, -0.8, '#8CC65A', 14], [164, 0.6, '#5FA844', 16], [280, -0.7, '#4C8F3E', 16], [294, 0.3, '#A8D66C', 14], [308, 0.9, '#5FA844', 16]]) leaf(b, x, h - 2, s, t, c);
  },
  tape: [52, -20, 'Le bac à légumes', -0.05],
  lights: [{ x: 120, y: 30, r: 170, colour: '#E8FFB0', s: 0.32 }, { x: 330, y: 60, r: 170, colour: '#D8F79A', s: 0.28 }],
  weather: { kind: 'fireflies', n: 13 },
};

export const PIECES = { congelateur, plafonnier, condiments, ventilateur, etagere, oeufs, moteur, restes, bouteilles, bac };
