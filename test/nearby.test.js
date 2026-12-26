import assert from 'node:assert/strict';
import test from 'node:test';
import { roomCentre, TILE } from '../shared/map.js';
import { findPerson, findThing, repairsLeft, tasksLeft } from '../shared/nearby.js';
import { LOOK, VISION } from '../shared/rules.js';
import { PLACES } from '../shared/sabotage.js';
import { ICE, TASKS } from '../shared/tasks.js';

const me = roomCentre('oeufs');
const at = (id, dx, dy = 0, look = LOOK.normal) => ({ id, x: me.x + dx, y: me.y + dy, look });
const PLAY = { phase: 'play', mode: 'classic', ghost: false, mould: false, mates: [], marked: [], unseen: false, sabotage: null, readyAt: 0, tasks: [], iceUntil: 0 };
const person = (status, players, bodies = []) => findPerson({ me, status: { ...PLAY, ...status }, players, bodies, now: 1000 });
const HUNTS = { mould: true, mates: [9] };

test('le bouton des joueurs : coucou au plus proche, rien si personne n’est là', () => {
  assert.equal(person({}, []), null);
  assert.equal(person({}, [at(2, 90)]), null, 'trop loin');
  assert.deepEqual(person({}, [at(2, 35), at(3, -20)]), { does: 'wave', id: 3, watchers: [] });
  assert.equal(person({ phase: 'lobby' }, [at(2, 30)]).does, 'wave', 'on s’entraîne au salon');
  assert.equal(person({ phase: 'meeting' }, [at(2, 30)]), null);
});

test('un corps à côté : tout le monde peut donner l’alerte, sauf les fantômes', () => {
  const body = [{ id: 7, x: me.x + 40, y: me.y }];
  assert.deepEqual(person({}, [at(2, 20)], body), { does: 'alarm', id: 7, watchers: [] });
  assert.equal(person({ ...HUNTS, readyAt: 5000 }, [at(2, 20)], body).does, 'alarm', 'le moisi aussi');
  assert.equal(person({ ghost: true }, [at(2, 20, 0, LOOK.ghost)], body).does, 'wave');
  assert.equal(person({ ghost: true }, [at(2, 20)], body), null, 'un vivant ne verrait pas ce coucou');
  assert.equal(person({}, [at(2, 20, 0, LOOK.ghost)]), null);
});

test('un moisi prêt et sans témoin élimine ; sinon il fait coucou comme les autres', () => {
  assert.deepEqual(person(HUNTS, [at(2, 30)]), { does: 'bite', id: 2, watchers: [] });
  assert.equal(person({ ...HUNTS, readyAt: 5000 }, [at(2, 30)]).does, 'wave', 'son attaque se recharge');
  assert.equal(person(HUNTS, [at(9, 30)]).does, 'wave', 'son complice');
  assert.equal(person(HUNTS, [at(9, 10), at(2, 35)]).id, 2, 'le complice ne cache pas la cible');
  assert.deepEqual(person(HUNTS, [at(2, 30), at(9, -30)]).watchers, [], 'un complice n’est pas un témoin');
});

test('juste après une attaque, le bouton se repose : un double appui ne donne pas l’alerte sur sa propre victime', () => {
  const victim = [{ id: 7, x: me.x + 20, y: me.y }];
  const after = { ...HUNTS, readyAt: 21_000, restUntil: 1500 };
  assert.equal(person(after, [at(2, 30)], victim), null);
  assert.equal(person({ ...after, restUntil: 1000 }, [], victim).does, 'alarm', 'ensuite, le moisi peut se couvrir');
});

test('devant témoin, le moisi est prévenu ; avec la règle « sans témoin », il ne peut que saluer', () => {
  const crowd = [at(2, 30), at(3, -60)];
  assert.deepEqual(person(HUNTS, crowd), { does: 'bite', id: 2, watchers: [3] });
  assert.deepEqual(person({ ...HUNTS, unseen: true }, crowd), { does: 'wave', id: 2, watchers: [3] });
  const dark = { sabotage: { kind: 'light', held: [] } };
  const far = [at(2, 30), at(3, -(VISION.dark + TILE))];
  assert.equal(person({ ...HUNTS, unseen: true }, far).does, 'wave');
  assert.equal(person({ ...HUNTS, unseen: true, ...dark }, far).does, 'bite', 'dans le noir, on voit moins loin');
});

test('le bouton des objets : la réparation d’abord, puis ce qui est le plus près', () => {
  const thermostat = TASKS.thermostat.stops[0];
  const here = { x: PLACES.ampoule.x, y: PLACES.ampoule.y + 20 };
  const status = { ...PLAY, tasks: [['thermostat', false], ['bocaux', true]], bell: { left: 1, wait: 0 } };
  assert.equal(findThing({ x: thermostat.x, y: thermostat.y + 20 }, status).id, 'thermostat');
  assert.equal(findThing(here, status), null, 'l’ampoule n’est pas grillée');
  const broken = { ...status, sabotage: { kind: 'light', held: [] } };
  assert.equal(findThing(here, broken).id, 'ampoule');
  assert.equal(findThing(here, { ...broken, ghost: true }), null, 'un fantôme ne répare pas');
  assert.equal(findThing(here, { ...broken, phase: 'meeting' }), null);
});

test('ce qui reste à faire : les glaçons vont ensuite au moteur, une poignée tenue se voit', () => {
  const tasks = [[ICE, false], ['givre', true]];
  assert.deepEqual(tasksLeft({ tasks, iceUntil: 0 }).map((t) => t.at), ['glacons']);
  assert.deepEqual(tasksLeft({ tasks, iceUntil: 5000 }).map((t) => t.at), ['moteur']);
  const sabotage = { kind: 'door', held: ['haute'] };
  assert.deepEqual(repairsLeft({ sabotage, ghost: false }).map((p) => [p.id, p.held]), [['haute', true], ['basse', false]]);
  assert.deepEqual(repairsLeft({ sabotage, ghost: true }), []);
});
