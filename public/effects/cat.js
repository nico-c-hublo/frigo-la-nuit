// The cat asleep on the fridge. It says nothing about the round: it hears what everyone hears, no more. A small noise
// opens one eye, a big one makes it jump; the rest of the time it sleeps, and its tail moves now and then.
// Its canvas is only painted again when it moves; the style sheet makes it breathe.
import { INK, TAU, at, clamp, disc, ink, mix, smooth } from './draw.js';

const [W, H, LEFT] = [390, 230, 90]; // in the units of the kitchen; it lies on y = 100, and x = 0 is LEFT from the edge
const COAT = '#D98A45';
const DARK = '#A85F2B';
const PALE = '#F3C48F';
const PINK = '#E8A08C';
const REST_S = [4, 11]; // between two moves of the tail

// --- The tail: a chain, each link following the one before a little late. That is what makes it look alive.

const LINK = 14;
// Angles from straight down, positive towards the left: over the edge, down the door, and a hook at the end.
const HANGS = [1.2, 0.92, 0.5, 0.2, 0.02, -0.1, -0.2, -0.42, -0.75];
const BRISTLES = [1.5, 1.62, 1.72, 1.76, 1.74, 1.66, 1.5, 1.32, 1.15]; // straight out to the side: there is no room above
const LINKS = HANGS.length;
const between = ([low, high]) => low + Math.random() * (high - low);

/** What the cat does with its tail, `t` seconds after it began: how far link `i` (from 0 to 1) is asked to go. */
const MOVES = {
  /** Slowly from one side to the other, and it dies away. */
  sweep: () => {
    const [big, slow] = [between([0.24, 0.36]) * (Math.random() < 0.5 ? 1 : -1), between([2, 2.7])];
    const lasts = slow * 2;
    return { lasts, at: (t, i) => big * (0.35 + 1.1 * i) * Math.sin((t / slow) * TAU) * smooth(t / 0.5) * (1 - smooth((t - lasts * 0.5) / (lasts * 0.5))) };
  },
  /** Only the end of it, twice: a cat that dreams. */
  twitch: () => ({ lasts: 1.1, at: (t, i) => 1.15 * clamp(i * 2 - 1) * (Math.exp(-(((t - 0.16) / 0.09) ** 2)) + 0.75 * Math.exp(-(((t - 0.55) / 0.1) ** 2))) }),
  /** The end rolls up, waits, and lets go. */
  curl: () => {
    const holds = between([0.9, 1.7]);
    return { lasts: holds + 2, at: (t, i) => -1.05 * i * i * smooth(t / 0.9) * (1 - smooth((t - 0.9 - holds) / 1.1)) };
  },
};

function createTail() {
  const now = [...HANGS];
  const speed = HANGS.map(() => 0);
  let move = null;
  let since = 0;
  return {
    begin(name) {
      move = MOVES[name]();
      since = 0;
    },
    /** `fright` from 0 to 1. Returns whether it still moves. */
    step(seconds, fright, shiver) {
      const n = Math.max(1, Math.ceil(seconds / 0.008));
      const dt = seconds / n;
      for (let k = 0; k < n; k++) {
        since += dt;
        for (let i = 0; i < LINKS; i++) {
          const share = i / (LINKS - 1);
          const late = since - 0.075 * i; // the move runs down the tail
          const asked = move && late > 0 && late < move.lasts ? move.at(late, share) : 0;
          const goal = mix(HANGS[i] + asked, BRISTLES[i] + shiver * share * Math.sin(since * 46 + i), fright);
          const pull = mix(150, 70, share) * (1 + 5 * fright); // the end is lighter, and softer
          speed[i] += (pull * (goal - now[i]) - (1.25 * Math.sqrt(pull) + 3) * speed[i]) * dt;
          now[i] += speed[i] * dt;
        }
      }
      if (move && since > move.lasts + 0.075 * LINKS) move = null;
      return move !== null || speed.some((v) => Math.abs(v) > 0.01);
    },
    /** Points along it, from the body to the end, close enough to be drawn as discs. */
    points(x, y) {
      const joints = [[x, y]];
      for (const angle of now) {
        const [px, py] = joints.at(-1);
        joints.push([px - LINK * Math.sin(angle), py + LINK * Math.cos(angle)]);
      }
      const points = [];
      for (let i = 0; i < LINKS; i++) {
        const [a, b, c, d] = [joints[Math.max(0, i - 1)], joints[i], joints[i + 1], joints[Math.min(LINKS, i + 2)]];
        for (let k = 0; k < 6; k++) {
          const u = k / 6;
          points.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * u + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * u * u + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * u ** 3)));
        }
      }
      return [...points, joints.at(-1)];
    },
  };
}

function drawTail(ctx, points, { fright, coat, dark, line }) {
  const last = points.length - 1;
  const wide = (i) => {
    const s = i / last;
    return mix(8.5 - 1.5 * s, 9 + 11 * Math.sin(Math.PI * Math.min(1, 0.12 + s * 0.8)), fright) * (i === last ? 0.96 : 1);
  };
  const across = (i) => {
    const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(last, i + 1)]];
    const far = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [-(b[1] - a[1]) / far, (b[0] - a[0]) / far];
  };
  const tube = (extra) => {
    ctx.beginPath();
    points.forEach(([x, y], i) => {
      ctx.moveTo(x + wide(i) + extra, y);
      ctx.arc(x, y, wide(i) + extra, 0, TAU);
    });
    ctx.fill();
  };
  /** Tufts of hair on both sides, pointing to the end. */
  const hair = () => {
    ctx.beginPath();
    for (let i = 4; i < last; i += 4) {
      const [nx, ny] = across(i);
      const [from, to] = [points[i - 3], points[Math.min(last, i + 2)]];
      for (const side of [-1, 1]) {
        const on = ([x, y], far) => [x + side * nx * far, y + side * ny * far];
        ctx.moveTo(...on(from, wide(i) * 0.8));
        ctx.lineTo(...on(to, wide(i) + 13 * fright));
        ctx.lineTo(...on(to, wide(i) * 0.6));
        ctx.closePath();
      }
    }
  };
  const isBristling = fright > 0.15;
  if (isBristling) {
    hair();
    ink(ctx, { stroke: line, width: 10 });
  }
  ctx.fillStyle = line;
  tube(5.5);
  ctx.fillStyle = coat;
  if (isBristling) {
    hair();
    ctx.fill();
  }
  tube(0);
  ctx.beginPath();
  for (const s of [0.3, 0.48, 0.66]) {
    const i = Math.round(s * last);
    const [nx, ny] = across(i);
    const r = wide(i) * 0.82;
    ctx.moveTo(points[i][0] - nx * r, points[i][1] - ny * r);
    ctx.lineTo(points[i][0] + nx * r, points[i][1] + ny * r);
  }
  ink(ctx, { stroke: dark, width: 6 });
  ctx.fillStyle = dark;
  ctx.beginPath();
  for (let i = Math.round(last * 0.86); i <= last; i++) {
    ctx.moveTo(points[i][0] + wide(i), points[i][1]);
    ctx.arc(points[i][0], points[i][1], wide(i), 0, TAU);
  }
  ctx.fill();
}

// --- The rest of the cat

/**
 * `fright` from 0 asleep to 1; `lids` how open the left and the right eye are; `look` from -1 to 1 on both axes;
 * `ears`: how much each one turns, 1 being flat on the side; `isNight`: only its eyes can be seen.
 */
function paint(ctx, { fright, lids, look, ears, tail, isNight }) {
  const up = 0.26 * fright; // it arches without standing: there is no room above the fridge
  const night = '#0D1E28';
  const [coat, dark, pale, pink] = isNight ? [night, night, night, night] : [COAT, DARK, PALE, PINK];
  const line = isNight ? '#07141C' : INK;
  drawTail(ctx, tail.points(64, mix(90, 78, fright)), { fright, coat, dark, line });
  if (up > 0.05) {
    ctx.beginPath();
    for (const x of [78, 104, 158, 184]) {
      ctx.moveTo(x, 100 - 40 * up);
      ctx.lineTo(x, 97);
    }
    ink(ctx, { stroke: line, width: 24 });
    ink(ctx, { stroke: coat, width: 13 });
  }
  // The body, round then arched.
  const top = mix(44, -4, up);
  const low = mix(100, 66, up);
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(56, low - 4);
    ctx.bezierCurveTo(48, mix(56, 34, up), 88, top, 130, top);
    ctx.bezierCurveTo(176, top, 206, mix(60, 44, up), 202, low - 4);
    ctx.quadraticCurveTo(130, mix(104, 52, up), 56, low - 4);
    ctx.closePath();
  };
  body();
  ink(ctx, { fill: coat, stroke: line, width: 6 });
  if (fright > 0.25) {
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const x = 74 + i * 13;
      const y = top + 5 + ((i - 4) ** 2) * 1.05;
      ctx.moveTo(x - 4, y);
      ctx.lineTo(x + (i - 5) * 1.6, y - (13 + 5 * (i % 2)) * fright);
      ctx.lineTo(x + 5, y);
    }
    ink(ctx, { fill: coat, stroke: line, width: 5 });
  }
  if (!isNight) {
    ctx.save();
    body();
    ctx.clip();
    // The haunch it is curled on, then its stripes.
    ctx.beginPath();
    ctx.ellipse(84, low - 10, 30, mix(27, 18, up), -0.15, 1.02 * Math.PI, 1.72 * Math.PI);
    ink(ctx, { stroke: dark, width: 5 });
    ctx.beginPath();
    for (const [x, long] of [[104, 17], [124, 23], [144, 21], [164, 15]]) {
      const y = mix(44, 0, up) + Math.abs(x - 132) * 0.13;
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 5, y + long * 0.5, x + 2, y + long);
    }
    ink(ctx, { stroke: dark, width: 7 });
    ctx.restore();
  }
  // The head, on its paws; they hold on to the edge when it is afraid.
  for (const x of [190, 222]) {
    ctx.beginPath();
    ctx.ellipse(mix(x, x + 2, fright), mix(97, 99, fright), 15, mix(8.5, 11, fright), 0, 0, TAU);
    ink(ctx, { fill: pale, stroke: line, width: 5 });
  }
  at(ctx, 206, mix(73, 67, fright), { rot: mix(0.1, -0.08, fright) }, () => {
    for (const side of [-1, 1]) {
      const flat = ears[side < 0 ? 0 : 1];
      at(ctx, side * 18, -19, { rot: side * 1.05 * flat }, () => {
        ctx.scale(side, 1);
        ctx.beginPath();
        ctx.moveTo(-13, 6);
        ctx.quadraticCurveTo(-2, -15, 9, -22 + 3 * flat);
        ctx.quadraticCurveTo(15, -6, 13, 11);
        ctx.closePath();
        ink(ctx, { fill: coat, stroke: line, width: 6 });
        if (isNight) return;
        ctx.beginPath();
        ctx.moveTo(-3, 1);
        ctx.lineTo(7, -13 + 3 * flat);
        ctx.lineTo(9, 3);
        ctx.closePath();
        ink(ctx, { fill: pink, stroke: null });
      });
    }
    ctx.beginPath();
    ctx.moveTo(-31, -4);
    ctx.bezierCurveTo(-30, -34, 30, -34, 31, -4);
    ctx.bezierCurveTo(35, 31, -35, 31, -31, -4);
    ctx.closePath();
    ink(ctx, { fill: coat, stroke: line, width: 6 });
    if (!isNight) {
      ctx.beginPath();
      ctx.moveTo(0, -23);
      ctx.lineTo(0, -14);
      ctx.moveTo(-9, -21);
      ctx.lineTo(-7, -14);
      ctx.moveTo(9, -21);
      ctx.lineTo(7, -14);
      ink(ctx, { stroke: dark, width: 4.5 });
      ctx.beginPath();
      ctx.ellipse(0, 12, 14, 9, 0, 0, TAU);
      ink(ctx, { fill: pale, stroke: null });
    }
    [-1, 1].forEach((side, i) => {
      const open = lids[i];
      const [x, y] = [side * 14, -3];
      if (open < 0.08) {
        ctx.beginPath();
        ctx.arc(x, y - 2, 7.5, 0.14 * Math.PI, 0.86 * Math.PI);
        return ink(ctx, { stroke: line, width: 4.5 });
      }
      const [rx, ry] = [10 + 2 * fright, 10.5 + 2 * fright];
      const eye = () => {
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
      };
      eye();
      ink(ctx, { fill: '#FFE34D', stroke: null });
      ctx.save();
      ctx.clip();
      ctx.beginPath();
      ctx.ellipse(x + 4 * look[0], y + 2.6 * look[1], isNight ? 4.4 : mix(3, 2.6, fright), mix(8, 3.4, fright), 0, 0, TAU);
      ink(ctx, { fill: INK, stroke: null });
      if (open < 0.97) {
        // The lid comes down over it, a little round.
        const edge = y - ry + 2 * ry * (1 - open);
        ctx.beginPath();
        ctx.moveTo(x - rx - 3, y - ry - 4);
        ctx.lineTo(x - rx - 3, edge - 1);
        ctx.quadraticCurveTo(x, edge + 3, x + rx + 3, edge - 1);
        ctx.lineTo(x + rx + 3, y - ry - 4);
        ctx.closePath();
        ink(ctx, { fill: coat, stroke: line, width: 4 });
      }
      ctx.restore();
      eye();
      ink(ctx, { stroke: line, width: 4 });
    });
    if (isNight) return;
    ctx.beginPath();
    ctx.moveTo(-3.6, 6);
    ctx.lineTo(3.6, 6);
    ctx.lineTo(0, 10);
    ctx.closePath();
    ink(ctx, { fill: '#7A3B2B', stroke: '#7A3B2B', width: 2 });
    ctx.beginPath();
    if (fright > 0.3) {
      ctx.ellipse(0, 16, 6, 5 * fright, 0, 0, TAU);
      ink(ctx, { fill: '#7A1F2B', stroke: line, width: 3.5 });
    } else {
      ctx.moveTo(-7, 13);
      ctx.quadraticCurveTo(-3, 17, 0, 12);
      ctx.quadraticCurveTo(3, 17, 7, 13);
      ink(ctx, { stroke: line, width: 3 });
    }
    ctx.beginPath();
    for (const side of [-1, 1]) {
      for (const y of [8, 14]) {
        ctx.moveTo(side * 19, y);
        ctx.lineTo(side * (37 + 4 * fright), y + (y - 10) * 0.9 - 5 * fright);
      }
    }
    ink(ctx, { stroke: line, width: 2.4 });
  });
  if (isNight || fright < 0.6) return;
  // A drop of cold sweat.
  disc(ctx, 250, 58, 4, { fill: '#BFE8FA', stroke: line, width: 3 });
}

/** From 0 to 1 and back: up in `rises` seconds from `from`, down in `falls` from `to`. */
const bump = (t, from, rises, to, falls) => smooth((t - from) / rises) * (1 - smooth((t - to) / falls));

/** What it does, `t` seconds after it began: {lasts, lids, look, ears, fright, hop, squash}. */
const MOODS = {
  /** One eye, not both: it is not worth more. The ear turns first, then the lid gives in. `side`: where the noise was. */
  peek({ side, eye }) {
    return {
      lasts: 3.9,
      at(t) {
        const open = 0.74 * bump(t, 0.3, 0.22, 2.75, 0.75) * (1 - 0.95 * bump(t, 1.75, 0.07, 1.86, 0.1)); // it blinks once
        const turn = 0.45 * bump(t, 0.02, 0.14, 1.1, 0.5) + 0.2 * Math.exp(-(((t - 1.5) / 0.08) ** 2));
        return {
          lids: eye ? [0, open] : [open, 0],
          look: [side * smooth((t - 0.62) / 0.16) * (1 - smooth((t - 2.1) / 0.4)), 0.35],
          ears: side < 0 ? [turn, 0.25 * turn] : [0.25 * turn, turn],
        };
      },
    };
  },
  /** It jumps, holds on with its hair on end, looks around, and is a long time going back to sleep. */
  startle({ size }) {
    return {
      lasts: 6.2,
      at(t) {
        const fright = size * smooth(t / 0.08) * (1 - smooth((t - 0.95) / 0.75));
        const wary = bump(t, 0, 0.05, 4.4, 1.3);
        const slow = 1 - 0.9 * bump(t, 3.3, 0.22, 3.65, 0.3); // a slow blink: all is well
        return {
          fright,
          shiver: 0.12 * (1 - smooth(t / 1.1)),
          lids: [wary * slow, wary * slow],
          look: t < 1.2 ? [0, 0] : [mix(-1, 1, smooth((t - 1.9) / 0.18)) * smooth((t - 1.25) / 0.15) * (1 - smooth((t - 2.75) / 0.3)), 0.15],
          ears: [0, 1].map(() => clamp(fright * 1.1 + 0.3 * bump(t, 1, 0.3, 2.9, 0.6))),
          hop: size * 9 * Math.sin(Math.PI * clamp((t - 0.05) / 0.27)),
          squash: 0.13 * size * (Math.exp(-(((t - 0.02) / 0.03) ** 2)) + Math.exp(-(((t - 0.36) / 0.05) ** 2))),
        };
      },
    };
  },
  /** Both eyes, calmly. */
  wake: () => ({ lasts: 6, at: (t) => ({ lids: Array(2).fill(bump(t, 0, 0.3, 4.6, 1)), look: [0, 0] }) }),
  /** In the dark, where its eyes stay open. */
  blink: () => ({ lasts: 0.3, at: (t) => ({ isShut: t > 0.08 && t < 0.2 }) }),
};
const ASLEEP = { fright: 0, shiver: 0, lids: [0, 0], look: [0, 0], ears: [0, 0], hop: 0, squash: 0 };

/** `calm()`: no move is wanted. */
export function createCat(canvas, calm) {
  const ctx = canvas.getContext('2d');
  const tail = createTail();
  let isNight = false;
  let mood = null; // {lasts, at}
  let since = 0;
  let paintedAt = 0;
  let running = 0;

  function draw(now) {
    const t = mood ? (now - since) / 1000 : 0;
    if (mood && t > mood.lasts) mood = null;
    const pose = { ...ASLEEP, ...mood?.at(t) };
    if (isNight) pose.lids = pose.isShut ? [0, 0] : [1, 1];
    if (calm()) Object.assign(pose, { fright: 0, hop: 0, squash: 0, ears: [0, 0] });
    const isSwinging = tail.step(Math.min(0.05, (now - paintedAt) / 1000), pose.fright, pose.shiver);
    paintedAt = now;
    const ratio = Math.min(2, (canvas.clientWidth / W) * Math.min(devicePixelRatio || 1, 2)) || 1;
    const [w, h] = [Math.round(W * ratio), Math.round(H * ratio)];
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const [sx, sy] = [1 + pose.squash * 0.6, 1 - pose.squash];
    ctx.setTransform(ratio * sx, 0, 0, ratio * sy, ratio * (LEFT + 140 * (1 - sx)), ratio * (22 - pose.hop + 100 * (1 - sy)));
    paint(ctx, { ...pose, tail, isNight });
    running = mood || isSwinging ? requestAnimationFrame(draw) : 0;
  }
  const move = () => {
    if (running) return;
    paintedAt = performance.now();
    running = requestAnimationFrame(draw);
  };
  function feel(name, how = {}) {
    if (canvas.hidden) return;
    mood = MOODS[name](how);
    since = performance.now();
    move();
  }
  function wag(name = ['sweep', 'sweep', 'twitch', 'twitch', 'curl'][Math.floor(Math.random() * 5)]) {
    if (canvas.hidden || calm()) return;
    tail.begin(name);
    move();
  }
  // Left alone, it moves its tail from time to time; in the dark, all one sees of it is a blink.
  (function live() {
    setTimeout(() => {
      if (!mood && !document.hidden) {
        if (isNight) feel('blink');
        else wag();
      }
      live();
    }, between(REST_S) * 1000);
  })();

  return {
    /** A big noise. `size` from 0 to 1. */
    startle: (size = 1) => feel('startle', { size }),
    /** A small one, from the left (-1) or the right (1). A cat already awake has something else to look at. */
    peek(side = 0) {
      if (mood || isNight) return;
      feel('peek', { side, eye: side > 0 || (side === 0 && Math.random() < 0.5) ? 1 : 0 });
      setTimeout(wag, 1500, 'twitch'); // it has been woken for nothing
    },
    wake: () => feel('wake'),
    wag,
    night(on) {
      if (on === isNight) return;
      isNight = on;
      move();
    },
    /** The page has just got its size, or another one. */
    redraw: move,
  };
}
