import assert from 'node:assert/strict';
import test from 'node:test';
import { CORRIDORS, ROOMS, roomCentre } from '../shared/map.js';
import { isWalkable } from '../shared/movement.js';
import { canSee, litArea } from '../shared/vision.js';

const hub = roomCentre('etagere');

test('on voit dans sa pièce mais pas à travers les murs', () => {
  assert.ok(canSee(hub, { x: hub.x + 150, y: hub.y - 90 }));
  assert.ok(!canSee(hub, roomCentre('moteur')));
  // Close as the crow flies, on either side of a wall.
  const wall = ROOMS.etagere.y;
  assert.ok(!canSee({ x: 560, y: wall + 14 }, { x: 560, y: ROOMS.plafonnier.y + ROOMS.plafonnier.h - 14 }));
});

test('on voit le long d’un couloir, dans les deux sens', () => {
  for (const c of CORRIDORS) {
    const [a, b] =
      c.dir === 'h'
        ? [{ x: c.x - 30, y: c.line }, { x: c.x + c.w + 30, y: c.line }]
        : [{ x: c.line, y: c.y - 30 }, { x: c.line, y: c.y + c.h + 30 }];
    assert.ok(canSee(a, b) && canSee(b, a), `${c.a} - ${c.b}`);
  }
});

test('la vision s’arrête à son rayon', () => {
  assert.ok(canSee(hub, { x: hub.x + 119, y: hub.y }, 120));
  assert.ok(!canSee(hub, { x: hub.x + 121, y: hub.y }, 120));
});

test('la zone éclairée dit la même chose que canSee', () => {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const point = () => {
    for (;;) {
      const p = { x: 64 + random() * 1250, y: 200 + random() * 1170 };
      if (isWalkable(p.x, p.y)) return p;
    }
  };
  const inPolygon = (points, { x, y }) => {
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [a, b] = [points[i], points[j]];
      if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
    }
    return inside;
  };
  let lit = 0;
  let differ = 0;
  for (let i = 0; i < 200; i++) {
    const from = point();
    const area = litArea(from, 120);
    for (let j = 0; j < 200; j++) {
      const angle = random() * 7;
      const to = { x: from.x + Math.cos(angle) * random() * 125, y: from.y + Math.sin(angle) * random() * 125 };
      if (!isWalkable(to.x, to.y)) continue;
      const seen = canSee(from, to, 120);
      lit += seen;
      differ += seen !== inPolygon(area, to);
    }
  }
  assert.ok(lit > 5000);
  // The disc is drawn with 64 sides: a few points at its very edge may differ.
  assert.ok(differ / lit < 0.005, `${differ} écarts pour ${lit} points vus`);
});
