// The gestures of the tasks, and the one of the bulb. Each game draws itself in a 320 x 320 SVG and calls `done` once.
// It returns what it listens to: down, move and up receive a point {x, y}, frame the elapsed seconds.
const INK = '#10242E';
const YOLK = '#FFB703';
const COLD = '#3FA9D6';
const ICE = '#E9F8FE';
const RED = '#E63B30';
const C = 160; // centre

const add = (parent, markup) => {
  parent.insertAdjacentHTML('beforeend', markup);
  return parent.lastElementChild;
};
const between = (low, high) => low + Math.random() * (high - low);
const shuffle = (list) => {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
};
const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
const moveTo = (element, x, y) => element.setAttribute('transform', `translate(${x} ${y})`);
/** Degrees clockwise from the top, around the centre. */
const angleOf = ({ x, y }) => (Math.atan2(x - C, C - y) * 180) / Math.PI;
const turn = (from, to) => ((to - from + 540) % 360) - 180;
const polar = (angle, r) => {
  const a = (angle * Math.PI) / 180;
  return [C + r * Math.sin(a), C - r * Math.cos(a)];
};
const arc = (from, to, r) =>
  `M${polar(from, r).join(' ')} A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${polar(to, r).join(' ')}`;
const nearest = (things, p, reach) => {
  const [best] = things
    .map((thing) => ({ thing, distance: Math.hypot(thing.x - p.x, thing.y - p.y) }))
    .sort((a, b) => a.distance - b.distance);
  return best && best.distance <= reach ? best.thing : null;
};

function thermostat(svg, done) {
  const END = 130;
  const HALF = 13;
  const side = Math.random() < 0.5 ? -1 : 1;
  const zone = side * between(50, 105);
  let angle = -side * 110;
  let last = null;
  add(svg, `<path d="${arc(-END, END, 126)}" stroke="#fff" stroke-width="26"/>`);
  add(svg, `<path d="${arc(zone - HALF, zone + HALF, 126)}" stroke="${COLD}" stroke-width="26" stroke-linecap="butt"/>`);
  for (let a = -END; a <= END; a += 26) {
    const [[x1, y1], [x2, y2]] = [polar(a, 104), polar(a, 110)];
    add(svg, `<path d="M${x1} ${y1} L${x2} ${y2}" stroke-width="3"/>`);
  }
  const dial = add(
    svg,
    `<g><circle cx="160" cy="160" r="86" fill="#9DB4BE"/><circle cx="160" cy="160" r="66" fill="#DCE9EE"/><path d="M160 72 V118" stroke="${RED}" stroke-width="12"/></g>`,
  );
  const draw = () => dial.setAttribute('transform', `rotate(${angle} 160 160)`);
  draw();
  return {
    down: (p) => (last = angleOf(p)),
    move(p) {
      const now = angleOf(p);
      angle = clamp(angle + turn(last, now), -END, END);
      last = now;
      draw();
    },
    up: () => Math.abs(angle - zone) <= HALF && done(),
  };
}

function givre(svg, done) {
  const REACH = 38;
  const RUB = 80; // distance to rub over a patch before it is gone
  add(svg, `<rect x="14" y="14" width="292" height="292" rx="22" fill="#7C95A0"/>`);
  for (let i = 0; i < 7; i++) add(svg, `<path d="M${46 + i * 38} 36 V284" stroke="#29424E" stroke-width="12"/>`);
  const patches = [];
  for (let row = 0; row < 5; row++) {
    for (let column = 0; column < 5; column++) {
      const [x, y] = [48 + column * 56, 48 + row * 56];
      const [w, h] = [between(38, 46), between(38, 46)];
      const tint = (row + column) % 2 ? ICE : '#CFEFFB';
      const patch = add(svg, `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${tint}" stroke="none"/>`);
      patches.push({ x, y, patch, life: 1 });
    }
  }
  let last = null;
  return {
    down: (p) => (last = p),
    move(p) {
      const [dx, dy] = [p.x - last.x, p.y - last.y];
      const length = Math.hypot(dx, dy);
      if (!length) return;
      for (const spot of patches) {
        const k = clamp(((spot.x - last.x) * dx + (spot.y - last.y) * dy) / length ** 2, 0, 1);
        if (Math.hypot(last.x + dx * k - spot.x, last.y + dy * k - spot.y) > REACH) continue;
        spot.life = Math.max(0, spot.life - Math.min(length, 2 * REACH) / RUB);
        spot.patch.setAttribute('opacity', spot.life);
      }
      last = p;
      const left = patches.filter((spot) => spot.life > 0);
      if (left.length > 2) return;
      for (const spot of left) spot.patch.setAttribute('opacity', 0);
      done();
    },
  };
}

const JARS = [
  ['#E4572E', '<circle r="8"/>'],
  ['#F2B705', '<rect x="-7" y="-7" width="14" height="14"/>'],
  ['#5BA36B', '<path d="M0 -9 L9 7 H-9 Z"/>'],
  ['#8A5BB0', '<path d="M-8 -8 L8 8 M8 -8 L-8 8" stroke-width="6"/>'],
];
function bocaux(svg, done) {
  const slots = shuffle([0, 1, 2, 3]);
  const jars = shuffle([0, 1, 2, 3]).map((kind, i) => ({ kind, x: 46 + i * 76, y: 74, closed: false }));
  for (const { kind, x } of jars) {
    const [colour, symbol] = JARS[kind];
    add(
      svg,
      `<g transform="translate(${x} 0)"><rect x="-20" y="78" width="40" height="16" fill="#fff"/><rect x="-31" y="92" width="62" height="88" rx="14" fill="${colour}"/>
        <rect x="-20" y="116" width="40" height="38" rx="5" fill="#fff"/><g transform="translate(0 135)" fill="${INK}" stroke-width="2">${symbol}</g></g>`,
    );
  }
  const lids = slots.map((kind, i) => {
    const [colour, symbol] = JARS[kind];
    const lid = { kind, x: 46 + i * 76, y: 262, homeX: 46 + i * 76, homeY: 262, set: false };
    lid.shape = add(
      svg,
      `<g><rect x="-30" y="-18" width="60" height="36" rx="9" fill="${colour}"/><circle r="14" fill="#fff" stroke="none"/><g fill="${INK}" stroke-width="2">${symbol}</g></g>`,
    );
    moveTo(lid.shape, lid.x, lid.y);
    return lid;
  });
  let held = null;
  return {
    down(p) {
      held = nearest(lids.filter((l) => !l.set), p, 42);
      if (held) svg.append(held.shape); // above the others
    },
    move(p) {
      if (!held) return;
      Object.assign(held, p);
      moveTo(held.shape, p.x, p.y);
    },
    up() {
      if (!held) return;
      const lid = held;
      held = null;
      const jar = nearest(jars.map((j) => ({ ...j, y: 110 })), lid, 62);
      if (jar?.kind === lid.kind) Object.assign(lid, { x: jar.x, y: 72, set: true });
      else Object.assign(lid, { x: lid.homeX, y: lid.homeY });
      moveTo(lid.shape, lid.x, lid.y);
      if (lids.every((l) => l.set)) done();
    },
  };
}

function ventilateur(svg, done) {
  const GOAL = 1000;
  const SLOWS_IN = 2; // seconds
  add(svg, `<circle cx="160" cy="160" r="140" stroke="#fff" stroke-width="20"/>`);
  const gauge = add(
    svg,
    `<circle cx="160" cy="160" r="140" stroke="${COLD}" stroke-width="20" pathLength="100" stroke-dasharray="0 100" stroke-linecap="butt" transform="rotate(-90 160 160)"/>`,
  );
  add(svg, `<circle cx="160" cy="160" r="122" fill="#DCE9EE"/>`);
  const blade = '<path d="M160 160 C112 118 122 50 168 50 C212 54 196 126 160 160 Z" fill="#7C95A0"/>';
  const blades = add(svg, `<g>${[0, 120, 240].map((a) => `<g transform="rotate(${a} 160 160)">${blade}</g>`).join('')}</g>`);
  add(svg, `<circle cx="160" cy="160" r="17" fill="${INK}"/>`);
  let [energy, angle, last, way] = [0, 0, null, 1];
  return {
    down: (p) => (last = angleOf(p)),
    move(p) {
      const now = angleOf(p);
      const delta = turn(last, now);
      last = now;
      if (Math.hypot(p.x - C, p.y - C) < 20) return; // shaking at the centre is not turning
      way = delta < 0 ? -1 : 1;
      energy += Math.abs(delta);
    },
    frame(seconds) {
      energy *= Math.exp(-seconds / SLOWS_IN);
      angle += way * energy * seconds;
      blades.setAttribute('transform', `rotate(${angle} 160 160)`);
      gauge.setAttribute('stroke-dasharray', `${Math.min(100, (energy / GOAL) * 100)} 100`);
      if (energy >= GOAL) done();
    },
  };
}

const PRODUCTS = ['Yaourt', 'Jambon', 'Beurre', 'Salade', 'Crème', 'Saumon', 'Gruyère', 'Houmous', 'Compote', 'Ravioli'];
function perimes(svg, done) {
  const GOAL = 5;
  const today = Math.round(between(11, 19));
  add(svg, `<text x="160" y="30" font-size="22">Nous sommes le ${today} mai</text>`);
  for (const [x, colour, label] of [[8, '#49606B', 'Poubelle'], [212, COLD, 'Frigo']]) {
    add(svg, `<rect x="${x}" y="252" width="100" height="56" rx="14" fill="${colour}"/>`);
    add(svg, `<text x="${x + 50}" y="287" font-size="19" class="light">${label}</text>`);
  }
  const dots = Array.from({ length: GOAL }, (_, i) => add(svg, `<circle cx="${132 + i * 14}" cy="280" r="4.5" fill="#fff" stroke-width="2.5"/>`));
  const names = shuffle([...PRODUCTS]);
  let [sorted, card, startX] = [0, null, null];

  function deal() {
    const good = Math.random() < 0.5;
    const day = today + (good ? 1 : -1) * Math.ceil(between(0, 9));
    const name = names[0];
    names.push(names.shift());
    card = { good, x: 0 };
    card.shape = add(
      svg,
      `<g><rect x="74" y="56" width="172" height="172" rx="20" fill="#fff"/><path d="M74 104 V76 a20 20 0 0 1 20 -20 h132 a20 20 0 0 1 20 20 v28 z" fill="${YOLK}"/>
        <text x="160" y="89" font-size="24">${name}</text><text x="160" y="146" font-size="17" font-weight="500">à manger avant le</text><text x="160" y="190" font-size="34">${day} mai</text></g>`,
    );
  }
  function slide(x) {
    card.x = x;
    card.shape.setAttribute('transform', `translate(${x} 0) rotate(${x / 14} 160 300)`);
  }
  function sort(toFridge) {
    if (toFridge !== card.good) {
      slide(0);
      card.shape.classList.remove('wrong');
      card.shape.getBoundingClientRect(); // restarts the animation
      card.shape.classList.add('wrong');
      return;
    }
    dots[sorted++].setAttribute('fill', YOLK);
    card.shape.remove();
    if (sorted === GOAL) done();
    else deal();
  }
  deal();
  return {
    down: (p) => (startX = p.x),
    move: (p) => slide(p.x - startX),
    up(p) {
      if (Math.abs(card.x) > 55) sort(card.x > 0);
      else {
        slide(0);
        if (p.y > 245 && (p.x < 115 || p.x > 205)) sort(p.x > C); // or simply tap the right box
      }
    },
  };
}

function joint(svg, done) {
  const flip = Math.random() < 0.5 ? 'transform="translate(320 0) scale(-1 1)"' : '';
  const line = 'M44 44 H226 C296 44 296 124 226 124 H96 C24 124 24 204 96 204 H226 C292 204 280 276 224 276 H60';
  add(svg, `<path d="${line}" ${flip} stroke="${INK}" stroke-width="38"/>`);
  const track = add(svg, `<path d="${line}" ${flip} stroke="#9DB4BE" stroke-width="30"/>`);
  const total = track.getTotalLength();
  const count = Math.round(total / 5);
  const points = Array.from({ length: count + 1 }, (_, i) => {
    const { x, y } = track.getPointAtLength((i / count) * total);
    return { x: flip ? 320 - x : x, y };
  });
  const glue = add(svg, `<path d="${line}" ${flip} stroke="${YOLK}" stroke-width="16" stroke-dasharray="0 ${total + 20}"/>`);
  add(svg, `<circle cx="${points.at(-1).x}" cy="${points.at(-1).y}" r="11" fill="#fff"/>`);
  const tube = add(svg, `<circle r="21" fill="${RED}"/>`);
  let [at, holding, last] = [0, false, null];
  const draw = () => {
    moveTo(tube, points[at].x, points[at].y);
    glue.setAttribute('stroke-dasharray', `${(at / count) * total} ${total + 20}`);
  };
  draw();
  const gap = (p, i) => Math.hypot(points[i].x - p.x, points[i].y - p.y);
  function follow(p) {
    let best = at;
    for (let i = at + 1; i <= Math.min(count, at + 8); i++) if (gap(p, i) < gap(p, best)) best = i;
    at = best;
    if (gap(p, at) > 36) {
      holding = false; // off the line: back to the last quarter
      at = Math.floor(at / (count / 4)) * Math.floor(count / 4);
    }
  }
  return {
    down(p) {
      holding = gap(p, at) < 42;
      last = p;
    },
    move(p) {
      const steps = Math.ceil(Math.hypot(p.x - last.x, p.y - last.y) / 12);
      for (let i = 1; i <= steps && holding; i++) {
        follow({ x: last.x + ((p.x - last.x) * i) / steps, y: last.y + ((p.y - last.y) * i) / steps });
      }
      last = p;
      draw();
      if (at >= count - 1) done();
    },
    up: () => (holding = false),
  };
}

const CRUMBS = [
  '<path d="M-20 -6 C-16 -20 14 -20 20 -6 C24 6 8 18 -6 16 C-20 14 -24 4 -20 -6 Z" fill="#D9A35B"/>',
  '<circle r="16" fill="#7CC36A"/><path d="M-6 -6 q4 -5 9 -3" stroke="#fff" stroke-width="3"/>',
  '<rect x="-17" y="-13" width="34" height="26" rx="7" fill="#F28C28"/>',
  '<path d="M-18 12 L-4 -18 L20 8 Z" fill="#FFD54A"/>',
];
function ecoulement(svg, done) {
  const OUT = 122;
  add(svg, `<circle cx="160" cy="160" r="112" fill="#9DB4BE"/><circle cx="160" cy="160" r="94" fill="${INK}"/>`);
  add(svg, `<circle cx="160" cy="160" r="94" fill="#29424E"/>`);
  for (let i = 0; i < 6; i++) add(svg, `<circle cx="${polar(i * 60, 56)[0]}" cy="${polar(i * 60, 56)[1]}" r="13" fill="${INK}" stroke="none"/>`);
  const water = add(svg, `<circle cx="160" cy="160" r="92" fill="${COLD}" fill-opacity="0.75" stroke="none"/>`);
  const start = between(0, 60);
  const crumbs = Array.from({ length: 7 }, (_, i) => {
    const [x, y] = i ? polar(start + i * 60, between(54, 66)) : [C, C];
    const shape = add(svg, `<g><g transform="rotate(${between(0, 360)})">${CRUMBS[i % CRUMBS.length]}</g></g>`);
    moveTo(shape, x, y);
    return { x, y, shape };
  });
  let held = null;
  return {
    down(p) {
      held = nearest(crumbs, p, 34);
      if (held) svg.append(held.shape);
    },
    move(p) {
      if (!held) return;
      Object.assign(held, p);
      moveTo(held.shape, p.x, p.y);
      if (Math.hypot(p.x - C, p.y - C) < OUT) return;
      held.shape.remove();
      crumbs.splice(crumbs.indexOf(held), 1);
      held = null;
      water.setAttribute('r', 92 * (crumbs.length / 7));
      if (!crumbs.length) done();
    },
    up: () => (held = null),
  };
}

function ampoule(svg, done) {
  const SOCKET = { x: C, y: 118 }; // where the base of the bulb goes
  const TURNS = 620; // distance to rub to the right
  const bulb = (glass, wire) =>
    `<g><path d="M-18 -4 C-18 26 -50 36 -50 78 A50 46 0 0 0 50 78 C50 36 18 26 18 -4 Z" fill="${glass}"/><path d="M-10 4 L-16 58 L-6 48 L0 64 L6 48 L16 58 L10 4" stroke="${wire}" stroke-width="4"/><rect x="-22" y="-34" width="44" height="34" rx="6" fill="#9DB4BE"/><path d="M-22 -23 L22 -18 M-22 -12 L22 -7" stroke-width="3"/></g>`;
  add(svg, `<rect x="104" y="14" width="112" height="64" rx="14" fill="#7C95A0"/>`);
  const glow = add(svg, `<circle cx="${C}" cy="200" r="112" fill="${YOLK}" fill-opacity="0.5" stroke="none" opacity="0"/>`);
  const spare = { x: 262, y: 176, shape: add(svg, bulb('#FFF6D8', '#F08A1C')) };
  const dead = { ...SOCKET, shape: add(svg, bulb('#5E7580', INK)) };
  add(svg, `<path d="M124 78 H196 V96 H124 Z" fill="#7C95A0"/>`);
  let fitted = false;
  let held = null;
  let rubbed = 0;
  let last = null;
  const draw = (thing, turned = 0) =>
    thing.shape.setAttribute('transform', `translate(${thing.x} ${thing.y}) scale(${thing === spare && !fitted ? 0.78 : 1}) rotate(${turned})`);
  draw(dead);
  draw(spare);
  return {
    down(p) {
      last = p;
      if (!fitted) held = nearest([dead, spare].filter((b) => !b.gone).map((b) => ({ thing: b, x: b.x, y: b.y + 50 })), p, 74)?.thing ?? null;
      if (held === spare && !dead.gone) held = null; // the socket is taken
    },
    move(p) {
      if (fitted) {
        rubbed = Math.min(TURNS, rubbed + Math.max(0, p.x - last.x));
        last = p;
        spare.y = SOCKET.y + 26 * (1 - rubbed / TURNS);
        draw(spare, 5 * Math.sin(rubbed / 18));
        glow.setAttribute('opacity', (rubbed / TURNS) ** 3);
        if (rubbed >= TURNS) done();
        return;
      }
      if (!held) return;
      held.x += p.x - last.x;
      held.y += p.y - last.y;
      last = p;
      if (held === dead && Math.hypot(held.x - SOCKET.x, held.y - SOCKET.y) > 96) {
        held.shape.remove();
        held.gone = true;
        held = null;
        return;
      }
      if (held === spare && Math.hypot(held.x - SOCKET.x, held.y - SOCKET.y) < 46) {
        fitted = true;
        Object.assign(spare, { x: SOCKET.x, y: SOCKET.y + 26 });
      }
      draw(held);
    },
    up: () => (held = null),
  };
}

export const GAMES = {
  thermostat: { play: thermostat, hint: 'Tourne la molette jusqu’à la zone bleue, puis lâche.' },
  givre: { play: givre, hint: 'Frotte la grille pour enlever tout le givre.' },
  bocaux: { play: bocaux, hint: 'Glisse chaque couvercle sur le bocal de même symbole.' },
  ventilateur: { play: ventilateur, hint: 'Fais des cercles, de plus en plus vite.' },
  perimes: { play: perimes, hint: 'Périmé : à gauche. Encore bon : à droite.' },
  joint: { play: joint, hint: 'Suis le joint avec la colle, sans t’en écarter.' },
  ecoulement: { play: ecoulement, hint: 'Sors les miettes du tuyau, une à une.' },
  ampoule: { play: ampoule, hint: 'Retire l’ampoule grillée, mets la neuve, puis frotte vers la droite pour visser.' },
};
