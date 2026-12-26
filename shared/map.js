// Same coordinates as the "La carte" plan. 20 units = 1 tile = one character's width.
export const TILE = 20;
export const WALL = 4;
export const CORRIDOR_WIDTH = 60;

export const ROOMS = {
  congelateur: { name: 'Le congélateur', x: 84, y: 220, w: 320, h: 200, color: '#BFE3F4' },
  plafonnier: { name: 'Le plafonnier', x: 544, y: 220, w: 340, h: 200, color: '#F8DB92' },
  condiments: { name: 'Les condiments', x: 1024, y: 220, w: 240, h: 200, color: '#F6C3B2' },
  ventilateur: { name: 'Le ventilateur', x: 84, y: 550, w: 260, h: 200, color: '#B4C4CC' },
  etagere: { name: 'L’étagère centrale', x: 464, y: 510, w: 440, h: 280, color: '#C6E2E9' },
  oeufs: { name: 'Les œufs', x: 1024, y: 530, w: 240, h: 240, color: '#E6D0A6' },
  moteur: { name: 'Le moteur', x: 84, y: 890, w: 280, h: 220, color: '#8799A3' },
  restes: { name: 'Les restes', x: 514, y: 890, w: 340, h: 180, color: '#F5C6D4' },
  bouteilles: { name: 'Les bouteilles', x: 1024, y: 990, w: 240, h: 360, color: '#B5DAC5' },
  bac: { name: 'Le bac à légumes', x: 464, y: 1170, w: 440, h: 180, color: '#BFDC9C' },
};

// [room, room, direction, centre line]
export const LINKS = [
  ['congelateur', 'plafonnier', 'h', 320],
  ['congelateur', 'ventilateur', 'v', 134],
  ['plafonnier', 'etagere', 'v', 684],
  ['plafonnier', 'condiments', 'h', 320],
  ['condiments', 'oeufs', 'v', 1144],
  ['oeufs', 'bouteilles', 'v', 1144],
  ['ventilateur', 'etagere', 'h', 650],
  ['etagere', 'oeufs', 'h', 650],
  ['etagere', 'restes', 'v', 684],
  ['ventilateur', 'moteur', 'v', 134],
  ['moteur', 'restes', 'h', 980],
  ['restes', 'bac', 'v', 684],
  ['bac', 'bouteilles', 'h', 1260],
];

export const CORRIDORS = LINKS.map(([a, b, dir, line]) => {
  const A = ROOMS[a];
  const B = ROOMS[b];
  const half = CORRIDOR_WIDTH / 2;
  return dir === 'h'
    ? { a, b, dir, line, x: A.x + A.w, y: line - half, w: B.x - A.x - A.w, h: CORRIDOR_WIDTH }
    : { a, b, dir, line, x: line - half, y: A.y + A.h, w: CORRIDOR_WIDTH, h: B.y - A.y - A.h };
});

// Drawn at (x, y, w, h); only the bottom `solid` units block the way, so that
// characters can walk behind the object. A `flat` one lies on the floor or hangs on a side wall.
// `id` tells apart two objects with the same drawing.
export const DECOR = [
  { sprite: 'glacons', x: 318, y: 338, w: 72, h: 66, solid: 30 },
  { sprite: 'grille', x: 296, y: 230, w: 88, h: 58, solid: 14 },
  { sprite: 'thermostat', x: 570, y: 338, w: 58, h: 66, solid: 20 },
  { sprite: 'ampoule', x: 806, y: 322, w: 64, h: 80, solid: 14 },
  { sprite: 'bocaux', x: 1160, y: 334, w: 90, h: 70, solid: 26 },
  { sprite: 'ventilateur', x: 250, y: 656, w: 78, h: 78, solid: 26 },
  { sprite: 'minuteur', x: 484, y: 696, w: 70, h: 78, solid: 30 },
  { sprite: 'perimes', x: 800, y: 526, w: 86, h: 72, solid: 24 },
  { sprite: 'oeufs', x: 1152, y: 684, w: 96, h: 70, solid: 28 },
  { sprite: 'moteur', x: 262, y: 1020, w: 88, h: 74, solid: 28 },
  { sprite: 'restes', x: 742, y: 984, w: 96, h: 72, solid: 26 },
  { sprite: 'joint', x: 1190, y: 1006, w: 56, h: 92, solid: 18 },
  { sprite: 'bouteilles', x: 1136, y: 1198, w: 116, h: 138, solid: 30 },
  { sprite: 'radis', x: 800, y: 1264, w: 76, h: 72, solid: 26 },
  { sprite: 'ecoulement', x: 520, y: 1262, w: 76, h: 50, flat: true },
  { id: 'haute', sprite: 'poignee', x: 1238, y: 246, w: 24, h: 72, flat: true },
  { id: 'basse', sprite: 'poignee', x: 1238, y: 1114, w: 24, h: 72, flat: true },
];

/** The middle of the base of an object, where it touches the floor, and its `top`. */
export function baseOf(id) {
  const d = DECOR.find((item) => (item.id ?? item.sprite) === id);
  return { x: d.x + d.w / 2, y: d.y + d.h - (d.flat ? d.h : d.solid) / 2, top: d.y };
}

export const BELL = baseOf('minuteur'); // the egg timer calls meetings

export const FROST = { x: 196, y: 306 }; // in the freezer: where one spends the night in a block of ice

export const WORLD = { x: 64, y: 200, w: 1250, h: 1170 };

const hub = ROOMS.etagere;
export const SPAWNS = Array.from({ length: 10 }, (_, i) => {
  const angle = (i / 10) * 2 * Math.PI;
  return {
    x: Math.round(hub.x + hub.w / 2 + 70 * Math.cos(angle)),
    y: Math.round(hub.y + 120 + 45 * Math.sin(angle)),
  };
});

const inside = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

export function placeName(x, y) {
  for (const room of Object.values(ROOMS)) if (inside(room, x, y)) return room.name;
  return 'Couloir';
}

/** « Étagère centrale » for « L’étagère centrale ». */
export function shortName(id) {
  const name = ROOMS[id].name.replace(/^(Le |Les |L’)/, '');
  return name[0].toUpperCase() + name.slice(1);
}

/** « au moteur », « aux restes », « à l’étagère centrale ». */
export const atRoom = (id) => ROOMS[id].name.replace(/^Le /, 'au ').replace(/^Les /, 'aux ').replace(/^L’/, 'à l’');

/** In a corridor, one says the closest room. */
export function nearestRoom({ x, y }) {
  const gap = ({ x: left, y: top, w, h }) => Math.hypot(Math.max(left - x, 0, x - left - w), Math.max(top - y, 0, y - top - h));
  return Object.keys(ROOMS).reduce((best, id) => (gap(ROOMS[id]) < gap(ROOMS[best]) ? id : best));
}

export const roomCentre = (id) => ({
  x: ROOMS[id].x + ROOMS[id].w / 2,
  y: ROOMS[id].y + ROOMS[id].h / 2,
});

/** Points to walk through, room centre to room centre, along the fewest rooms. */
export function route(from, to) {
  const previous = { [from]: null };
  const queue = [from];
  while (queue.length && !(to in previous)) {
    const room = queue.shift();
    for (const link of CORRIDORS) {
      const next = link.a === room ? link.b : link.b === room ? link.a : null;
      if (next && !(next in previous)) {
        previous[next] = { room, link };
        queue.push(next);
      }
    }
  }
  const points = [roomCentre(to)];
  for (let step = previous[to], room = to; step; room = step.room, step = previous[room]) {
    const { link } = step;
    const inset = 20;
    const start = link.dir === 'h' ? { x: link.x - inset, y: link.line } : { x: link.line, y: link.y - inset };
    const end =
      link.dir === 'h'
        ? { x: link.x + link.w + inset, y: link.line }
        : { x: link.line, y: link.y + link.h + inset };
    points.unshift(roomCentre(step.room), ...(link.a === step.room ? [start, end] : [end, start]));
  }
  return points;
}
