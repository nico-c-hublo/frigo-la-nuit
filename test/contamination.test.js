import assert from 'node:assert/strict';
import test from 'node:test';
import { Film } from '../film.js';
import { Game } from '../game.js';
import { BELL, FROST, roomCentre, TILE } from '../shared/map.js';
import { findPerson, findThing, tasksLeft } from '../shared/nearby.js';
import { COLD_SHARE, CONTACT_MS, KILL_RANGE, LEARN_MS, LOOK, MEETING_MS, NIGHTS, NIGHT_MS, SPREAD_COOLDOWN_MS, TASKS_EACH, TURNED_COOLDOWN_MS, VERDICT_MS } from '../shared/rules.js';
import { TASKS } from '../shared/tasks.js';
import { canSee } from '../shared/vision.js';
import { createReel } from '../public/tv/reel.js';
import { playRounds } from '../tools/bench/play.js';
import { createWorld } from '../tools/bench/world.js';

const FOODS = ['carotte', 'oeuf', 'lait', 'tomate', 'fromage'];
const SECOND = 1000;

/** A round with five players, `source` being the first one. `wait` lets time go by, tick after tick. */
function night({ random = () => 0, mouldNames } = {}) {
  const world = { time: 0, events: [] };
  const game = new Game({ now: () => world.time, random, mouldNames, onEvent: (kind, data) => world.events.push({ kind, at: world.time, ...data }) });
  const players = FOODS.map((character) => {
    const inbox = [];
    const player = game.join({ character, name: character }, (message) => inbox.push(structuredClone(message)));
    return Object.assign(player, { inbox });
  });
  game.setMode(null, 'contamination');
  for (const p of players) p.ready = true;
  game.start();
  const source = players.find((p) => p.mould);
  const others = players.filter((p) => p !== source);
  // Everyone in a room of their own, unless told otherwise.
  const rooms = ['oeufs', 'moteur', 'bac', 'condiments', 'bouteilles'];
  const scatter = () => players.forEach((p, i) => (p.position = { ...roomCentre(rooms[i]) }));
  const wait = (ms) => {
    for (const end = world.time + ms; world.time < end; ) {
      world.time += 50;
      game.tick();
    }
  };
  scatter();
  const next = (player, target) => (player.position = { x: target.position.x + 20, y: target.position.y });
  const until = (phase) => {
    for (let i = 0; i < 4000 && game.phase !== phase; i++) wait(50);
    assert.equal(game.phase, phase);
  };
  return {
    ...world, game, players, source, others, wait, next, until, scatter,
    get time() { return world.time; },
    kinds: (kind) => world.events.filter((e) => e.kind === kind),
    statusOf: (player) => player.inbox.findLast((m) => m.t === 'status'),
    /** Two of them side by side until it is done, then apart again. */
    contaminate(target) {
      wait(Math.max(0, source.readyAt - world.time) + 50);
      next(source, target);
      game.kill(source, target.id);
      wait(CONTACT_MS + 50);
      scatter();
    },
    /** The meeting under way sends `target` to the freezer, or nobody; then a new night begins. */
    decide(target) {
      until('meeting');
      for (const p of players) if (!p.ghost && game.players.has(p.id)) game.vote(p, target && target !== p ? target.id : 0);
      wait(50);
      assert.equal(game.phase, 'verdict');
      wait(VERDICT_MS);
      if (game.phase === 'play') scatter();
    },
  };
}

test('le mode se choisit au salon, et seulement là', () => {
  const game = new Game({ now: () => 0 });
  const [ana, ...rest] = FOODS.map((character) => game.join({ character, name: character }, () => {}));
  assert.equal(rest.length, 4);
  assert.equal(game.overview().mode, 'classic');
  for (const wrong of ['pas un mode', 'constructor', '', null, 3, ['contamination']]) game.setMode(ana, wrong);
  assert.equal(game.overview().mode, 'classic');
  game.setMode(ana, 'contamination');
  assert.equal(game.overview().mode, 'contamination');
  for (const p of rest) p.ready = true;
  game.start();
  game.setMode(ana, 'classic');
  assert.equal(game.overview().mode, 'contamination', 'on ne change pas les règles en pleine partie');
  assert.equal(game.moulds.length, 1);
});

test('tirage truqué : le joueur nommé est la souche', () => {
  const [drawn, rigged] = [night(), night({ mouldNames: [FOODS[0]] })];
  assert.notEqual(drawn.source, drawn.players[0], 'le même hasard en aurait choisi un autre');
  assert.equal(rigged.source, rigged.players[0]);
  assert.equal(rigged.game.moulds.length, 1);
});

test('la souche contamine en restant près de quelqu’un, qui ne reçoit pas un mot', () => {
  const n = night();
  const [victim, passer] = n.others;
  n.wait(11 * SECOND);
  n.next(n.source, victim);
  const heard = victim.inbox.filter((m) => m.t === 'status').length;
  n.game.kill(n.source, victim.id);
  assert.deepEqual(n.statusOf(n.source).contact, { id: victim.id, left: CONTACT_MS });
  n.wait(CONTACT_MS - 100);
  assert.deepEqual(n.statusOf(n.source).marked, []);
  n.wait(200);
  assert.deepEqual(n.statusOf(n.source).marked, [victim.id], 'la souche voit qui elle a contaminé');
  assert.equal(n.statusOf(n.source).contact, null);
  assert.ok(Math.abs(n.statusOf(n.source).cooldown - SPREAD_COOLDOWN_MS) <= 50);
  assert.equal(victim.ghost || victim.mould, false);
  assert.equal(victim.inbox.filter((m) => m.t === 'status').length, heard, 'même un message sans rien de neuf serait un indice');
  for (const p of n.others) for (const key of ['source', 'marked', 'contact', 'cooldown', 'sick', 'mates']) assert.equal(n.statusOf(p)[key], undefined, key);

  // Not again: neither them, nor anybody before it is ready.
  n.game.kill(n.source, victim.id);
  n.next(n.source, passer);
  n.game.kill(n.source, passer.id);
  assert.equal(n.kinds('contact').length, 1);
});

test('qui s’éloigne à temps y échappe, et la souche peut recommencer aussitôt', () => {
  const n = night();
  const [victim] = n.others;
  n.wait(11 * SECOND);
  n.next(n.source, victim);
  n.game.kill(n.source, victim.id);
  n.wait(2 * SECOND);
  n.scatter();
  n.wait(2 * SECOND);
  assert.equal(n.kinds('missed').length, 1);
  assert.equal(n.kinds('infect').length, 0);
  assert.equal(n.statusOf(n.source).contact, null);
  n.next(n.source, victim);
  n.game.kill(n.source, victim.id);
  n.wait(CONTACT_MS + 50);
  assert.equal(n.kinds('infect').length, 1);
});

test('la victime l’apprend plus tard, sans savoir par qui, et change de camp après la réunion', () => {
  const n = night();
  const [victim, other] = n.others;
  n.wait(11 * SECOND);
  n.contaminate(victim);
  const at = n.kinds('infect')[0].at;
  n.wait(LEARN_MS[0] - SECOND);
  assert.equal(n.statusOf(victim).sick, undefined);
  n.wait(SECOND);
  assert.equal(n.statusOf(victim).sick, true);
  const learnt = n.kinds('learn')[0];
  assert.ok(learnt.at - at >= LEARN_MS[0] && learnt.at - at <= LEARN_MS[1]);
  assert.equal(n.statusOf(victim).source, undefined);
  assert.equal(victim.mould, false);
  const heard = other.inbox.length;
  assert.ok(!other.inbox.slice(0, heard).some((m) => JSON.stringify(m).includes('sick')));

  n.decide(null);
  assert.equal(victim.mould, true);
  const status = n.statusOf(victim);
  assert.equal(status.mould, true);
  assert.equal(status.sick, undefined);
  assert.equal(status.source, n.source.id, 'un moisi sait qui est la souche');
  assert.deepEqual(status.mates, [n.source.id]);
  assert.equal(status.cooldown, TURNED_COOLDOWN_MS);
  assert.deepEqual(n.statusOf(n.source).mates, [victim.id]);
  assert.equal(n.statusOf(other).mould, false);
});

test('qui a changé de camp contamine à son tour, moins souvent que la souche', () => {
  const n = night();
  const [turned, victim, passer] = n.others;
  n.wait(11 * SECOND);
  n.contaminate(turned);
  n.decide(null);
  n.next(turned, victim);
  n.game.kill(turned, victim.id);
  assert.equal(n.kinds('contact').length, 1, 'pas dès le début de la nuit');
  n.wait(TURNED_COOLDOWN_MS + 50);
  const heard = [victim, passer].map((p) => p.inbox.filter((m) => m.t === 'status').length);
  n.next(turned, victim);
  n.game.kill(turned, victim.id);
  assert.deepEqual(n.statusOf(turned).contact, { id: victim.id, left: CONTACT_MS });
  assert.equal(n.statusOf(n.source).contact, null, 'c’est l’affaire de celui qui reste près');
  n.wait(CONTACT_MS + 50);
  assert.deepEqual(n.kinds('infect').map((e) => [e.who, e.target]), [[n.source.id, turned.id], [turned.id, victim.id]]);
  for (const mould of [n.source, turned]) assert.deepEqual(n.statusOf(mould).marked, [victim.id], 'les moisis savent qui est contaminé');
  assert.deepEqual([victim, passer].map((p) => p.inbox.filter((m) => m.t === 'status').length), heard, 'les autres, non');
  assert.ok(Math.abs(n.statusOf(turned).cooldown - TURNED_COOLDOWN_MS) <= 50);
  assert.ok(n.statusOf(n.source).cooldown < TURNED_COOLDOWN_MS - SPREAD_COOLDOWN_MS, 'la souche n’attend pas pour autant');

  n.decide(turned);
  assert.equal(n.game.phase, 'play', 'ce n’était pas la souche');
  n.wait(TURNED_COOLDOWN_MS + 50);
  n.next(turned, passer);
  n.game.kill(turned, passer.id);
  assert.equal(n.kinds('contact').length, 2, 'dans la glace, on ne contamine personne');
});

test('deux moisis à la fois : chacun le sien, et le plus rapide l’emporte sur le même', () => {
  const n = night();
  const [turned, ana, bob] = n.others;
  n.wait(11 * SECOND);
  n.contaminate(turned);
  n.decide(null);
  n.wait(TURNED_COOLDOWN_MS + 50);
  n.next(n.source, ana);
  n.next(turned, ana);
  n.game.kill(n.source, ana.id);
  n.wait(SECOND);
  n.game.kill(turned, ana.id);
  n.wait(CONTACT_MS - SECOND + 50);
  assert.deepEqual(n.kinds('infect').slice(1).map((e) => [e.who, e.target]), [[n.source.id, ana.id]]);
  assert.deepEqual(n.kinds('missed').map((e) => e.who), [turned.id]);
  assert.equal(n.statusOf(turned).contact, null);
  assert.equal(n.statusOf(turned).cooldown, 0, 'il peut aller voir quelqu’un d’autre');

  n.next(turned, bob);
  n.game.kill(turned, bob.id);
  n.game.disconnect(turned, true);
  n.wait(25 * SECOND);
  assert.equal(n.game.players.has(turned.id), false);
  assert.equal(n.game.phase === 'over', false, 'la partie continue sans lui');
});

test('qui ne le sait pas encore au moment de la réunion ne change pas de camp', () => {
  const n = night({ random: () => 0.999 });
  const [victim] = n.others;
  n.wait(11 * SECOND);
  n.wait(NIGHT_MS - 11 * SECOND - 8 * SECOND);
  n.contaminate(victim);
  n.decide(null);
  assert.equal(victim.mould, false);
  assert.equal(n.statusOf(victim).sick, undefined);
  n.wait(LEARN_MS[1]);
  assert.equal(n.statusOf(victim).sick, true, 'le temps de la réunion ne compte pas');
  n.decide(null);
  assert.equal(victim.mould, true);
});

test('chaque nuit finit par une réunion que personne n’a convoquée', () => {
  const n = night();
  assert.deepEqual(n.game.overview().night, { number: 1, of: NIGHTS, left: NIGHT_MS });
  n.next(n.others[0], { position: { x: BELL.x, y: BELL.y } });
  n.wait(20 * SECOND);
  n.game.ringBell(n.others[0]);
  assert.equal(n.game.phase, 'play', 'le minuteur sonne tout seul, et pas avant');
  assert.equal(n.statusOf(n.others[0]).bell, undefined);
  n.until('meeting');
  assert.ok(n.time >= NIGHT_MS && n.time <= NIGHT_MS + 100);
  const { meeting } = n.statusOf(n.others[0]);
  assert.equal(meeting.caller, null);
  assert.equal(meeting.body, null);
  assert.equal(n.kinds('ring').length, 1);
  n.wait(MEETING_MS + VERDICT_MS + 100);
  assert.equal(n.game.overview().night.number, 2);
});

test('le vote envoie au congélateur pour une nuit, et guérit qui n’est pas encore moisi', () => {
  const n = night();
  const [victim, other] = n.others;
  n.wait(11 * SECOND);
  n.contaminate(victim);
  n.until('meeting');
  assert.equal(n.statusOf(victim).sick, true);
  n.decide(victim);
  const verdict = n.kinds('verdict')[0];
  assert.deepEqual([verdict.ejected, verdict.isFrozen, verdict.wasSource], [victim.id, true, false]);

  assert.equal(n.game.phase, 'play');
  assert.equal(victim.mould, false);
  assert.equal(n.statusOf(victim).sick, undefined);
  assert.equal(n.statusOf(victim).frozen, true);
  assert.equal(n.statusOf(victim).ghost, false);
  victim.position = { ...FROST };
  other.position = { x: FROST.x + 40, y: FROST.y };
  const seen = n.game.snapshot(other).players.find(([id]) => id === victim.id);
  assert.equal(seen[5], LOOK.frozen, 'on le voit dans la glace');
  const [task] = victim.tasks.keys();
  victim.position = { x: TASKS[task].stops[0].x, y: TASKS[task].stops[0].y };
  n.game.work(victim, task);
  n.wait(5 * SECOND);
  n.game.finish(victim, task);
  assert.equal(victim.tasks.get(task), false, 'dans la glace, on ne fait rien');
  victim.position = { ...FROST };
  for (let s = 1; s < 40; s++) n.game.input(victim, { s, x: 1, y: 0 });
  assert.deepEqual(victim.position, { ...FROST });

  n.until('meeting');
  assert.equal(victim.frozen || victim.ghost, false, 'il est de retour à la réunion');
  n.game.vote(victim, 0);
  assert.ok(n.statusOf(other).meeting.voted.includes(victim.id));
});

test('le verdict ne dit pas qu’un moisi n’était qu’un complice, et le froid ne le guérit pas', () => {
  const n = night();
  const [victim, other] = n.others;
  n.wait(11 * SECOND);
  n.contaminate(victim);
  n.decide(null);
  assert.equal(victim.mould, true);
  n.until('meeting');
  n.decide(victim);
  assert.equal(n.game.phase, 'play');
  const told = other.inbox.findLast((m) => m.t === 'status' && m.meeting?.verdict).meeting.verdict;
  assert.deepEqual(Object.keys(told).sort(), ['character', 'ejected', 'isFrozen', 'name', 'votes', 'wasSource']);
  assert.equal(told.wasSource, false);
  assert.equal(victim.mould, true, 'moisi une fois, moisi jusqu’au bout');
  n.game.sabotage(victim, 'light');
  assert.equal(n.game.overview().sabotage, null, 'pas de sabotage depuis la glace');
});

test('les sains gagnent quand la souche passe au congélateur, ou s’en va', () => {
  const frozen = night();
  frozen.until('meeting');
  frozen.decide(frozen.source);
  assert.equal(frozen.game.phase, 'over');
  assert.equal(frozen.game.result.winner, 'healthy');
  assert.deepEqual(frozen.game.result.moulds, [{ name: frozen.source.name, character: frozen.source.character, isSource: true }]);

  const gone = night();
  gone.wait(5 * SECOND);
  gone.game.disconnect(gone.source, true);
  gone.wait(25 * SECOND);
  assert.equal(gone.game.phase, 'over');
  assert.equal(gone.game.result.winner, 'healthy');
});

test('au matin, c’est la température qui décide', () => {
  const morning = (share) => {
    const n = night();
    const needed = Math.ceil(share * COLD_SHARE * TASKS_EACH * n.others.length);
    const all = n.others.flatMap((p) => [...p.tasks.keys()].map((id) => [p, id]));
    for (const [p, id] of all.slice(0, needed)) p.tasks.set(id, true);
    for (let i = 0; i < NIGHTS; i++) {
      assert.equal(n.game.phase, 'play', 'même froid, le frigo attend le matin');
      n.until('meeting');
      n.decide(null);
    }
    assert.equal(n.game.phase, 'over');
    return n.game.result.winner;
  };
  assert.equal(morning(1), 'healthy');
  assert.equal(morning(0.8), 'mould');
});

test('les moisis gagnent quand il n’y a plus personne à contaminer', () => {
  const n = night();
  const [last, ...rest] = n.others;
  for (const p of rest) Object.assign(p, { mould: true });
  n.game.disconnect(last, true);
  n.wait(25 * SECOND);
  assert.equal(n.game.phase, 'over');
  assert.equal(n.game.result.winner, 'mould');
});

test('les phrases du mode : ni corps ni attaque, mais « j’ai été contaminé »', () => {
  const n = night();
  n.until('meeting');
  const [ana, bob] = n.others;
  n.game.say(ana, { kind: 'attack', player: bob.id });
  n.game.say(ana, { kind: 'body', room: 'oeufs' });
  n.game.say(ana, { kind: 'near', player: bob.id });
  assert.deepEqual(n.game.overview().meeting.lines, [{ from: ana.id, kind: 'near', player: bob.id, yes: [], no: [] }]);
});

test('les deux boutons : contaminer, rester, et rien dans la glace', () => {
  const me = roomCentre('oeufs');
  const at = (id, dx, look = LOOK.normal) => ({ id, x: me.x + dx, y: me.y, look });
  const status = {
    phase: 'play', mode: 'contamination', ghost: false, mould: true, mates: [9], marked: [], unseen: true, sabotage: null,
    readyAt: 0, tasks: [['oeufs', false]], iceUntil: 0,
  };
  const person = (more, players) => findPerson({ me, status: { ...status, ...more }, players, bodies: [], now: 1000 });
  assert.deepEqual(person({}, [at(2, 30), at(3, -60)]), { does: 'bite', id: 2, watchers: [] }, 'les témoins ne voient rien : pas d’alerte');
  assert.equal(person({ marked: [2] }, [at(2, 20), at(3, 35)]).id, 3, 'pas deux fois la même personne');
  assert.equal(person({ marked: [2] }, [at(2, 20)]).does, 'wave');
  assert.equal(person({ readyAt: Infinity }, [at(2, 20)]).does, 'wave', 'un moisi qui n’est pas la souche');
  assert.deepEqual(person({ contact: { id: 2, left: 900 }, readyAt: 0 }, [at(3, 10)]), { does: 'stay', id: 2, watchers: [] });
  assert.equal(person({}, [at(2, 20, LOOK.frozen)]), null, 'personne à saluer dans un bloc de glace');
  assert.equal(person({ frozen: true }, [at(2, 20)]), null);
  assert.deepEqual(tasksLeft({ ...status, frozen: true }), []);
  assert.equal(findThing(BELL, { ...status, tasks: [] }), null, 'personne ne convoque de réunion');
});

test('des parties entières entre bots, sans fin bloquée, et la télé n’en dit pas plus que permis', () => {
  const rounds = playRounds({ count: 6, rounds: 6, seed: 40, mode: 'contamination' });
  for (const round of rounds) {
    assert.ok(round.winner, 'la partie se termine');
    assert.equal(round.mode, 'contamination');
    assert.equal(round.kills, 0);
  }
  assert.ok(rounds.some((r) => r.infected) && rounds.some((r) => r.turned));

  const allowed = new Set(['phase', 'left', 'mode', 'unseen', 'sabotage', 'temperature', 'night', 'meeting', 'result']);
  let film = null;
  const { game, step } = createWorld({
    count: 6,
    seed: 5,
    mode: 'contamination',
    onEvent: (kind, data) => film?.event(kind, data),
    onTick() {
      film.frame();
      const overview = game.overview();
      for (const key of Object.keys(overview)) assert.ok(allowed.has(key), key);
      if (overview.phase === 'over') return;
      const told = JSON.stringify(overview);
      for (const secret of ['"source"', '"sick"', '"marked"', '"mould"', '"moulds"', '"wasMould"']) assert.ok(!told.includes(secret), secret);
    },
  });
  film = new Film({ game, tickMs: 50 });
  for (let i = 0; i < 60 * 60 * 30 && !film.last; i++) step();

  const { last } = film;
  assert.equal(last.mode, 'contamination');
  assert.equal(last.players.filter((p) => p.mould).length, 1, 'la souche, connue dès le début du film');
  const reel = createReel(last);
  let halts = 0;
  let spreads = 0;
  for (let time = 0, wasHalted = false; !reel.isOver && time < 240_000; time += 16) {
    reel.advance(16);
    if (reel.isHalted && !wasHalted) halts += 1;
    wasHalted = reel.isHalted;
    for (const { u, after } of reel.spreads()) {
      assert.ok(u >= 0 && u <= 1 && after >= 0);
      spreads += 1;
    }
  }
  assert.ok(reel.isOver);
  assert.equal(halts, last.events.filter((e) => e.kind === 'ring').length);
  assert.ok(spreads > 0 && last.events.some((e) => e.kind === 'infect'));
  const { turned } = reel.germs();
  assert.equal(turned.size, last.events.filter((e) => e.kind === 'turn').length);
});

test('le film montre deux contaminations en même temps', () => {
  const events = [{ n: 100, kind: 'infect', who: 1, target: 2, x: 0, y: 0 }, { n: 110, kind: 'infect', who: 3, target: 4, x: 0, y: 0 }];
  const reel = createReel({ step: 100, frames: Array.from({ length: 200 }, () => [null, []]), events });
  let most = 0;
  const seen = new Set();
  while (!reel.isOver) {
    reel.advance(16);
    const now = reel.spreads();
    most = Math.max(most, now.length);
    for (const { who, u } of now) if (u < 0.2) seen.add(who);
  }
  assert.equal(most, 2);
  assert.deepEqual([...seen], [1, 3], 'chacune depuis son début');
});

test('la souche doit voir sa proie : pas à travers un mur', () => {
  const n = night();
  const [victim] = n.others;
  n.wait(11 * SECOND);
  // Two spots on both sides of a wall, as close as the range allows.
  const { x, y } = roomCentre('oeufs');
  let pair = null;
  for (let dx = -300; dx <= 300 && !pair; dx += 5) {
    for (let dy = -300; dy <= 300 && !pair; dy += 5) {
      const a = { x: x + dx, y: y + dy };
      const b = { x: a.x + KILL_RANGE - 4, y: a.y };
      if (!canSee(a, b) && canSee(a, { x: a.x - 4, y: a.y }) && canSee(b, { x: b.x + 4, y: b.y })) pair = [a, b];
    }
  }
  assert.ok(pair, `un mur à moins de ${KILL_RANGE / TILE} cases`);
  [n.source.position, victim.position] = pair;
  n.game.kill(n.source, victim.id);
  assert.equal(n.kinds('contact').length, 0);
});

test('à la fin d’une nuit aussi, les bots laissent le temps de lire, et chaque contaminé témoigne', () => {
  const meetings = [];
  let backed = 0; // « C’est vrai » to someone else’s contamination: nobody can know
  const world = createWorld({
    count: 9,
    seed: 3,
    mode: 'contamination',
    onEvent(kind, data) {
      if (kind === 'ring') meetings.push([world.now()]);
      else if (kind === 'say') meetings.at(-1).push(world.now());
      else if (kind === 'answer' && data.yes && data.line.kind === 'near') backed += 1;
    },
  });
  while (meetings.length < 25) world.step();
  meetings.pop(); // it has only just begun
  const spoken = meetings.filter((times) => times.length > 1);
  assert.ok(spoken.length > 10, `on ne parle que dans ${spoken.length} réunions`);
  const soonest = Math.min(...spoken.map(([rung, first]) => first - rung));
  assert.ok(soonest >= 2500, `une phrase ${soonest} ms après la sonnerie`);
  const gaps = spoken.flatMap(([, ...said]) => said.slice(1).map((at, i) => at - said[i])).sort((a, b) => a - b);
  assert.ok(gaps[gaps.length >> 1] > 3000, `une phrase toutes les ${gaps[gaps.length >> 1]} ms`);
  assert.equal(backed, 0, 'confirmer la contamination d’un autre');
});
