import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { KICKS_S, SHIVERS_S } from '../public/effects/timing.js';
import { CHOSEN } from '../public/sounds/chosen.js';
import { KENNEY } from '../public/sounds/cues.js';
import { KITCHEN } from '../public/sounds/kitchen.js';
import { SYNTH } from '../public/sounds/synth.js';
import { createEars } from '../public/tv/ears.js';
import { createWorld } from '../tools/bench/world.js';

/** Ears whose sounds are written down: `heard` is a list of ids, « -id » when one is cut. */
function listen() {
  const heard = [];
  return { heard, ears: createEars({ play: (id) => heard.push(id), hush: (id) => heard.push(`-${id}`) }) };
}
const copy = (value) => JSON.parse(JSON.stringify(value));

/** Bots play one round. At each tick the ears get what the TV gets; `onTick` what they have just heard. */
function playRound({ count = 7, seed = 3, onTick = () => {} }) {
  const { heard, ears } = listen();
  const events = [];
  let recent = [];
  let winner = null;
  const { game, step } = createWorld({
    count,
    seed,
    onEvent(kind, data) {
      events.push(kind);
      recent.push(kind);
      if (kind === 'end') winner = data.winner;
    },
    onTick() {
      const from = heard.length;
      const now = copy(game.overview());
      ears.overview(now);
      onTick({ sounds: heard.slice(from), events: recent, now });
      recent = [];
    },
  });
  for (let i = 0; i < 60 * 60 * 30 && !winner; i++) step();
  for (let i = 0; i < 10; i++) step(); // the time for the TV to be told
  assert.ok(winner, 'la partie se termine');
  return { heard, events, winner };
}

test('chaque moment a un son choisi, et ce son existe', () => {
  const moments = Object.keys(CHOSEN).sort();
  assert.deepEqual(Object.keys(SYNTH).sort(), moments);
  assert.deepEqual(Object.keys(KENNEY).sort(), moments);
  for (const family of Object.values(CHOSEN)) assert.ok(['calcule', 'kenney'].includes(family), family);
  for (const [name] of Object.values(KENNEY).flat()) {
    assert.ok(existsSync(new URL(`../public/sounds/kenney/${name}.mp3`, import.meta.url)), name);
  }
});

test('un son ne trahit personne : il ne sort que si ce que tout le monde sait a changé', () => {
  let secrets = 0;
  for (const seed of [1, 2, 3, 4]) {
    let before = '';
    playRound({
      seed,
      count: 5 + seed,
      onTick({ sounds, events, now }) {
        const known = JSON.stringify([now.phase, now.sabotage?.kind]);
        if (known === before) assert.deepEqual(sounds, [], `après ${events}`);
        if (known === before && events.includes('kill')) secrets += 1;
        before = known;
      },
    });
  }
  assert.ok(secrets > 3, `des éliminations ont eu lieu en silence (${secrets})`);
});

test('une partie s’entend du début à la fin, une fois chaque chose', () => {
  const all = new Set();
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const { heard, events, winner } = playRound({ seed, count: 8 });
    const count = (list, ...ids) => list.filter((id) => ids.includes(id)).length;
    assert.equal(heard[0], 'debut');
    assert.equal(count(heard, 'debut'), 1);
    assert.equal(count(heard, 'corps'), count(events, 'report'));
    assert.equal(count(heard, 'minuteur'), count(events, 'bell'));
    assert.equal(count(heard, 'porte', 'lumiere'), count(events, 'sabotage'));
    assert.equal(count(heard, 'repare'), count(events, 'repaired', 'shut'));
    assert.equal(count(heard, 'sauve', 'perdu'), 1);
    assert.equal(count(heard, winner === 'mould' ? 'perdu' : 'sauve'), 1);
    assert.equal(count(heard, 'ambiance') - count(heard, '-ambiance'), 0, 'le ronron s’arrête avec la partie');
    heard.forEach((id) => all.add(id));
  }
  for (const id of ['corps', 'porte', 'lumiere', 'repare']) assert.ok(all.has(id), `${id} jamais entendu`);
});

test('une télé branchée en cours de route ne rejoue pas ce qui s’est passé', () => {
  const door = { kind: 'door', held: [], warms: 20_000 };
  const cases = [
    [{ phase: 'play', sabotage: door }, ['ambiance']],
    [{ phase: 'play', sabotage: { kind: 'light', held: [] } }, []],
    [{ phase: 'meeting', sabotage: null, meeting: { body: { name: 'Brie' } } }, []],
    [{ phase: 'over', sabotage: null, result: { winner: 'mould' } }, []],
  ];
  for (const [overview, expected] of cases) {
    const { heard, ears } = listen();
    ears.roster({ phase: overview.phase, players: [{ id: 1 }, { id: 2 }] });
    ears.overview(overview);
    assert.deepEqual(heard, expected, overview.phase);
  }
});

test('la lumière coupe le ronron, et la réparation le ramène', () => {
  const { heard, ears } = listen();
  const play = (sabotage) => ears.overview({ phase: 'play', sabotage });
  ears.overview({ phase: 'lobby', sabotage: null });
  play(null);
  play({ kind: 'light', held: [] });
  play({ kind: 'light', held: ['ampoule'] });
  play(null);
  assert.deepEqual(heard, ['debut', 'ambiance', 'lumiere', '-ambiance', 'repare', 'ambiance']);
});

test('les décomptes partent une fois, et se taisent si le danger est écarté', () => {
  const { heard, ears } = listen();
  ears.overview({ phase: 'play', sabotage: { kind: 'door', held: [] } });
  heard.length = 0;
  for (let warms = 5000; warms > 1000; warms -= 200) ears.tick({ warms, left: null });
  assert.deepEqual(heard, ['presse']);
  ears.tick({ warms: null, left: null });
  assert.deepEqual(heard, ['presse', '-presse'], 'la porte est fermée à temps');

  ears.overview({ phase: 'meeting', sabotage: null, meeting: { body: null } });
  heard.length = 0;
  for (let left = 6000; left > 2000; left -= 200) ears.tick({ warms: null, left });
  ears.overview({ phase: 'verdict', sabotage: null, meeting: {} });
  ears.tick({ warms: null, left: null });
  assert.deepEqual(heard, ['tictac', '-tictac'], 'tout le monde a voté');

  // Plugged in too late for the countdown to end on time: better nothing.
  const late = listen();
  late.ears.overview({ phase: 'meeting', sabotage: null, meeting: { body: null } });
  late.ears.tick({ warms: null, left: 2000 });
  assert.deepEqual(late.heard, []);
});

test('un joueur qui entre s’entend, pas celui qui part ni ceux déjà là', () => {
  const { heard, ears } = listen();
  const roster = (...ids) => ears.roster({ phase: 'lobby', players: ids.map((id) => ({ id })) });
  roster(1, 2);
  assert.deepEqual(heard, []);
  roster(1, 2, 3);
  roster(2, 3);
  roster(2, 3);
  assert.deepEqual(heard, ['arrivee']);
  ears.forget();
  roster(2, 3, 4);
  assert.deepEqual(heard, ['arrivee'], 'après une coupure, on repart de zéro');
});

test('une coupure fait taire le ronron, qui revient avec la connexion', () => {
  const { heard, ears } = listen();
  const playing = { phase: 'play', sabotage: null };
  ears.overview(playing);
  ears.forget();
  ears.forget();
  ears.overview(playing);
  assert.deepEqual(heard, ['ambiance', '-ambiance', 'ambiance']);
});

test('le verdict dit ce que l’écran montre', () => {
  const verdict = (it) => {
    const { heard, ears } = listen();
    ears.verdict(it);
    return heard;
  };
  assert.deepEqual(verdict({ ejected: null, wasMould: null }), ['personne']);
  assert.deepEqual(verdict({ ejected: 3, wasMould: true }), ['poubelle', 'moisi']);
  assert.deepEqual(verdict({ ejected: 3, wasMould: false }), ['poubelle', 'sain']);
});

const CALM = { t: 'overview', phase: 'lobby', left: 0, mode: 'classic', moulds: 0, unseen: false, sabotage: null };

test('le moteur qui tousse ou qui cale coupe le ronron, qui repart avec lui, et jamais tout seul', () => {
  const heard = [];
  const ears = createEars({ play: (id, { after = 0 } = {}) => heard.push([id, after]), hush: (id) => heard.push([`-${id}`, 0]) });
  ears.kitchen('tousse');
  assert.deepEqual(heard, [['tousse', 0]], 'pas de ronron : rien à relancer');

  ears.overview(CALM);
  ears.overview({ ...CALM, phase: 'play', moulds: 1 });
  for (const [id, restarts] of [['tousse', SHIVERS_S[1]], ['cale', KICKS_S[1]], ['hoquet', null], ['choc', null]]) {
    heard.length = 0;
    ears.kitchen(id);
    assert.deepEqual(heard, [[id, 0], ...(restarts ? [['ambiance', restarts]] : [])]);
  }
});

test('la cuisine se tait dès qu’il se passe quelque chose', () => {
  const { heard, ears } = listen();
  const play = { ...CALM, phase: 'play', moulds: 1 };
  ears.overview(CALM);
  ears.overview(play);
  ears.kitchen('bouilloire');
  heard.length = 0;
  ears.overview({ ...play });
  assert.deepEqual(heard, [], 'rien de neuf : elle continue');
  ears.overview({ ...play, sabotage: { kind: 'door' } });
  assert.deepEqual(heard, ['-bouilloire', 'porte']);
});

test('chaque bruit de la cuisine a son image, et chaque image son bruit', () => {
  const drawn = readFileSync(new URL('../public/effects/idles.js', import.meta.url), 'utf8');
  assert.deepEqual([...drawn.matchAll(/onNoise\('(\w+)'\)/g)].map(([, id]) => id).sort(), Object.keys(KITCHEN).sort());
  assert.deepEqual(Object.keys(KITCHEN).filter((id) => id in SYNTH), [], 'un nom ne sert qu’une fois');
});
