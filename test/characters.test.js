import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { CHARACTERS } from '../shared/characters.js';
import { LOOK } from '../shared/rules.js';

// The pages ask for /shared/… by address: here, that is a folder.
registerHooks({
  resolve: (name, context, next) => next(name.startsWith('/shared/') ? new URL(`..${name}`, import.meta.url).href : name, context),
});

/** A canvas that only remembers what it was asked to draw, and refuses numbers that are not. */
function paper() {
  const strokes = [];
  const note = (name) => (...args) => {
    for (const value of args) if (typeof value === 'number') assert.ok(Number.isFinite(value), `${name}(${args})`);
    strokes.push(`${name} ${args}`);
  };
  const answers = { getTransform: () => ({ a: 1 }), isPointInPath: (x) => x > 60 && x < 140, canvas: { width: 0, height: 0 }, globalAlpha: 1, strokes };
  return new Proxy(answers, {
    get: (own, key) => own[key] ?? note(key),
    set(own, key, value) {
      own[key] = value;
      strokes.push(`${String(key)} ${value}`);
      return true;
    },
  });
}
globalThis.document = { createElement: () => ({ getContext: paper }) };
globalThis.Path2D = class {
  ellipse(...args) {
    paper().ellipse(...args);
  }
};

const { Actor } = await import('../public/characters/actor.js');
const { createCast } = await import('../public/characters/cast.js');
const { momentsOf } = await import('../public/characters/moments.js');
const { FOODS } = await import('../public/characters/puppet.js');

test('chaque style anime les dix personnages, à chaque moment du jeu', async () => {
  assert.deepEqual(Object.keys(FOODS), CHARACTERS.map(({ id }) => id));
  // The last two are kept for later: this is what keeps them working.
  for (const style of ['demarche', 'calme', 'gelatine', 'papier']) {
    const { default: germs } = await import(`../public/characters/contamination/${style}.js`);
    const moments = momentsOf(await import(`../public/characters/styles/${style}.js`), germs);
    for (const food of Object.values(FOODS)) {
      const draws = (what, draw) => {
        const ctx = paper();
        draw(ctx);
        assert.ok(ctx.strokes.length > 10, `${style}, ${food.id} : ${what}`);
      };
      const actor = new Actor(food.id, 4);
      for (let i = 0; i < 240; i++) {
        const isMoving = i % 120 < 60;
        actor.update(1 / 60, isMoving, isMoving ? 2 : 0, i < 90 ? 1 : -1);
        if (i % 7) continue;
        draws('courir', (ctx) => moments.live(ctx, actor));
        draws('porter le petit moisi', (ctx) => moments.live(ctx, actor, { marked: i / 60 }));
        draws('se découvrir contaminé', (ctx) => moments.live(ctx, actor, { learning: i / 60 }));
        draws('passer la nuit au frais', (ctx) => moments.frozen(ctx, actor));
      }
      let blank = 0;
      for (let t = 0; t < 4.5; t += 0.05) {
        if (t < 0.9) draws('attaquer', (ctx) => moments.strike(ctx, food, t, { gap: -150, rise: 60 }));
        draws('hanter', (ctx) => moments.ghost(ctx, food, t));
        draws('devenir moisi', (ctx) => moments.turn(ctx, food, t));
        draws('entrer au congélateur', (ctx) => moments.freeze(ctx, food, t));
        const [u, after] = [Math.min(1, t / 3), Math.max(0, t - 3)];
        const crossing = paper();
        moments.spread(crossing, food, FOODS.oeuf, { u, after, a: { x: 100, y: 220 }, b: { x: 320, y: 180 }, t });
        if (t > 0.5 && t < 2.5) assert.ok(crossing.strokes.length > 10, `${style}, ${food.id} : contaminer`);
        const [body, bin] = [paper(), paper()];
        moments.fall(body, food, t, { side: 1, gap: 150 });
        moments.bin(bin, food, t);
        if (!body.strokes.length) blank += 1;
      }
      assert.ok(blank < 10, `${style}, ${food.id} : la victime disparaît`); // swallowed, for a moment
      draws('gésir', (ctx) => moments.fall(ctx, food, 9));
    }
  }
});

const person = (id, more) => ({ id, character: CHARACTERS[id].id, x: 0, y: 0, facing: 1, moving: false, look: LOOK.normal, ...more });
const drawn = (draw) => {
  const ctx = paper();
  draw(ctx);
  return ctx.strokes.join('\n');
};

test('une victime tombe sous les yeux des témoins, mais on trouve un corps déjà refroidi', () => {
  const body = { id: 2, character: CHARACTERS[2].id, x: 0, y: 0 };
  const lying = (ctx, cast) => cast.drawBody(ctx, body);
  const later = (cast, now) => {
    for (let t = 1.1; t < now; t += 0.1) cast.update([], [body], t);
    return drawn((ctx) => lying(ctx, cast));
  };

  const witness = createCast();
  witness.update([person(2)], [], 1);
  assert.deepEqual(witness.update([person(2)], [body], 1.1), [], 'la victime n’est pas dessinée deux fois');
  const first = drawn((ctx) => lying(ctx, witness));
  const last = later(witness, 12);
  assert.notEqual(first, last);

  const passer = createCast();
  passer.update([], [], 1);
  passer.update([], [body], 1.1);
  assert.equal(drawn((ctx) => lying(ctx, passer)), last);

  // Seen earlier, somewhere else: that says nothing about when they fell.
  const late = createCast();
  late.update([person(2)], [], 0.2);
  late.update([], [], 0.8);
  late.update([], [body], 1.1);
  assert.equal(drawn((ctx) => lying(ctx, late)), last);
});

test('le tueur passe devant sa victime, et rien ne distingue un moisi le reste du temps', () => {
  const scene = (look, extra) => {
    const cast = createCast();
    const body = { id: 2, character: CHARACTERS[2].id, x: 30, y: 0 };
    for (let t = 1; t < 1.3; t += 0.05) {
      cast.update([person(1, { moving: true, x: t * 20, ...extra }), person(2, { x: 30 })], [], t);
    }
    const attacker = person(1, { look, ...extra });
    cast.update([attacker], look ? [body] : [], 1.35);
    cast.update([attacker], look ? [body] : [], 1.65);
    return { picture: drawn((ctx) => cast.draw(ctx, attacker)), depth: cast.depth(attacker) };
  };
  assert.equal(scene(LOOK.normal, { mould: true }).picture, scene(LOOK.normal, {}).picture);
  const attack = scene(LOOK.attacking);
  assert.notEqual(attack.picture, scene(LOOK.normal).picture);
  assert.ok(attack.depth > 0, 'devant sa victime');
});

test('dans la glace, on ne distingue pas un moisi, et seul l’écran de la source montre qui est contaminé', () => {
  const picture = (extra, also) => {
    const cast = createCast();
    const someone = person(1, extra);
    cast.update([someone], [], 1);
    return drawn((ctx) => cast.draw(ctx, someone, { also }));
  };
  const free = picture({});
  const inIce = picture({ look: LOOK.frozen });
  assert.notEqual(inIce, free);
  assert.equal(picture({ look: LOOK.frozen, mould: true }), inIce);
  assert.notEqual(picture({}, { marked: 2 }), free, 'l’appelant dit qui est contaminé, d’après ce que le serveur lui a confié');
});
