import assert from 'node:assert/strict';
import test from 'node:test';
import { ROOMS, atRoom, nearestRoom, roomCentre } from '../shared/map.js';
import { createMemory } from '../shared/memory.js';
import { PHRASES, phrasesOf, tell } from '../shared/speech.js';

test('chaque phrase se dit, et chaque pièce se glisse dans une phrase', () => {
  const nameOf = (id) => ({ 7: 'Maki' })[id];
  const said = Object.keys(PHRASES).map((kind) => tell({ kind, player: 7, room: 'oeufs' }, nameOf));
  assert.deepEqual(said, [
    'Le corps était aux œufs.',
    'Quand ça a sonné, j’étais aux œufs.',
    'J’ai vu Maki aux œufs.',
    'J’ai été contaminé, et Maki était tout près.',
    'J’ai vu Maki attaquer !',
    'Je soupçonne Maki.',
    'Je fais confiance à Maki.',
    'Où étais-tu, Maki ?',
    'Je n’ai rien vu.',
  ]);
  assert.equal(tell({ kind: 'nothing' }, nameOf), 'Je n’ai rien vu.');
  assert.deepEqual(phrasesOf('classic'), Object.keys(PHRASES).filter((kind) => kind !== 'near'));
  assert.deepEqual(phrasesOf('contamination'), Object.keys(PHRASES).filter((kind) => kind !== 'body' && kind !== 'attack'));
  for (const id of Object.keys(ROOMS)) assert.match(atRoom(id), /^(au |aux |à l’)\p{L}/u, id);
});

test('dans un couloir, on dit la pièce la plus proche', () => {
  for (const id of Object.keys(ROOMS)) assert.equal(nearestRoom(roomCentre(id)), id);
  const { x, y, w } = ROOMS.plafonnier;
  assert.equal(nearestRoom({ x: x + w + 20, y: y + 100 }), 'plafonnier');
});

test('l’aide-mémoire garde le plus récent d’abord, et oublie après la réunion sauf une attaque vue', () => {
  const memory = createMemory();
  const at = (id, rest = {}) => ({ ...roomCentre(id), ...rest });
  const look = (me, others = [], lying = []) => memory.look({ me: at(me), others, lying });
  look('moteur', [at('moteur', { id: 2 }), at('moteur', { id: 3 })]);
  look('restes', [at('restes', { id: 2, attacking: true })], [at('restes', { character: 'maki' })]);
  look('moteur');
  assert.deepEqual(memory.rooms, ['moteur', 'restes']);
  assert.deepEqual(memory.met, [2, 3]);
  assert.deepEqual([memory.roomOf(2), memory.roomOf(3), memory.roomOf(9)], ['restes', 'moteur', undefined]);
  assert.equal(memory.bodyRoom('maki'), 'restes');

  memory.forget();
  assert.deepEqual([memory.rooms, memory.met, memory.bodyRoom('maki'), memory.attackers], [[], [], undefined, [2]]);
  memory.forget({ everything: true });
  assert.deepEqual(memory.attackers, []);
});
