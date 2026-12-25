import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { DECOR, ROOMS } from '../shared/map.js';

// The pages ask for /shared/… by address: here, that is a folder.
registerHooks({
  resolve: (name, context, next) => next(name.startsWith('/shared/') ? new URL(`..${name}`, import.meta.url).href : name, context),
});
const { PIECES } = await import('../public/scenery/rooms.js');
const { OBJECTS } = await import('../public/scenery/objects.js');

test('chaque pièce de la carte a son décor, et chaque objet son dessin', () => {
  for (const [id, { name }] of Object.entries(ROOMS)) {
    const piece = PIECES[id];
    assert.ok(piece, `décor manquant : ${id}`);
    for (const part of ['floor', 'wall', 'props', 'front']) assert.equal(typeof piece[part], 'function', `${id} : ${part}`);
    for (const colour of ['dark', 'cap', 'slab', 'accent', 'floorTone', 'neon']) assert.match(piece[colour] ?? '', /^#[0-9A-F]{6}$/i, `${id} : ${colour}`);
    assert.ok(piece.lights.length, `${id} : lights`);
    assert.equal(piece.tape[2], name);
  }
  for (const { sprite } of DECOR) assert.equal(typeof OBJECTS[sprite], 'function', `dessin manquant : ${sprite}`);
});
