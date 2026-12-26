import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { ROOMS } from '../shared/map.js';
import { PHRASES } from '../shared/speech.js';
import { PLACES } from '../shared/sabotage.js';
import { TASKS } from '../shared/tasks.js';

// The pages ask for /shared/… by address: here, that is a folder.
registerHooks({
  resolve: (name, context, next) => next(name.startsWith('/shared/') ? new URL(`..${name}`, import.meta.url).href : name, context),
});
const { ICONS } = await import('../public/icons.js');
const { EMBLEMS, SIGNS, spriteOf } = await import('../public/pictograms.js');
const { GAMES } = await import('../public/games.js');

test('tout ce qui se touche ou se dit a son dessin', async () => {
  assert.deepEqual(Object.keys(SIGNS), Object.keys(PHRASES));
  for (const [kind, { icon, word }] of Object.entries(SIGNS)) {
    assert.ok(kind === 'body' || ICONS[icon], kind);
    assert.ok(word.length <= 12, `${word} : trop long pour être lu par un enfant`);
  }
  assert.deepEqual(Object.keys(EMBLEMS).sort(), Object.keys(ROOMS).sort());
  assert.equal(new Set(Object.values(EMBLEMS)).size, Object.keys(ROOMS).length, 'deux pièces ne se confondent pas');
  const things = [...Object.values(EMBLEMS), ...Object.values(TASKS).flatMap(({ stops }) => stops.map((stop) => stop.at)), ...Object.keys(PLACES)];
  await Promise.all(things.map((id) => access(new URL(`../public/sprites/${spriteOf(id)}.svg`, import.meta.url))));
});

test('chaque mini-jeu a son geste', () => {
  const played = [...Object.keys(TASKS).filter((id) => id !== 'glacons'), 'ampoule'];
  assert.deepEqual(Object.keys(GAMES).sort(), played.sort());
});
