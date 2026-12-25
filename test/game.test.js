import assert from 'node:assert/strict';
import test from 'node:test';
import { Game, RETURN_MS } from '../game.js';
import { CHARACTERS } from '../shared/characters.js';
import { BELL, roomCentre } from '../shared/map.js';
import { ICE, TASKS } from '../shared/tasks.js';
import {
  BELL_DELAY_MS,
  BLANK,
  COLD,
  COOLDOWN_MS,
  FIRST_COOLDOWN_MS,
  ICE_MS,
  LOOK,
  MEETING_MS,
  MIN_WORK_MS,
  RESULT_MS,
  TASKS_EACH,
  VERDICT_MS,
  WARM,
} from '../shared/rules.js';

/** A game with `count` players, a clock we move by hand and every message kept. */
function setup(count, { started = true } = {}) {
  const clock = { time: 1000 };
  const game = new Game({ now: () => clock.time });
  const players = CHARACTERS.slice(0, count).map(({ id }) => {
    const messages = [];
    const player = game.join({ name: id, character: id }, (m) => messages.push(m));
    player.messages = messages;
    return player;
  });
  if (started) game.start();
  const moulds = players.filter((p) => p.mould);
  const healthy = players.filter((p) => !p.mould);
  return {
    game,
    clock,
    players,
    moulds,
    healthy,
    wait(ms) {
      clock.time += ms;
      game.tick();
    },
    /** Everyone alone in a far room, except those listed, who meet in the hub. */
    gather(...list) {
      for (const p of players) p.position = { ...roomCentre('bouteilles') };
      list.forEach((p, i) => (p.position = { x: 640 + i * 20, y: 640 }));
    },
  };
}
const ids = (game, viewer) => game.snapshot(viewer).players.map((p) => p[0]);

test('il faut quatre joueurs, puis un ou deux moisis selon le nombre', () => {
  assert.equal(setup(3).game.phase, 'lobby');
  for (const [count, moulds] of [[4, 1], [6, 1], [7, 2], [10, 2]]) {
    const s = setup(count);
    assert.equal(s.game.phase, 'play');
    assert.equal(s.moulds.length, moulds, `${count} joueurs`);
  }
});

test('un sain ne reçoit jamais rien qui trahisse un moisi', () => {
  const s = setup(8);
  s.gather(...s.players);
  s.wait(FIRST_COOLDOWN_MS);
  for (const player of s.healthy) {
    const status = player.messages.filter((m) => m.t === 'status').at(-1);
    assert.equal(status.mould, false);
    assert.equal('mates' in status || 'cooldown' in status || 'result' in status, false);
    for (const p of s.game.snapshot(player).players) assert.equal(p[5], LOOK.normal);
  }
  assert.ok(s.game.roster().every((p) => Object.keys(p).sort().join() === 'character,id,name'));
  const mate = s.moulds[0].messages.filter((m) => m.t === 'status').at(-1);
  assert.deepEqual(mate.mates, [s.moulds[1].id]);
});

test('le serveur n’envoie que les joueurs visibles', () => {
  const s = setup(5);
  const [a, b] = s.healthy;
  s.gather(a, b);
  assert.deepEqual(ids(s.game, a).sort(), [a.id, b.id].sort());
  b.position = { ...roomCentre('moteur') };
  assert.deepEqual(ids(s.game, a), [a.id]);
});

test('le moisi voit plus loin que les autres', () => {
  const s = setup(4);
  const [mould] = s.moulds;
  const [healthy] = s.healthy;
  s.gather();
  mould.position = { x: 520, y: 650 };
  healthy.position = { x: 670, y: 650 };
  assert.ok(ids(s.game, mould).includes(healthy.id));
  assert.ok(!ids(s.game, healthy).includes(mould.id));
});

test('éliminer : délai, portée, murs et rôle sont vérifiés par le serveur', () => {
  const s = setup(6);
  const [mould] = s.moulds;
  const [target, witness, other] = s.healthy;
  s.gather(mould, target, witness);
  const attempt = (player, id) => (s.game.kill(player, id), target.ghost);

  assert.equal(attempt(mould, target.id), false, 'trop tôt');
  s.wait(FIRST_COOLDOWN_MS);
  assert.equal(attempt(witness, target.id), false, 'un sain ne peut pas attaquer');
  target.position = { x: 720, y: 640 };
  assert.equal(attempt(mould, target.id), false, 'trop loin');
  mould.position = { x: 560, y: 524 };
  target.position = { x: 560, y: 500 };
  assert.equal(attempt(mould, target.id), false, 'derrière un mur');
  for (const bad of [undefined, null, 999, 'x', {}, mould.id]) assert.equal(attempt(mould, bad), false);

  s.gather(mould, target, witness);
  assert.equal(attempt(mould, target.id), true);
  const seen = s.game.snapshot(witness);
  assert.equal(seen.players.find((p) => p[0] === mould.id)[5], LOOK.attacking, 'le témoin voit son vrai visage');
  assert.deepEqual(seen.bodies.map((b) => b[0]), [target.id]);
  assert.ok(!seen.players.some((p) => p[0] === target.id), 'le fantôme est invisible aux vivants');
  assert.deepEqual(s.game.snapshot(other).bodies, [], 'une élimination lointaine reste inconnue');

  s.game.kill(mould, witness.id);
  assert.equal(witness.ghost, false, 'délai entre deux attaques');
  s.wait(COOLDOWN_MS);
  assert.equal(s.game.snapshot(witness).players.find((p) => p[0] === mould.id)[5], LOOK.normal);
  s.game.kill(mould, witness.id);
  assert.equal(witness.ghost, true);
});

test('un fantôme voit tout, traverse les murs et ne peut plus être visé', () => {
  const s = setup(6);
  const [mould] = s.moulds;
  const [target] = s.healthy;
  s.gather(mould, target);
  s.wait(FIRST_COOLDOWN_MS);
  s.game.kill(mould, target.id);
  assert.equal(target.messages.at(-1).ghost, true);
  assert.equal(ids(s.game, target).length, 6);
  target.position = { x: 640, y: 520 };
  for (let i = 1; i <= 10; i++) s.game.input(target, { s: i, x: 0, y: -100 });
  assert.ok(target.position.y < 490);
  s.wait(COOLDOWN_MS);
  mould.position = { ...target.position };
  s.game.kill(mould, target.id);
  assert.equal(s.game.bodies.length, 1);
});

test('le moisi gagne quand il ne reste qu’un sain par moisi, puis tout le monde revient', () => {
  const s = setup(4);
  const [mould] = s.moulds;
  s.wait(FIRST_COOLDOWN_MS);
  for (const target of s.healthy.slice(0, 2)) {
    assert.equal(s.game.phase, 'play');
    s.gather(mould, target);
    s.game.kill(mould, target.id);
    s.wait(COOLDOWN_MS);
  }
  const over = s.healthy[2].messages.findLast((m) => m.t === 'status' && m.phase === 'over');
  assert.equal(over.result.winner, 'mould');
  assert.deepEqual(over.result.moulds, [{ name: mould.name, character: mould.character }]);
  s.wait(RESULT_MS);
  assert.equal(s.game.phase, 'lobby');
  assert.ok(s.players.every((p) => !p.ghost && !p.mould));
  assert.equal(s.game.bodies.length, 0);
  s.game.start();
  assert.equal(s.game.phase, 'play');
});

test('les sains gagnent si le moisi s’en va', () => {
  const left = setup(5);
  left.game.disconnect(left.moulds[0], false);
  assert.equal(left.game.result.winner, 'healthy');
});

test('une coupure en pleine partie laisse le temps de revenir avec son rôle', () => {
  const s = setup(6);
  const [mould] = s.moulds;
  s.game.disconnect(mould, true);
  s.wait(RETURN_MS - 1);
  const messages = [];
  assert.equal(s.game.join({ token: mould.token }, (m) => messages.push(m)), mould);
  assert.equal(messages.find((m) => m.t === 'status').mould, true);
  s.wait(RETURN_MS);
  assert.equal(s.game.phase, 'play');
  s.game.disconnect(mould, true);
  s.wait(RETURN_MS + 1);
  assert.equal(s.game.phase, 'over');
});

test('on n’entre pas en cours de partie, même avec un jeton inventé', () => {
  const s = setup(4);
  const messages = [];
  assert.equal(s.game.join({ character: 'maki', token: 'x' }, (m) => messages.push(m)), null);
  assert.equal(messages[0].t, 'refused');
});

const lastStatus = (player) => player.messages.findLast((m) => m.t === 'status');

/** A round in which the mould has just eliminated `victim`, next to `witness`. */
function setupMurder(count) {
  const s = setup(count);
  const [victim, witness, ...others] = s.healthy;
  s.gather(s.moulds[0], victim, witness);
  s.wait(FIRST_COOLDOWN_MS);
  s.game.kill(s.moulds[0], victim.id);
  return { ...s, mould: s.moulds[0], victim, witness, others };
}

test('signaler : il faut être vivant, près du corps et le voir', () => {
  const { game, victim, witness, others } = setupMurder(6);
  const [far] = others;
  game.report(far, victim.id);
  game.report(victim, victim.id);
  for (const bad of [undefined, null, 999, witness.id]) game.report(witness, bad);
  assert.equal(game.phase, 'play');
  game.report(witness, victim.id);
  assert.equal(game.phase, 'meeting');
  const { meeting } = lastStatus(far);
  assert.equal(meeting.caller, witness.name);
  assert.deepEqual(meeting.body, { name: victim.name, character: victim.character });
  assert.deepEqual(meeting.dead, [victim.id]);
});

test('pendant la réunion, tout le monde est au centre, immobile, et les corps ont disparu', () => {
  const { game, mould, victim, witness, others } = setupMurder(6);
  game.report(witness, victim.id);
  const [far] = others;
  assert.ok(far.position.x > 600 && far.position.x < 770);
  const before = { ...far.position };
  for (let i = 1; i <= 5; i++) game.input(far, { s: i, x: 100, y: 0 });
  assert.deepEqual(far.position, before);
  assert.equal(far.ack, 5);
  assert.deepEqual(game.snapshot(far).bodies, []);
  assert.ok(!ids(game, far).includes(victim.id), 'les vivants ne voient pas le fantôme');
  game.kill(mould, far.id);
  assert.equal(far.ghost, false);
});

test('le minuteur : une fois par joueur, sur place, et pas tout de suite', () => {
  const s = setup(5);
  const [a, b] = s.healthy;
  s.gather();
  a.position = { x: BELL.x + 55, y: BELL.y };
  s.game.ringBell(a);
  assert.equal(s.game.phase, 'play', 'trop tôt');
  s.wait(BELL_DELAY_MS);
  s.game.ringBell(b);
  assert.equal(s.game.phase, 'play', 'trop loin');
  s.game.ringBell(a);
  assert.equal(s.game.phase, 'meeting');
  assert.equal(lastStatus(b).meeting.body, null);
  s.wait(MEETING_MS);
  s.wait(VERDICT_MS);
  assert.equal(s.game.phase, 'play');
  s.wait(BELL_DELAY_MS);
  a.position = { x: BELL.x + 55, y: BELL.y };
  s.game.ringBell(a);
  assert.equal(s.game.phase, 'play', 'déjà utilisé');
});

test('le vote reste secret jusqu’au verdict, et ne se change pas', () => {
  const { game, mould, victim, witness, others, wait } = setupMurder(6);
  game.report(witness, victim.id);
  game.vote(witness, mould.id);
  game.vote(witness, BLANK);
  game.vote(victim, mould.id);
  for (const bad of [undefined, null, 999, victim.id, '0']) game.vote(others[0], bad);
  const seen = lastStatus(others[0]).meeting;
  assert.deepEqual(seen.voted, [witness.id]);
  assert.equal(seen.mine, null);
  assert.equal(seen.verdict, null);
  assert.ok(!JSON.stringify(seen).includes(`${witness.id},${mould.id}`));
  assert.equal(lastStatus(witness).meeting.mine, mould.id);
  wait(MEETING_MS);
  assert.deepEqual(lastStatus(others[0]).meeting.verdict.votes, [[witness.id, mould.id]]);
});

test('exclure le moisi sauve le frigo, sans attendre la fin du temps', () => {
  const { game, mould, victim, witness, others, wait } = setupMurder(6);
  game.report(witness, victim.id);
  for (const p of [witness, ...others]) game.vote(p, mould.id);
  wait(50);
  assert.equal(game.phase, 'meeting', 'le moisi n’a pas voté');
  game.vote(mould, witness.id);
  wait(50);
  assert.equal(game.phase, 'verdict');
  const { verdict } = lastStatus(witness).meeting;
  assert.equal(verdict.ejected, mould.id);
  assert.equal(verdict.wasMould, true);
  assert.equal(verdict.mouldsLeft, 0);
  wait(VERDICT_MS);
  assert.equal(game.phase, 'over');
  assert.equal(game.result.winner, 'healthy');
});

test('égalité ou majorité de blancs : personne ne sort et la partie reprend où elle en était', () => {
  for (const blanks of [false, true]) {
    const { game, mould, victim, witness, others, wait } = setupMurder(6);
    game.report(witness, victim.id);
    const [a, b, c] = others;
    if (blanks) {
      game.vote(a, mould.id);
      for (const p of [witness, mould, b, c]) game.vote(p, BLANK);
    } else {
      for (const p of [a, b]) game.vote(p, mould.id);
      for (const p of [mould, c]) game.vote(p, a.id);
      game.vote(witness, BLANK);
    }
    wait(50);
    assert.equal(lastStatus(a).meeting.verdict.ejected, null);
    wait(VERDICT_MS);
    assert.equal(game.phase, 'play');
    assert.equal(lastStatus(mould).cooldown, FIRST_COOLDOWN_MS);
    assert.equal('meeting' in lastStatus(a), false);
  }
});

test('exclure un sain peut donner la victoire au moisi', () => {
  const { game, mould, victim, witness, others, wait } = setupMurder(4);
  game.report(witness, victim.id);
  game.vote(mould, others[0].id);
  game.vote(witness, others[0].id);
  game.vote(others[0], mould.id);
  wait(50);
  assert.equal(lastStatus(witness).meeting.verdict.wasMould, false);
  assert.equal(others[0].ghost, true);
  wait(VERDICT_MS);
  assert.equal(game.result.winner, 'mould');
});

test('un joueur qui a perdu la connexion ne bloque pas le vote', () => {
  const { game, mould, victim, witness, others, wait } = setupMurder(6);
  game.report(witness, victim.id);
  game.disconnect(others[0], true);
  for (const p of [witness, mould, others[1], others[2]]) game.vote(p, BLANK);
  wait(50);
  assert.equal(game.phase, 'verdict');
});

test('le moisi qui quitte la réunion met fin à la partie', () => {
  const { game, mould, victim, witness } = setupMurder(6);
  game.report(witness, victim.id);
  game.disconnect(mould, false);
  assert.equal(game.result.winner, 'healthy');
});

/** Puts a player in front of a task and has them do it, ice included. */
function doTask({ game, clock }, player, id) {
  for (const stop of TASKS[id].stops) {
    player.position = { x: stop.x, y: stop.y - 30 };
    game.work(player, id);
    clock.time += MIN_WORK_MS;
  }
  game.finish(player, id);
}

test('chacun reçoit ses missions, et celles du moisi ont la même apparence', () => {
  const s = setup(8);
  for (const player of s.players) {
    const { tasks, temperature } = lastStatus(player);
    assert.equal(tasks.length, TASKS_EACH);
    assert.equal(new Set(tasks.map(([id]) => id)).size, TASKS_EACH);
    assert.ok(tasks.every(([id, done]) => id in TASKS && done === false));
    assert.equal(temperature, WARM);
  }
});

test('une mission se fait sur place, sans aller trop vite, et une seule fois', () => {
  const s = setup(5);
  const [player] = s.healthy;
  player.tasks = new Map([['bocaux', false], ['givre', false]]);
  const { x, y } = TASKS.bocaux.stops[0];
  const done = () => player.tasks.get('bocaux');

  player.position = { ...roomCentre('bac') };
  s.game.work(player, 'bocaux');
  s.wait(MIN_WORK_MS);
  s.game.finish(player, 'bocaux');
  assert.equal(done(), false, 'trop loin');

  player.position = { x, y: y - 30 };
  s.game.finish(player, 'bocaux');
  assert.equal(done(), false, 'pas commencée');
  s.game.work(player, 'bocaux');
  s.game.finish(player, 'bocaux');
  assert.equal(done(), false, 'trop vite');
  s.wait(MIN_WORK_MS);
  for (const bad of ['givre', 'thermostat', '__proto__', undefined, null, 3, {}]) {
    s.game.work(player, bad);
    s.game.finish(player, bad);
  }
  s.game.finish(player, 'bocaux');
  assert.equal(done(), true);
  assert.deepEqual(lastStatus(player).tasks, [['bocaux', true], ['givre', false]]);
  assert.deepEqual([...player.tasks.keys()], ['bocaux', 'givre']);
});

test('le frigo à 4 °C fait gagner les sains ; les fantômes comptent, le moisi non', () => {
  const s = setup(5);
  const [mould] = s.moulds;
  const [ghost, ...others] = s.healthy;
  for (const id of [...mould.tasks.keys()]) doTask(s, mould, id);
  assert.ok([...mould.tasks.values()].every(Boolean));
  s.gather(mould, ghost);
  s.wait(FIRST_COOLDOWN_MS);
  s.game.kill(mould, ghost.id);
  for (const player of [ghost, ...others]) {
    for (const id of [...player.tasks.keys()]) {
      assert.equal(s.game.phase, 'play');
      doTask(s, player, id);
    }
  }
  assert.equal(s.game.result.winner, 'healthy');
  assert.equal(lastStatus(ghost).temperature, COLD);
});

test('le thermomètre ne bouge qu’en réunion, pour ne pas trahir le moisi', () => {
  const s = setup(5);
  const [a, b] = s.healthy;
  for (const id of [...a.tasks.keys()]) doTask(s, a, id);
  s.game.join({ token: b.token }, (m) => b.messages.push(m));
  assert.equal(lastStatus(b).temperature, WARM);
  s.gather();
  a.position = { x: BELL.x + 55, y: BELL.y };
  s.wait(BELL_DELAY_MS);
  s.game.ringBell(a);
  assert.equal(lastStatus(b).temperature, WARM - (WARM - COLD) / 4);
});

test('les glaçons se voient, fondent, et se perdent en réunion', () => {
  const s = setup(5);
  const [a, b] = s.healthy;
  a.tasks = new Map([[ICE, false]]);
  const [take, drop] = TASKS[ICE].stops;
  const carrying = () => s.game.snapshot(b).players.find((p) => p[0] === a.id)[6];
  const takeIce = () => {
    a.position = { x: take.x, y: take.y - 30 };
    b.position = { x: take.x - 60, y: take.y - 30 };
    s.game.work(a, ICE);
  };
  takeIce();
  assert.equal(carrying(), 1);
  assert.equal(lastStatus(a).ice, ICE_MS);
  s.game.finish(a, ICE);
  assert.equal(a.tasks.get(ICE), false, 'pas encore au moteur');
  s.wait(ICE_MS);
  assert.equal(carrying(), 0);
  assert.equal(lastStatus(a).ice, 0);
  a.position = { x: drop.x, y: drop.y - 30 };
  s.game.finish(a, ICE);
  assert.equal(a.tasks.get(ICE), false, 'fondus');

  takeIce();
  b.position = { x: BELL.x + 55, y: BELL.y };
  s.game.ringBell(b);
  assert.equal(a.iceUntil, 0);
  s.wait(MEETING_MS);
  s.wait(VERDICT_MS);
  takeIce();
  a.position = { x: drop.x, y: drop.y - 30 };
  s.game.finish(a, ICE);
  assert.equal(a.tasks.get(ICE), true);
});

test('les missions de qui quitte la partie ne sont plus à faire', () => {
  const s = setup(6);
  const [quitter, ...others] = s.healthy;
  for (const player of others) for (const id of [...player.tasks.keys()]) doTask(s, player, id);
  assert.equal(s.game.phase, 'play');
  s.game.disconnect(quitter, false);
  assert.equal(s.game.result.winner, 'healthy');
});
