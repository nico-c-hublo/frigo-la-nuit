import assert from 'node:assert/strict';
import test from 'node:test';
import { LINKS, ROOMS, SPAWNS, roomCentre, route } from '../shared/map.js';
import { SPEED, TICK_RATE, isWalkable, step } from '../shared/movement.js';
import { WORK_RANGE } from '../shared/rules.js';
import { TASKS } from '../shared/tasks.js';
import { canSee } from '../shared/vision.js';

/** Walks a list of points like a player would; returns the time taken in seconds. */
function walk(points) {
  let position = points[0];
  let ticks = 0;
  for (const target of points.slice(1)) {
    for (;;) {
      const dx = target.x - position.x;
      const dy = target.y - position.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      if (distance < 3) break;
      const push = Math.min(100, distance * 40);
      const next = step(position, (dx / distance) * push, (dy / distance) * push);
      assert.ok(++ticks < 3000, `bloqué en ${position.x},${position.y} vers ${target.x},${target.y}`);
      position = next;
    }
  }
  return ticks / TICK_RATE;
}

test('on peut marcher de chaque pièce à toutes les autres', () => {
  for (const a of Object.keys(ROOMS)) for (const b of Object.keys(ROOMS)) if (a !== b) walk(route(a, b));
});

test('les temps de trajet restent ceux du plan', () => {
  for (const [a, b] of LINKS) {
    const seconds = walk(route(a, b));
    assert.ok(seconds > 1.5 && seconds < 5, `${a} -> ${b} : ${seconds.toFixed(1)} s`);
  }
  const longest = walk(route('congelateur', 'bouteilles'));
  assert.ok(longest > 11 && longest < 15, `congélateur -> bouteilles : ${longest.toFixed(1)} s`);
});

test('on ne traverse jamais un mur, même en poussant au hasard', () => {
  let seed = 42;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const spawn of SPAWNS) {
    let position = spawn;
    let x = 0;
    let y = 0;
    for (let i = 0; i < 5000; i++) {
      if (i % 25 === 0) [x, y] = [random() * 200 - 100, random() * 200 - 100];
      position = step(position, x, y);
      assert.ok(isWalkable(position.x, position.y));
    }
  }
});

test('la diagonale et les valeurs aberrantes ne font pas aller plus vite', () => {
  const start = roomCentre('etagere');
  for (const [x, y] of [[100, 100], [1e9, 1e9], [Infinity, 100], [NaN, 100], ['100', 100]]) {
    const end = step(start, x, y);
    const moved = Math.sqrt((end.x - start.x) ** 2 + (end.y - start.y) ** 2);
    assert.ok(moved <= SPEED / TICK_RATE + 1e-9, `${x},${y} : ${moved}`);
  }
});

test('on glisse le long d’un mur au lieu de s’y coller', () => {
  const room = ROOMS.etagere;
  let position = { x: room.x + 60, y: room.y + 14 };
  const startX = position.x;
  for (let i = 0; i < 10; i++) position = step(position, 100, -100);
  assert.ok(position.x > startX + 20);
});

test('chaque mission est dans sa pièce, et on l’atteint en marchant tout droit depuis le centre', () => {
  for (const [id, { stops }] of Object.entries(TASKS)) {
    for (const stop of stops) {
      const room = ROOMS[stop.room];
      assert.ok(stop.x > room.x && stop.x < room.x + room.w && stop.y > room.y && stop.y < room.y + room.h, id);
      let position = roomCentre(stop.room);
      for (let i = 0; Math.hypot(stop.x - position.x, stop.y - position.y) > WORK_RANGE - 5; i++) {
        assert.ok(i < 200, `${id} : bloqué en ${position.x},${position.y}`);
        const distance = Math.hypot(stop.x - position.x, stop.y - position.y);
        position = step(position, ((stop.x - position.x) / distance) * 100, ((stop.y - position.y) / distance) * 100);
      }
      assert.ok(canSee(position, stop, WORK_RANGE), id);
    }
  }
});

test('on peut livrer les glaçons avant qu’ils fondent, par les deux chemins', () => {
  const seconds = (...rooms) => rooms.slice(1).reduce((sum, to, i) => sum + walk(route(rooms[i], to)), 0);
  assert.ok(seconds('congelateur', 'ventilateur', 'moteur') < 13);
  assert.ok(seconds('congelateur', 'plafonnier', 'etagere', 'restes', 'moteur') < 20);
});
