// What the TV plays on top of the kitchen, in the units of its drawing (1600 × 900). It is only given what the whole
// room is told; and what it does by itself, when nothing happens, is drawn by lot: it cannot mean anything.
import { FOODS, drawPuppet } from '../characters/puppet.js';
import { Actor } from '../characters/actor.js';
import { moments } from '../characters/moments.js';
import { createCat } from './cat.js';
import { CHOSEN, strength } from './chosen.js';
import { FROST, YOLK, at, clamp, cloud, disc, elastic, eyes, flake, ink, mix, noise, out, puffed, rays, shard, smooth, thrown, tuft } from './draw.js';
import { createIdles } from './idles.js';
import { gloom, joy } from './portraits.js';
import { answer, bulbBursts, creep, dimAt, feast, lightIsBack, splash } from './scenes.js';
import { createStage, isCalm, shake } from './stage.js';
import { POPS_S } from './timing.js';

const $ = (id) => document.getElementById(id);
const [W, H] = [1600, 900];
const SEAM = 306; // between the two doors of the fridge
const FLOOR = 806;
const DOZE_MS = 25_000;
const IDLE_S = [14, 30]; // between two small things, when nothing happens
const one = () => 1;
const hang = () => ({ x: 800, y: 190, unit: 1.5, floor: 838 });
const between = ([low, high]) => low + Math.random() * (high - low);
/** How the kitchen falls on the page: `xMidYMid slice`. */
const slice = (w, h) => {
  const scale = Math.max(w / W, h / H);
  return { scale, x: (w - W * scale) / 2, y: (h - H * scale) / 2 };
};
const drop = (ctx, x, y, r) => {
  ctx.beginPath();
  ctx.moveTo(x, y - r * 1.9);
  ctx.quadraticCurveTo(x + r * 1.5, y, x, y + r);
  ctx.quadraticCurveTo(x - r * 1.5, y, x, y - r * 1.9);
  ink(ctx, { fill: '#7CC3E6', width: 4 });
};

// Where mould settles, the first places first. Never on the door, which moves.
const TUFTS = [[606, 764, 40], [1000, 726, 34], [652, 798, 30], [996, 250, 30], [602, 676, 28], [948, 800, 38], [1002, 640, 26], [604, 232, 34], [700, 806, 26], [988, 116, 30], [598, 590, 24], [1004, 556, 28], [610, 148, 30], [890, 806, 28], [600, 500, 30], [1000, 470, 24]];

/** `onNoise(id)` is told what the kitchen does by itself, to be heard: see sounds/kitchen.js. */
export function createTvEffects({ onNoise = () => {} } = {}) {
  const kitchen = $('kitchen');
  const back = createStage($('life'), { frame: slice, sharpest: 1.5 }); // behind the panels
  const front = createStage($('fx'), { frame: slice, sharpest: 1.5 }); // over everything
  const cat = createCat($('cat'), isCalm);
  const room = () => [kitchen, $('marks'), $('cat'), $('life')];
  const jolt = (how) => shake(front, room(), { ...how, size: (how.size * innerWidth) / W });
  /** Moves the fridge, with all that is on it, in the units of the kitchen. */
  function carry(x, y) {
    const { scale } = slice(innerWidth, innerHeight);
    for (const [id, k] of [['fridge', 1], ['display', 1], ['marks', scale], ['cat', scale]]) $(id).style.translate = x || y ? `${(x * k).toFixed(2)}px ${(y * k).toFixed(2)}px` : '';
  }

  let marks = { cold: 0, loss: 0 }; // from 0 to 1, and how many are gone
  let shown = { cold: 0, loss: 0 };
  let crew = []; // characters of those who play
  let isDoorOpen = false;
  let warm = 0;
  let idleAt = Infinity;
  let isPlaying = false;
  let breaths = 0; // of cold, waiting for their turn
  let dozesUntil = 0; // the cat does not wake up for every one of them
  const timers = new Set();
  const later = (seconds, act) => {
    const id = setTimeout(() => {
      timers.delete(id);
      act();
    }, seconds * 1000);
    timers.add(id);
  };

  // --- The cold and the mould, as told at the last meeting

  function paintMarks({ cold, loss }) {
    const canvas = $('marks');
    const ctx = canvas.getContext('2d');
    const ratio = Math.min(devicePixelRatio || 1, 1.5);
    const [w, h] = [Math.round(canvas.clientWidth * ratio), Math.round(canvas.clientHeight * ratio)];
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const { scale, x, y } = slice(w, h);
    ctx.setTransform(scale, 0, 0, scale, x, y);
    if (cold > 0.01) {
      // Snow on top, icicles at the seam, frost in the corners.
      const deep = 10 + 34 * cold;
      ctx.beginPath();
      ctx.moveTo(612, 104);
      ctx.bezierCurveTo(602, 78 - deep * 0.5, 640, 76 - deep, 690, 76 - deep * 0.8);
      ctx.bezierCurveTo(740, 76 - deep * 1.15, 800, 76 - deep * 0.7, 850, 76 - deep);
      ctx.bezierCurveTo(910, 76 - deep * 1.1, 1000, 76 - deep, 990, 106);
      const n = 9;
      for (let i = 0; i < n; i++) {
        const [from, to] = [990 - (378 * i) / n, 990 - (378 * (i + 1)) / n];
        const low = 86 + deep * (0.35 + 0.75 * noise(i + 3));
        ctx.quadraticCurveTo((from + to) / 2, i === n - 1 ? 100 : low + 8, to, i === n - 1 ? 104 : 84 + 4 * noise(i));
      }
      ctx.closePath();
      ink(ctx, { fill: '#FFFFFF', stroke: '#0A1820', width: 7 });
      for (let i = 0; i < 11; i++) {
        const long = cold * (34 + 52 * noise(i + 30));
        if (long < 12) continue;
        const X = 628 + i * 34.5;
        ctx.beginPath();
        ctx.moveTo(X - 14, SEAM + 1);
        ctx.quadraticCurveTo(X - 5, SEAM + long * 0.5, X, SEAM + long);
        ctx.quadraticCurveTo(X + 6, SEAM + long * 0.5, X + 15, SEAM + 1);
        ctx.closePath();
        ink(ctx, { fill: '#FFFFFF', stroke: '#0A1820', width: 3.5 });
      }
      for (let i = 0; i < 9; i++) {
        const k = clamp(cold * 9 - i);
        const [X, Y] = [[632, 268], [668, 252], [640, 222], [930, 262], [900, 282], [704, 282], [970, 160], [655, 186], [870, 262]][i];
        if (k > 0) at(ctx, X, Y, { rot: i, alpha: 0.9 }, () => flake(ctx, (13 + 9 * noise(i)) * k, '#FFFFFF', '#4E8C99'));
      }
    }
    const tufts = Math.min(TUFTS.length, loss * 2.5);
    TUFTS.forEach(([X, Y, r], i) => {
      const grown = clamp(tufts - i);
      if (grown > 0) at(ctx, X, Y, {}, () => tuft(ctx, r * 1.15, { seed: i + 2, grown, t: 1, face: i % 5 === 0 && grown === 1, look: [X < 800 ? 0.5 : -0.5, 0] }));
    });
  }
  function growMarks() {
    const from = shown;
    if (from.cold === marks.cold && from.loss === marks.loss) return;
    const to = marks;
    shown = to;
    if (isCalm()) return paintMarks(to);
    back.play({
      id: 'marks',
      lasts: 1.6,
      paint: (ctx, t) => paintMarks({ cold: mix(from.cold, to.cold, smooth(t / 1.6)), loss: mix(from.loss, to.loss, t / 1.6) }),
      end: () => paintMarks(shown),
    });
  }

  // --- When nothing happens

  /** The papers swing under their magnets, which stay where they are. */
  const rattle = (big = 1) =>
    [...$('magnets').children].forEach((node, i) => {
      const side = i % 2 ? 1 : -1;
      node.animate([9, -7, 4.5, -2, 0].reduce((frames, turn) => [...frames, { rotate: `${side * turn * big}deg` }], [{ rotate: '0deg' }]), { duration: 760, delay: 40 * i });
    });
  const idles = createIdles({ stage: back, cat, later, rattle, carry, onNoise, crew: () => crew, isDoorOpen: () => isDoorOpen });

  // --- The two sabotages

  /** While it is dark: those who are awake look around. The same ones whoever plays. */
  const wideAwake = () => {
    const seed = Math.random() * 90;
    const places = [[300, 496, 19], [1290, 236, 17], [1540, 470, 20], [516, 716, 22], [1096, 500, 18]];
    return {
      id: 'eyes',
      lasts: Infinity,
      isAmbient: true,
      paint(ctx, t) {
        places.forEach(([x, y, r], i) => {
          const u = t - 0.5 - i * 0.55;
          if (u < 0) return;
          const shut = (u + noise(seed + i) * 4) % 3.7 < 0.16 || u % 9 > 7.4;
          const step = Math.floor(u / 1.3);
          at(ctx, x, y, { size: elastic(u / 0.3) }, () => eyes(ctx, r, { open: shut ? 0 : 1, fill: '#FFE34D', look: [2 * noise(seed + step + i * 7) - 1, noise(seed + step + i * 3) - 0.5] }));
        });
      },
    };
  };
  const setDark = (isDark) => {
    document.body.toggleAttribute('data-dark', isDark);
    cat.night(isDark);
    if (isDark && CHOSEN.light) back.play(wideAwake());
    else back.stop('eyes');
  };

  function lightOut(isLate) {
    if (isLate || !CHOSEN.light || isCalm()) return setDark(true);
    const dark = $('dark');
    const scene = bulbBursts(hang);
    let isOut = false;
    back.play({
      ...scene,
      paint(ctx, t, view) {
        if (!isOut) {
          dark.style.transition = 'none';
          dark.style.opacity = 0.7 * dimAt(t);
        }
        if (!isOut && t >= POPS_S) {
          isOut = true;
          dark.style.opacity = '';
          setDark(true);
          jolt({ size: 15, turn: 0.5, lasts: 0.55 });
          cat.startle();
        }
        scene.paint(ctx, t, view);
      },
      end: () => {
        dark.style.transition = dark.style.opacity = '';
      },
    });
  }
  function lightBack(isShown) {
    back.stop('light');
    setDark(false);
    if (isShown && CHOSEN.light) front.play(lightIsBack(hang));
  }

  const melting = () => {
    const seed = Math.random() * 50;
    let wet = 0;
    return {
      id: 'melt',
      lasts: Infinity,
      isAmbient: true,
      paint(ctx, t) {
        wet += (warm - wet) * 0.05;
        const k = smooth(t / 1.4);
        // Cold air rolls out, water spreads.
        ctx.beginPath();
        ctx.ellipse(800, 830, (120 + 250 * wet) * k, (12 + 22 * wet) * k, 0, 0, 2 * Math.PI);
        ink(ctx, { fill: '#5BA3C6', stroke: '#0A1820', width: 6 });
        ctx.beginPath();
        ctx.ellipse(770, 824, (60 + 130 * wet) * k, (4 + 8 * wet) * k, 0, 0, 2 * Math.PI);
        ink(ctx, { fill: '#A9DCF2', stroke: null });
        for (let i = 0; i < 3; i++) {
          const u = (t / 4 + i / 3) % 1;
          at(ctx, 690 + 110 * i + 130 * u * (i - 1 || 0.4), 792 + 40 * u, { alpha: 0.34 * Math.sin(u * Math.PI) * (1 - 0.7 * wet) }, () => cloud(ctx, 60 + 60 * u, { seed: i, stroke: null, flat: 0.4 }));
        }
        const drops = Math.round(3 + 7 * wet);
        for (let i = 0; i < drops; i++) {
          const every = mix(1.7, 0.7, wet);
          const u = ((t + noise(seed + i) * every) % every) / 0.62;
          const x = 640 + ((i * 97) % 320);
          if (u < 1) drop(ctx, x, mix(SEAM + 18, 818, u * u), 9);
          else if (u < 1.25) {
            ctx.beginPath();
            ctx.ellipse(x, 826, 70 * (u - 0.9), 14 * (u - 0.9), 0, 0, 2 * Math.PI);
            ink(ctx, { stroke: '#EAF7FB', width: 5 });
          }
        }
      },
    };
  };
  function doorOpens(isLate) {
    back.stop('puff');
    isDoorOpen = true;
    warm = 0;
    document.body.toggleAttribute('data-open', true);
    if (!CHOSEN.door) return;
    back.play(melting());
    if (isLate || isCalm()) return;
    $('door').animate(
      [{ transform: 'none', easing: 'ease-in' }, { transform: 'skewY(-12deg) scaleX(-0.62)', offset: 0.42, easing: 'ease-out' }, { transform: 'skewY(-7deg) scaleX(-0.3)', offset: 0.64 }, { transform: 'skewY(-10deg) scaleX(-0.47)', offset: 0.83 }, { transform: 'skewY(-9deg) scaleX(-0.42)' }],
      { duration: 850 },
    );
    cat.startle();
    later(0.34, () => jolt({ size: 13, turn: 0.4, lasts: 0.5 }));
    const seed = Math.random() * 50;
    front.play({
      id: 'door',
      lasts: 2.6,
      paint(ctx, t) {
        const u = t - 0.12;
        if (u < 0) return;
        // The cold comes out in one go…
        for (let i = 0; i < 16; i++) {
          const k = clamp((u - 0.035 * i) / 1.35);
          if (k <= 0 || k >= 1) continue;
          const a = mix(-0.35, Math.PI + 0.35, noise(seed + i));
          at(ctx, 800 + Math.cos(a) * 620 * out(k), 610 + Math.sin(a) * 230 * out(k) - 40 * k, { size: 1.5 * puffed(k) }, () => cloud(ctx, 62 + 34 * noise(i), { seed: i, fill: i % 3 ? FROST : '#FFFFFF', width: 5 }));
        }
        // …and takes away what was stuck on the door.
        for (let i = 0; i < 5; i++) {
          const x = 560 - 300 * noise(seed + i) * u - 160 * u * Math.sin(u * 2 + i) * 0.4;
          const y = 470 + 60 * i - 420 * u * (0.7 + 0.5 * noise(seed + i + 7)) + 330 * u * u;
          at(ctx, x, y, { rot: u * (3 + 3 * noise(seed + i)) * (i % 2 ? 1 : -1), alpha: 3 * (1 - t / 2.6) }, () => {
            ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(u * 4 + i)));
            ctx.beginPath();
            ctx.rect(-32, -38, 64, 76);
            ink(ctx, { fill: i % 2 ? '#FFE08A' : '#F4F0DC', width: 6 });
            ctx.beginPath();
            for (const line of [-16, 2, 20]) {
              ctx.moveTo(-18, line);
              ctx.lineTo(line > 10 ? 6 : 18, line);
            }
            ink(ctx, { width: 4 });
          });
        }
        for (let i = 0; i < 18; i++) {
          const p = thrown(seed + 30, i, u, { speed: 760, pull: 420, from: -0.4, to: Math.PI + 0.4 });
          at(ctx, 800 + p.x, 560 + p.y * 0.7 - 60 * u, { rot: p.rot * 0.3, alpha: 2 - u * 1.2 }, () => flake(ctx, 14 + 12 * noise(i)));
        }
      },
    });
  }
  function doorShuts(isShown) {
    isDoorOpen = false;
    back.stop('melt');
    front.stop('door');
    document.body.toggleAttribute('data-open', false);
    if (!isShown || !CHOSEN.door || isCalm()) return;
    later(0.26, () => {
      jolt({ size: 12, lasts: 0.4 });
      rattle();
      cat.startle();
      const seed = Math.random() * 50;
      front.play({
        id: 'door',
        lasts: 1,
        paint(ctx, t) {
          // A ring of frost all around the door.
          for (let i = 0; i < 20; i++) {
            const side = i % 4;
            const d = noise(seed + i);
            const [x, y] = side === 0 ? [600, mix(320, 790, d)] : side === 1 ? [1000, mix(320, 790, d)] : side === 2 ? [mix(610, 990, d), 306] : [mix(610, 990, d), 800];
            const far = 120 * out(t / 0.8);
            at(ctx, x + (side === 0 ? -far : side === 1 ? far : 0), y + (side === 2 ? -far * 0.5 : side === 3 ? far * 0.4 : 0), { size: puffed(t), rot: t + i }, () =>
              (i % 3 ? cloud(ctx, 48, { seed: i, width: 5 }) : flake(ctx, 26)));
          }
        },
      });
    });
  }

  /** A task is finished, for real or not: a breath of cold, one at a time. */
  function puff() {
    if (!isPlaying || isDoorOpen || isCalm()) return;
    if (back.has('puff')) return void (breaths = Math.min(3, breaths + 1));
    const seed = Math.random() * 50;
    if (performance.now() > dozesUntil) {
      dozesUntil = performance.now() + DOZE_MS;
      cat.peek(1);
    }
    back.play({
      id: 'puff',
      lasts: 1.9,
      paint(ctx, t) {
        for (let i = 0; i < 5; i++) {
          const k = clamp((t - i * 0.07) / 1.3);
          if (k > 0 && k < 1) at(ctx, 1004 + 150 * out(k) * (0.6 + noise(seed + i)), SEAM + 6 - 46 * k + 26 * (noise(seed + i + 5) - 0.5), { size: 0.95 * puffed(k) }, () => cloud(ctx, 40, { seed: i, width: 6 }));
        }
        const k = clamp(t / 1.9);
        at(ctx, 1030 + 170 * out(k), SEAM - 120 * k + 10 * Math.sin(t * 4), { rot: t * 1.4, alpha: 3 * (1 - k), size: elastic(t / 0.4) }, () => flake(ctx, 30));
      },
      end: () => {
        if (!breaths) return;
        breaths -= 1;
        later(0.7, puff);
      },
    });
  }

  // --- The beginning, the vote, the end

  /** Everybody goes in, and the door shuts behind them: the round is on. */
  function goIn(characters) {
    if (isCalm() || !characters.length) return;
    const LASTS = 3.1;
    const actors = characters.map((character, i) => new Actor(character, i + 1));
    const door = $('door');
    let before = 0;
    back.play({
      id: 'in',
      lasts: LASTS,
      paint(ctx, t) {
        const dt = t - before;
        before = t;
        const open = smooth(t / 0.4) * (1 - smooth((t - LASTS + 0.42) / 0.2));
        door.style.transition = 'none';
        door.style.transform = `skewY(${-9 * open}deg) scaleX(${1 - 1.42 * open})`;
        $('light-spill').style.opacity = open;
        actors.forEach((actor, i) => {
          const side = i % 2 ? 1 : -1;
          const u = (t - 0.15 - (i / actors.length) * 1.05) / 0.95;
          if (u <= 0 || u >= 1.3) return;
          const run = clamp(u);
          const hop = clamp((u - 0.86) / 0.44);
          const x = 800 + side * mix(860, 90, run) - side * 80 * hop;
          const y = 872 - 130 * hop - 130 * Math.sin(hop * Math.PI);
          actor.update(dt, true, dt * 420, -side);
          at(ctx, x, y, { size: mix(0.92, 0.5, hop), alpha: 3.4 * (1 - hop) }, () => {
            ctx.translate(-100, -220);
            moments().live(ctx, actor);
          });
        });
      },
      end() {
        door.style.transition = door.style.transform = $('light-spill').style.opacity = '';
        jolt({ size: 10, lasts: 0.35 });
        rattle();
        cat.startle(0.5);
      },
    });
  }

  /** `winners` and `losers` are characters. The kitchen is seen again, with the day or without the light. */
  function finale({ isSaved, healthy, moulds, lasts }) {
    const stars = isSaved ? healthy : moulds;
    const others = isSaved ? moulds : healthy;
    const seed = Math.random() * 40;
    const gap = Math.min(isSaved ? 170 : 330, 1330 / Math.max(1, stars.length));
    const size = isSaved ? Math.min(1.12, gap / 128) : Math.min(1.75, gap / 160);
    const mould = isSaved ? null : creep({ unit: () => 1.3, lasts, reach: 0.3 });
    back.play({
      id: 'finale',
      lasts,
      paint(ctx, t, view) {
        if (isSaved) {
          const k = smooth(t / 1.8);
          // The sun comes up in the window, and its light crosses the room.
          ctx.save();
          ctx.beginPath();
          ctx.rect(157, 103, 246, 236);
          ctx.clip();
          const sky = ctx.createLinearGradient(0, 96, 0, 346);
          sky.addColorStop(0, '#6EC1E4');
          sky.addColorStop(1, '#FFD59A');
          ctx.globalAlpha = k;
          ctx.fillStyle = sky;
          ctx.fillRect(150, 96, 260, 250);
          at(ctx, 280, mix(400, 226, out(t / 2.2)), {}, () => {
            rays(ctx, 260, { colour: 'rgb(255 240 190 / 0.55)', n: 12, rot: t * 0.25 });
            disc(ctx, 0, 0, 46, { fill: YOLK, width: 7 });
          });
          ctx.beginPath();
          ctx.moveTo(280, 96);
          ctx.lineTo(280, 346);
          ctx.moveTo(150, 221);
          ctx.lineTo(410, 221);
          ink(ctx, { stroke: '#7FB0BF', width: 12 });
          ctx.restore();
          const day = ctx.createRadialGradient(280, 220, 60, 280, 220, 1500);
          day.addColorStop(0, `rgb(255 224 150 / ${0.62 * k})`);
          day.addColorStop(0.5, `rgb(255 205 130 / ${0.36 * k})`);
          day.addColorStop(1, `rgb(255 190 120 / ${0.2 * k})`);
          ctx.fillStyle = day;
          ctx.fillRect(view.left, view.top, view.w, view.h);
        } else {
          ctx.fillStyle = `rgb(4 16 14 / ${0.5 * smooth(t / 0.9)})`;
          ctx.fillRect(view.left, view.top, view.w, view.h);
          ctx.save();
          mould.paint(ctx, t, view);
          ctx.restore();
          // Those who lost float above.
          others.forEach((character, i) => {
            const u = t - 0.8 - i * 0.12;
            if (u < 0) return;
            const x = 800 + (i - (others.length - 1) / 2) * Math.min(170, 1300 / others.length);
            at(ctx, x, 560 - 40 * elastic(u / 0.9, 1.2) + 12 * Math.sin(t * 1.8 + i * 1.7) + (i % 2 ? 46 : 0), { size: 0.66, alpha: 0.75 * smooth(u / 0.5) }, () => {
              ctx.translate(-100, -220);
              moments().ghost(ctx, FOODS[character], t + i, i % 2 ? 1 : -1);
            });
          });
        }
        if (isSaved) {
          others.forEach((character, i) => {
            const u = smooth((t - 0.5) / 0.6);
            at(ctx, 1520 - i * 120 + 200 * (1 - u), 872, { size: 0.74 }, () => {
              ctx.translate(-100, -220);
              drawPuppet(ctx, FOODS[character], gloom(FOODS[character], t - 0.8, { mould: 1 }));
            });
          });
        }
        const shift = isSaved && others.length ? -70 - 40 * others.length : 0;
        stars.forEach((character, i) => {
          const u = t - 0.35 - i * 0.09;
          if (u < 0) return;
          const food = FOODS[character];
          const x = 800 + shift + (i - (stars.length - 1) / 2) * gap;
          const come = elastic(u / 0.6, 1.5);
          const laugh = Math.abs(Math.sin(u * 9));
          const pose = isSaved
            ? joy(food, u + noise(seed + i) * 0.5)
            : { y: -10 * laugh, sy: 1 + 0.05 * laugh, sx: 1 - 0.03 * laugh, rot: 0.06 * Math.sin(u * 2.2), mould: 1, gape: 0.35 + 0.4 * laugh, brows: 3, look: [6 * Math.sin(u * 1.4), 0], arms: [{ x: -56, y: food.arms[2] - 8 - 10 * laugh, bend: 0.3 }, { x: 56, y: food.arms[2] - 8 - 10 * laugh, bend: 0.3 }] };
          at(ctx, x, mix(1240, isSaved ? 868 : 880, come), { size }, () => {
            ctx.translate(-100, -220);
            drawPuppet(ctx, food, pose);
          });
        });
      },
    });
    if (isSaved) {
      front.play(feast({ unit: () => 1.35, lasts, n: 70 }));
      cat.wake();
    } else {
      jolt({ size: 10, lasts: 0.7 });
      cat.startle();
    }
  }

  const redraw = () => {
    paintMarks(shown);
    cat.redraw();
  };
  addEventListener('resize', redraw);

  return {
    /** Plays one of idles.js now, for the page of maquettes/effets/. The next one drawn by lot waits its turn. */
    idle(name, how) {
      idleAt = performance.now() + between(IDLE_S) * 1000;
      idles.play(name, how);
    },
    cat,
    /** `cold` from 0 to 1, `loss`: how many are known to be gone. It shows the next time the kitchen is seen. */
    know: (now) => (marks = CHOSEN.marks ? now : { cold: 0, loss: 0 }),
    /** The kitchen is on the screen, with a round going on. `characters` play. */
    play({ characters, isNew }) {
      crew = characters;
      isPlaying = true;
      idleAt = performance.now() + between(IDLE_S) * 700;
      $('cat').hidden = !CHOSEN.cat;
      requestAnimationFrame(redraw);
      if (isNew && CHOSEN.life) goIn(characters);
      later(isNew ? 0 : 0.6, growMarks);
    },
    /** Another screen: what was going on in the kitchen stops. */
    leave() {
      isPlaying = false;
      for (const id of timers) clearTimeout(id);
      timers.clear();
      breaths = 0;
      back.stop();
      for (const id of ['light', 'door', 'shake']) front.stop(id);
    },
    /** Several times a second. `share`: how close the open door is to undoing a task, or null. */
    tick(share) {
      if (share !== null) warm = share;
      if (!isPlaying || !CHOSEN.life || isCalm() || document.hidden || performance.now() < idleAt) return;
      if (isDoorOpen || document.body.hasAttribute('data-dark') || back.has('light')) idleAt = performance.now() + 6000;
      else {
        idleAt = performance.now() + between(IDLE_S) * 1000;
        idles.next();
      }
    },
    /** `was` and `is` are null, 'light' or 'door'. `isLate`: we come in the middle, there is nothing to replay. */
    sabotage(was, is, isLate) {
      if (was === is) return;
      if (was === 'light') lightBack(is === null && !isLate);
      if (was === 'door') doorShuts(is === null && !isLate);
      if (is) idles.stop();
      if (is === 'light') lightOut(isLate);
      if (is === 'door') doorOpens(isLate);
    },
    /** The open door has undone a task: an icicle falls, and the display is upset. */
    undone() {
      if (!CHOSEN.door || isCalm()) return;
      $('display').animate([{ fill: '#FF8A7A', translate: '-6px 0' }, { translate: '6px 0' }, { translate: '-4px 0' }, { fill: '#8FE3FF', translate: '0' }], 700);
      const x = between([680, 920]);
      later(0.38, () => cat.startle(0.8));
      front.play({
        id: 'undone',
        lasts: 1.1,
        paint(ctx, t) {
          const u = t / 0.38;
          if (u < 1) return at(ctx, x, mix(SEAM + 30, 806, u * u), { rot: 0.1 }, () => shard(ctx, 46, { fill: FROST, seed: 4, width: 6 }));
          for (let i = 0; i < 10; i++) {
            const p = thrown(x, i, t - 0.38, { speed: 420, pull: 1500, from: -Math.PI, to: 0 });
            at(ctx, x + p.x, FLOOR + 6 + p.y, { rot: p.rot, alpha: 2.4 * (1.1 - t) }, () => shard(ctx, 18, { fill: i % 2 ? FROST : '#7CC3E6', seed: i, width: 5 }));
          }
        },
      });
    },
    puff,
    meeting({ kind, character }) {
      if (!CHOSEN.meeting) return;
      const words = { body: 'Alerte !', bell: 'Réunion !', night: 'C’est le matin !' }[kind];
      front.play(splash({ kind, character, words, unit: () => 1.5 }));
    },
    thud() {
      if (!CHOSEN.verdict || isCalm()) return;
      shake(front, [$('tv-notice-art')], { size: 14, turn: 1, lasts: 0.45, id: 'thud' });
      const seed = Math.random() * 30;
      front.play({
        id: 'dust',
        lasts: 0.8,
        paint(ctx, t) {
          for (let i = 0; i < 8; i++) {
            const side = i % 2 ? 1 : -1;
            const k = out(t / 0.8);
            at(ctx, 800 + side * (110 + (60 + 120 * noise(seed + i)) * k), 560 - 26 * k * noise(seed + i + 4), { size: 1.1 * puffed(t / 0.8) }, () => cloud(ctx, 40, { seed: i, fill: '#8FA3AD', width: 6 }));
          }
        },
      });
    },
    answer(isGood) {
      if (CHOSEN.verdict) front.play(answer({ isGood, unit: one, y: 0.42 }));
    },
    finale,
    clear() {
      front.stop();
      back.stop();
    },
  };
}
