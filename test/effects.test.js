import assert from 'node:assert/strict';
import test from 'node:test';
import { breakGlass } from '../public/effects/glass.js';
import { createBag, createIdles } from '../public/effects/idles.js';
import { KITCHEN } from '../public/sounds/kitchen.js';

test('l’ampoule se casse en vrais morceaux, les mêmes pour un même tirage', () => {
  const area = (points) => Math.abs(points.reduce((sum, [x, y], i) => sum + x * points[(i + 1) % points.length][1] - points[(i + 1) % points.length][0] * y, 0) / 2);
  for (const seed of [1, 7, 42.5]) {
    const { cracks, pieces } = breakGlass(seed);
    assert.ok(cracks.length > 0);
    assert.ok(pieces.length >= 12, `${pieces.length} morceaux`);
    for (const { points } of pieces) {
      assert.ok(points.length >= 3 && points.flat().every(Number.isFinite), 'un morceau a une forme');
      assert.ok(area(points) > 0, 'et une surface');
    }
    assert.deepEqual(breakGlass(seed).pieces.map(({ points }) => points), pieces.map(({ points }) => points));
  }
});

test('la cuisine fait tous ses tours avant d’en refaire un, et jamais deux fois le même de suite', () => {
  const tricks = ['a', 'b', 'c'];
  const draw = createBag(tricks);
  let before = null;
  for (let round = 0; round < 200; round++) {
    const seen = tricks.map(() => {
      const trick = draw();
      assert.notEqual(trick, before);
      return (before = trick);
    });
    assert.deepEqual(seen.sort(), tricks);
  }
  const alone = createBag(['a']);
  assert.deepEqual([alone(), alone()], ['a', 'a']);
});

test('la cuisine sait tout faire, se dessine du début à la fin et se remet en place', (t) => {
  const nodes = {};
  const node = (id) => (nodes[id] ??= { id, style: {} });
  // A sheet that only checks what it is asked to draw.
  const pen = new Proxy({}, {
    get: (_, name) => (...values) => {
      for (const value of values) if (typeof value === 'number') assert.ok(Number.isFinite(value), `${String(name)}(${values})`);
      return { addColorStop() {} };
    },
    set: () => true,
  });
  Object.assign(globalThis, { document: { getElementById: node }, Path2D: function Path2D() { return pen; } });
  t.after(() => ['document', 'Path2D'].forEach((name) => delete globalThis[name]));
  const heard = [];
  const drawn = [];
  const stage = {
    play({ id, lasts, paint, end }) {
      drawn.push(id);
      for (let at = 0; at < lasts; at += 0.05) paint(pen, at, { left: 0, top: 0, w: 1600, h: 900 });
      end?.();
    },
  };
  const moved = [];
  const idles = createIdles({
    stage, cat: { peek() {}, startle() {} }, later: (_, act) => act(), rattle() {}, carry: (x, y) => moved.push([x, y]), onNoise: (id) => heard.push(id), crew: () => ['tomate', 'fromage'], isDoorOpen: () => false,
  });
  for (let i = 0; i < 300; i++) idles.next();
  assert.deepEqual([...new Set(heard)].sort(), Object.keys(KITCHEN).sort(), 'tout finit par arriver');
  const share = heard.filter((id) => id === 'grince').length / 300;
  assert.ok(share > 0.35 && share < 0.65, `quelqu’un regarde une fois sur deux : ${share}`);
  assert.ok(drawn.includes('star') && drawn.includes('drip') && drawn.includes('kettle'));
  assert.ok(moved.flat().every(Number.isFinite));
  assert.deepEqual(moved.at(-1), [0, 0], 'le frigo revient à sa place');
  for (const { id, style } of Object.values(nodes)) assert.ok(Object.values(style).every((value) => value === ''), `${id} : ${JSON.stringify(style)}`);
});
