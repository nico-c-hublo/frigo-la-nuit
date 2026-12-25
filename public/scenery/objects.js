// The objects of shared/map.js, redrawn in the same boxes: nothing moves, nothing blocks differently.
import { INK, el, fade, rr } from './brush.js';

const L = 1.5; // between the outline of the characters and the old 4 units
const o = { line: L, ink: INK };

export function cube(b, x, y, s, turn = 0) {
  b.at(x, y, () => {
    b.shape(rr(-s / 2, -s, s, s, s * 0.14), '#8FD3EF', { ...o, dx: s * 0.16, dy: s * 0.12 });
    b.fill(`M${-s / 2 + 1.4} ${-s + s * 0.3} L${-s / 2 + 1.4} ${-s + 2.4} Q${-s / 2 + 1.4} ${-s + 1.2} ${-s / 2 + 3} ${-s + 1.2} H${s / 2 - 3} Q${s / 2 - 1.4} ${-s + 1.2} ${s / 2 - 1.4} ${-s + 2.4} V${-s + s * 0.3} Q0 ${-s + s * 0.42} ${-s / 2 + 1.4} ${-s + s * 0.3} Z`, '#DDF5FD');
    b.line(`M${-s * 0.28} ${-s * 0.52} v${s * 0.24}`, '#ffffff', s * 0.09);
    b.fill(el(s * 0.12, -s * 0.24, s * 0.07), fade('#ffffff', 0.75));
    b.fill(el(s * 0.24, -s * 0.38, s * 0.04), fade('#ffffff', 0.75));
  }, { turn });
}

export function egg(b, x, y, h, colour, turn = 0, extra = {}) {
  const w = h * 0.39;
  b.at(x, y, () => {
    b.shape(`M0 ${-h} C${w * 0.72} ${-h} ${w} ${-h * 0.56} ${w} ${-h * 0.38} C${w} ${-h * 0.14} ${w * 0.55} 0 0 0 C${-w * 0.55} 0 ${-w} ${-h * 0.14} ${-w} ${-h * 0.38} C${-w} ${-h * 0.56} ${-w * 0.72} ${-h} 0 ${-h} Z`, colour, { dx: h * 0.1, dy: h * 0.07, shade: 0.2, ...extra });
    b.fill(el(-w * 0.36, -h * 0.66, w * 0.17, h * 0.1, 0.35), fade('#ffffff', 0.8));
  }, { turn });
}

export const OBJECTS = {
  glacons(b) {
    b.shadow(38, 60, 40, 9);
    b.shape('M3 44 H69 L64 62 Q63.4 65 60 65 H12 Q8.600 65 8 62 Z', '#2F7FB8', { ...o, dx: 3 });
    b.line('M20 48 L22 61 M36 48 V61 M52 48 L50 61', '#1E5F90', 1.6);
    cube(b, 20, 47, 22, -0.08);
    cube(b, 52, 46, 21, 0.1);
    cube(b, 37, 30, 23, 0.04);
    b.shape(rr(1, 42, 70, 6, 3), '#5FAFDD', o);
  },
  grille(b) {
    b.shadow(44, 54, 46, 7);
    b.shape(rr(8, 46, 7, 11, 2), '#4C6270', o);
    b.shape(rr(73, 46, 7, 11, 2), '#4C6270', o);
    b.shape(rr(2, 3, 84, 48, 7), '#8DA5B1', { ...o, dx: 3 });
    b.fill(rr(8, 9, 72, 36, 4), '#1D3440');
    for (let x = 13; x < 80; x += 6.6) b.shape(rr(x, 8, 2.8, 38, 1.2), '#B9CCD5', { line: 0.7, dx: 0.8, dy: 0 });
    b.shape('M86 4 V37 C82 37 82 47 78 47 C75 47 76 41 72 41 C68 41 69 52 65 52 C61 52 62 43 57 44 C52 45 53 49 49 49 C44 49 46 40 39 41 C46 32 53 36 57 27 C61 18 68 22 71 13 C73 7 78 3 86 4 Z', '#EDF9FE', { ...o, dx: 2.4, dy: 2.2, shade: 0.2 });
    b.shape('M2 13 V4 Q2 2 5 2 H34 C32 9 26 6 22 11 C17 17 12 9 9 16 C7 20 3 18 2 13 Z', '#EDF9FE', { ...o, shade: 0.2 });
    b.line('M66 24 l5 5 M71 24 l-5 5 M65 26.500 h7', '#8CCBE6', 1.2);
  },
  thermostat(b) {
    b.shadow(30, 62, 32, 7);
    b.shape(rr(7, 57, 44, 8, 3), '#7E97A4', o);
    b.shape(rr(3, 3, 52, 57, 9), '#FBF7EC', { ...o, dx: 3 });
    b.fill(rr(8, 8, 42, 34, 6), '#D7E4E8');
    [['#3AA0DA', Math.PI, 1.25], ['#8CCB7E', 1.25, 1.5], ['#F6B93B', 1.5, 1.75], ['#E5533D', 1.75, 2]].forEach(([c, from, to], i) => {
      const p = new Path2D();
      p.arc(29, 33, 16, (i ? from : 1) * Math.PI, to * Math.PI);
      b.line(p, c, 5, { cap: 'butt' });
    });
    b.shape(el(29, 33, 10), '#8AA3B0', { ...o, dx: 2 });
    b.line('M29 33 L36.500 27', '#FFFFFF', 2.4);
    b.shape(rr(12, 46, 21, 10, 2.5), '#17303B', { line: 1, light: 0 });
    b.text('12°C', 22.5, 51.4, 7, '#8CF0C4');
    b.shape(el(43, 51, 3.4), '#E5533D', { line: 1 });
  },
  ampoule(b) {
    b.shadow(32, 76, 28, 7);
    b.shape(rr(14, 68, 36, 11, 4), '#7E97A4', { ...o, dx: 3 });
    b.shape('M21 52 H43 L42 71 H22 Z', '#C3CFD4', { ...o, dx: 3 });
    b.line('M21.500 57 L42.500 59 M21.800 62 L42.300 64 M22 67 L42 69', '#8296A0', 1.6);
    b.shape('M20 54 C20 44 5 40 5 24 A27 22 0 0 1 59 24 C59 40 44 44 44 54 Z', '#FFE07A', { ...o, dx: 4, dy: 3, shade: 0.12 });
    b.line('M27 53 L24 30 L29 35 L32 27 L35 35 L40 30 L37 53', '#F08A1C', 1.7);
    b.fill(el(16, 18, 4, 8, 0.6), fade('#ffffff', 0.85));
  },
  bocaux(b) {
    b.shadow(45, 66, 48, 8);
    b.shape(rr(4, 18, 38, 50, 8), '#B9DCC4', { ...o, dx: 3 });
    b.fill(rr(7, 27, 32, 38, 6), '#7FA94D');
    for (const [x, y, t] of [[14, 40, 0.1], [23, 37, -0.15], [32, 42, 0.12], [18, 56, -0.1], [28, 57, 0.18]]) b.shape(el(x, y, 4.2, 9.5, t), '#4F8231', { line: 0.8, dx: 1.4 });
    b.line('M9.500 26 V56', fade('#ffffff', 0.8), 2);
    b.shape(rr(6, 13, 34, 7, 2.5), '#DCEBE0', o);
    b.at(25, 9, () => b.shape(rr(-18, -4, 36, 8, 2.5), '#E4B33C', o), { turn: -0.2 });
    b.shape(rr(48, 27, 37, 41, 8), '#D8452F', { ...o, dx: 3 });
    b.shape(rr(51, 40, 31, 17, 2), '#FFF4DC', { line: 1, dx: 0 });
    b.text('TOMATE', 66.5, 48.8, 6.6, '#B0301F');
    b.line('M53 33 V37', fade('#ffffff', 0.8), 2);
    b.shape(rr(50, 21, 33, 7, 2.5), '#F1DCCB', o);
    b.fill('M57 27 q2 9 5 1 q3 13 6 0 Z', '#D8452F');
    b.at(79, 62, () => b.shape(el(0, 0, 11, 8), '#E9EEF0', { ...o, dx: 1.6 }), { turn: -0.35 });
  },
  ventilateur(b) {
    b.shadow(39, 74, 36, 8);
    b.shape('M20 76 Q22 66 32 65 H46 Q56 66 58 76 Z', '#5D7684', { ...o, dx: 3 });
    b.shape(el(39, 36, 35), '#E4EDF0', { ...o, dx: 4, dy: 3 });
    b.fill(el(39, 36, 29.5), '#1B323E');
    for (let i = 0; i < 5; i++) {
      b.at(39, 36, () => b.shape('M0 0 C-4 -12 0 -25 11 -25 C20 -23 16 -8 0 0 Z', '#8FA9B6', { line: 1, dx: 1.6 }), { turn: (i * 2 * Math.PI) / 5 + 0.3 });
    }
    for (const r of [11, 20, 29]) b.line(el(39, 36, r), fade('#F4F9FB', 0.75), 1.1);
    for (let i = 0; i < 6; i++) b.at(39, 36, () => b.line('M0 7 V30', fade('#F4F9FB', 0.75), 1.1), { turn: (i * Math.PI) / 3 });
    b.shape(el(39, 36, 6.5), '#E5533D', { ...o, dx: 1.6 });
  },
  minuteur(b) {
    // Drawn for a 70 x 78 box
    b.shadow(35, 73, 36, 9);
    b.shape(rr(10, 66, 50, 11, 5), '#9C5A17', { ...o, dx: 3 });
    b.shape('M35 3 C54 3 65 30 65 46 C65 65 52 73 35 73 C18 73 5 65 5 46 C5 30 16 3 35 3 Z', '#FFB92E', { ...o, dx: 6, dy: 3, shade: 0.24 });
    b.fill(el(22, 21, 4, 9, 0.5), fade('#ffffff', 0.85));
    b.shape('M5.500 40 Q35 49 64.500 40 L65 47.500 Q35 57 5 47.500 Z', '#F5F8F9', { ...o, dx: 3 });
    for (let i = -4; i <= 4; i++) b.line(`M${35 + i * 6.4} ${46.5 - i * i * 0.18} v${i % 2 ? 3 : 5}`, INK, i ? 1.1 : 2);
    b.shape('M31 37.500 L35 44 L39 37.500 Z', '#E5533D', { line: 1 });
    b.fill(el(26, 60, 2), INK);
    b.fill(el(44, 60, 2), INK);
    b.line('M31 64 q4 3.600 8 0', INK, 1.5);
  },
  perimes(b) {
    b.shadow(43, 68, 46, 8);
    b.shape(rr(4, 36, 42, 34, 5), '#7FBF9B', { ...o, dx: 3 });
    b.shape(rr(2, 31, 46, 8, 3), '#A9DCBE', o);
    b.fill('M10 39 h30 v12 q-6 7 -11 1 q-6 8 -10 0 q-6 5 -9 -2 Z', '#5F7F3E');
    for (const [x, y, r] of [[16, 45, 2.2], [24, 48, 1.6], [32, 44, 2.4]]) b.fill(el(x, y, r), '#C9E8B4');
    b.shape('M15 31 V17 Q15 9 23 9 H31 Q38 9 38 17 V31 Z', '#F2A93B', { ...o, dx: 3 });
    b.shape(rr(17, 5, 19, 6, 2), '#E7ECEE', o);
    b.shape(rr(44, 24, 38, 46, 5), '#FBF7EC', { ...o, dx: 3 });
    b.fill(rr(44.8, 29, 36.4, 8), '#D9DFE0');
    b.at(63, 49, () => {
      b.line(rr(-16, -7, 32, 14, 2), '#D93A2B', 1.6);
      b.text('PÉRIMÉ', 0, 0.6, 8, '#D93A2B', { max: 27 });
    }, { turn: -0.2 });
    b.line('M49 63 h18', '#A9B7BD', 1.6);
    b.line('M54 14 q3 -5 6 0 q3 5 7 -1', fade('#6F8F4A', 0.8), 1.4);
  },
  oeufs(b) {
    b.shadow(48, 66, 50, 8);
    egg(b, 23, 47, 41, '#FFF9EE', -0.05, o);
    egg(b, 73, 47, 41, '#E9B98C', 0.06, o);
    egg(b, 48, 49, 42, '#F6D9B8', 0, o);
    b.line('M39 30 l5 4 l3 -5 l4 6 l5 -4', '#8A5A33', 1.4);
    b.shape('M1 40 Q12 48 23 40 Q35 48 48 40 Q61 48 73 40 Q84 48 95 40 L91 63 Q90 69 84 69 H12 Q6 69 5 63 Z', '#9FB0A6', { ...o, dx: 4 });
    b.line('M23 45 V66 M48 45 V66 M73 45 V66', '#74877D', 1.5);
  },
  moteur(b) {
    b.shadow(44, 70, 48, 8);
    b.shape(rr(8, 62, 12, 11, 2), '#22333D', o);
    b.shape(rr(58, 62, 12, 11, 2), '#22333D', o);
    b.line('M62 24 C62 6 80 6 80 20 V52 Q80 58 72 58', INK, 6.4);
    b.line('M62 24 C62 6 80 6 80 20 V52 Q80 58 72 58', '#D88445', 4);
    b.shape('M4 40 C4 20 18 13 38 13 C58 13 72 20 72 40 V56 Q72 66 62 66 H14 Q4 66 4 56 Z', '#3F5460', { ...o, dx: 6, dy: 4 });
    b.line('M4.500 43 H71.500', '#22333D', 2.4);
    b.shape(rr(14, 47, 27, 14, 2.5), '#F4C542', { line: 1, dx: 0 });
    b.shape('M27.500 49 L33 58.500 H22 Z', '#22333D', { line: 0, dx: 0, light: 0 });
    b.shape(el(57, 53, 4.5), '#FF5A3C', { line: 1.2 });
    b.line('M15 26 Q22 19 34 18.500', fade('#ffffff', 0.55), 2.4);
  },
  restes(b) {
    b.shadow(48, 68, 50, 8);
    b.fill('M12 38 C10 16 30 12 40 20 C46 6 70 6 74 20 C88 18 88 34 84 39 Z', '#E9A93A');
    b.line('M16 34 C20 18 34 18 40 32 M26 36 C28 20 50 14 56 34 M44 34 C50 14 74 12 78 34 M60 34 C64 22 82 22 82 36 M20 24 C36 10 56 26 74 18', '#F7CE72', 2.6);
    b.shape(el(38, 22, 9, 8), '#8C3B22', { ...o });
    b.shape(el(60, 18, 9, 8), '#8C3B22', { ...o });
    b.fill('M26 30 q14 -12 40 0 q-8 9 -20 6 q-12 5 -20 -6 Z', '#D8452F');
    b.line('M84 2 L70 30', INK, 4.4);
    b.line('M84 2 L70 30', '#D5E0E5', 2.4);
    b.shape('M3 36 H93 L87 62 Q86 69 79 69 H17 Q10 69 9 62 Z', '#F6A7BD', { ...o, dx: 4 });
    b.fill('M10 46 H86 L83 60 H13 Z', fade('#ffffff', 0.35));
    b.shape(rr(1, 33, 94, 7, 3.5), '#FBD3DE', o);
  },
  bouteilles(b) {
    b.shadow(58, 133, 60, 10);
    b.shape('M18 14 H34 V36 C34 48 46 50 46 64 V130 Q46 136 40 136 H12 Q6 136 6 130 V64 C6 50 18 48 18 36 Z', '#3F8F5C', { ...o, dx: 6 });
    b.shape(rr(15.500, 4, 21, 12, 3), '#E4B33C', o);
    b.shape(rr(6.600, 76, 39, 36, 1), '#FFF4DC', { line: 1.1, dx: 4 });
    b.text('LIMO', 26, 88, 11, '#2C6B43', { font: 'Shrikhand', weight: 400 });
    b.text('NADE', 26, 100, 11, '#2C6B43', { font: 'Shrikhand', weight: 400 });
    b.line('M12 62 V72 M12 116 V126', fade('#ffffff', 0.75), 2.6);
    b.shape('M78 36 H98 V50 L110 70 V130 Q110 136 104 136 H72 Q66 136 66 130 V70 L78 50 Z', '#EAF3F5', { ...o, dx: 6 });
    b.fill('M67 82 Q88 88 109 82 V130 Q109 135 104 135 H72 Q67 135 67 130 Z', '#FFFFFF');
    b.shape(rr(75, 27, 26, 11, 3), '#D8452F', o);
    b.line('M73 74 V80 M73 92 V122', fade('#9FC4D2', 0.9), 2.6);
    b.fill(el(91, 107, 9, 7), '#CFE6EE');
  },
  radis(b) {
    b.shadow(40, 66, 34, 8);
    b.shape('M38 30 C18 30 8 16 14 3 C26 3 34 12 38 26 Z', '#5FA844', { ...o, dx: 3 });
    b.shape('M39 30 C38 14 48 2 62 3 C68 16 58 28 39 30 Z', '#7CC65A', { ...o, dx: 3 });
    b.shape('M38 28 C30 18 32 6 40 0 C47 8 46 20 38 28 Z', '#8FD66C', { ...o, dx: 2 });
    b.line('M20 9 Q30 16 37 28 M58 8 Q48 16 40 28', '#3F7F2E', 1.2);
    b.shape('M38 26 C58 24 68 34 64 48 C60 60 48 62 41 71 C33 62 18 60 13 48 C9 34 20 24 38 26 Z', '#E2477A', { ...o, dx: 5, dy: 3 });
    b.fill('M30 58.500 C35 61 38 65 41 70 C44 65 48 62 53 58 C46 62 36 62 30 58.500 Z', '#FFE3EC');
    b.fill(el(23, 38, 3.4, 7, 0.6), fade('#ffffff', 0.8));
  },
  joint(b) {
    b.shadow(28, 88, 30, 7);
    b.shape(rr(3, 3, 50, 87, 8), '#D5E3E7', { ...o, dx: 3 });
    b.fill(rr(10, 10, 36, 73, 5), '#B7CBD2');
    b.line('M14 79 V24 Q14 14 24 14 H32 Q42 14 42 24 V42', INK, 8.6);
    b.line('M14 79 V24 Q14 14 24 14 H32 Q42 14 42 24 V42', '#4E6673', 6);
    b.line('M42 42 C53 47 36 56 46 66 C50 71 47 76 43 78', INK, 8.6);
    b.line('M42 42 C53 47 36 56 46 66 C50 71 47 76 43 78', '#4E6673', 6);
    b.line('M12.500 74 V24 Q13 15 24 12.500', fade('#ffffff', 0.4), 1.4);
    for (let y = 52; y < 80; y += 7) b.line(`M34 ${y} l4 -1.500`, fade('#7FC4E2', 0.9), 1.4);
  },
  poignee(b) {
    // On the inside of the door, seen from the side
    b.shape(rr(15, 2, 8, 68, 3), '#DCE7EB', { ...o, dx: 1.6 });
    b.line('M19 9 V9.100 M19 63 V63.100', '#5D7684', 2.6);
    b.shape('M17 12 H9 Q3 12 3 19 V53 Q3 60 9 60 H17 V53 H11.500 Q10 53 10 51 V21 Q10 19 11.500 19 H17 Z', '#E5533D', { ...o, dx: 2 });
    b.line('M5.600 21 V50', fade('#ffffff', 0.7), 1.8);
  },
  ecoulement(b) {
    b.fill('M4 28 C-2 12 20 4 38 6 C60 0 80 12 74 28 C78 44 52 50 38 47 C18 52 2 44 4 28 Z', fade('#8FD0E0', 0.5));
    b.shape(el(38, 26, 29, 17), '#A9BEC7', { ...o, dx: 0, dy: 2 });
    b.fill(el(38, 26, 22, 12), '#122833');
    for (const [x, y, w] of [[38, 19, 11], [38, 23.500, 18], [38, 28, 18], [38, 32.500, 11]]) b.line(`M${x - w} ${y} H${x + w}`, '#8AA3B0', 1.8);
    b.shape('M46 32 L58 25 L62 34 Q54 40 46 32 Z', '#F28C28', { ...o, dx: 1.6 });
    b.shape('M24 24 q6 -8 13 -3 q-3 8 -13 3 Z', '#6FB24A', { ...o, dx: 1 });
    b.fill(el(16, 38, 3, 1.4), fade('#ffffff', 0.8));
  },
};
