import assert from 'node:assert/strict';
import test from 'node:test';
import { Game, RETURN_MS } from '../game.js';
import { classic } from '../modes/classic.js';
import { CHARACTERS } from '../shared/characters.js';
import { BELL, roomCentre } from '../shared/map.js';
import { PLACES } from '../shared/sabotage.js';
import { ICE, TASKS } from '../shared/tasks.js';
import {
  ANSWER_GAP_MS,
  BELL_DELAY_MS,
  BLANK,
  COLD,
  COOLDOWN_MS,
  DOOR_AGAIN_MS,
  DOOR_PUSH_MS,
  DOOR_SHUTS_MS,
  DOOR_WARMS_MS,
  FIRST_COOLDOWN_MS,
  FIRST_SABOTAGE_MS,
  ICE_MS,
  LOOK,
  MEETING_MS,
  MIN_WORK_MS,
  RESULT_MS,
  SABOTAGE_MS,
  SAY_EACH,
  SAY_GAP_MS,
  TASKS_EACH,
  VERDICT_MS,
  WARM,
  WAVE_MS,
} from '../shared/rules.js';

/** A game with `count` players, a clock we move by hand and every message kept. */
function setup(count, { started = true, mode, mouldNames, names = [] } = {}) {
  const clock = { time: 1000 };
  const game = new Game({ mode, mouldNames, now: () => clock.time });
  const players = CHARACTERS.slice(0, count).map(({ id }, i) => {
    const messages = [];
    const player = game.join({ name: names[i] ?? id, character: id }, (m) => messages.push(m));
    player.messages = messages;
    return player;
  });
  for (const p of players) p.ready = true;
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

test('tirage truqué : les pseudos donnés sont moisis, sans changer le nombre de moisis', () => {
  /** Who is mouldy in 60 draws, as « id,id ». */
  const draw = (count, mouldNames) => {
    const teams = Array.from({ length: 60 }, () => setup(count, { mouldNames, names: ['Zoé', ' Nico ', 'Tom'] }).moulds.map((p) => p.id).join());
    return [...new Set(teams)].sort();
  };
  assert.deepEqual(draw(8, ['nico', 'ZOE']), ['1,2'], 'ni les majuscules ni les accents ne comptent');
  assert.deepEqual(draw(5, ['Nico', 'Zoé']), ['1', '2'], 'trop de pseudos : le sort choisit parmi eux');
  const completed = draw(8, ['Nico', 'Absent']);
  assert.ok(completed.length > 1 && completed.every((team) => team.split(',').includes('2')), 'le sort complète');
  assert.ok(draw(5, ['Absent']).length > 2, 'personne de ce nom : un vrai tirage');
  for (let i = 0; i < 20; i++) {
    const s = setup(5, { started: false, mouldNames: ['Nico', 'Léa'], names: ['Léa', 'Nico'] });
    s.players[0].isBot = true;
    s.game.start(s.players[1]);
    assert.ok(s.players[1].mould, 'un bot du même nom ne prend pas la place');
  }
});

test('il faut quatre joueurs, puis un ou deux moisis selon le nombre', () => {
  assert.equal(setup(3).game.phase, 'lobby');
  for (const [count, moulds] of [[4, 1], [7, 1], [8, 2], [10, 2]]) {
    const s = setup(count);
    assert.equal(s.game.phase, 'play');
    assert.equal(s.moulds.length, moulds, `${count} joueurs`);
  }
});

test('le mode décide du nombre de moisis, de l’effet d’une attaque et du vote, et de qui gagne', () => {
  const touched = [];
  const mode = {
    ...classic,
    mouldCount: () => 1,
    attack: (game, player, target) => touched.push(target.id),
    throwOut: (game, player) => touched.push(-player.id),
    outcome: () => (touched.length === 2 ? { winner: 'mould', reason: 'Deux touchés.' } : null),
  };
  const s = setup(8, { mode });
  assert.equal(s.moulds.length, 1);
  const [mould] = s.moulds;
  const [prey] = s.healthy;
  s.gather(mould, prey);
  s.wait(FIRST_COOLDOWN_MS);
  s.game.kill(mould, prey.id);
  assert.deepEqual([touched, prey.ghost, s.game.bodies.length], [[prey.id], false, 0]);

  prey.position = { ...BELL };
  s.wait(BELL_DELAY_MS);
  s.game.ringBell(prey);
  for (const player of s.players) s.game.vote(player, mould.id);
  s.wait(1);
  assert.deepEqual([touched, mould.ghost], [[prey.id, -mould.id], false]);
  s.wait(VERDICT_MS);
  assert.equal(s.game.result.reason, 'Deux touchés.');
});

test('un sain ne reçoit jamais rien qui trahisse un moisi', () => {
  const s = setup(8);
  s.gather(...s.players);
  s.wait(FIRST_COOLDOWN_MS);
  for (const player of s.healthy) {
    const status = player.messages.filter((m) => m.t === 'status').at(-1);
    assert.equal(status.mould, false);
    for (const secret of ['mates', 'cooldown', 'sabotageWait', 'result']) assert.equal(secret in status, false, secret);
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

test('règle « sans témoin » : un moisi n’élimine que si aucun sain ne le voit', () => {
  const s = setup(8, { started: false });
  s.game.setUnseen(s.players[0], true);
  s.game.start();
  const moulds = s.players.filter((p) => p.mould);
  const [victim, witness] = s.players.filter((p) => !p.mould);
  const [mould, mate] = moulds;
  s.gather(mould, victim, witness);
  s.wait(FIRST_COOLDOWN_MS);
  s.game.kill(mould, victim.id);
  assert.equal(victim.ghost, false, 'un sain regarde');
  assert.deepEqual(s.game.snapshot(witness).waves, [[mould.id, victim.id]], 'il ne voit qu’un coucou');

  s.gather(mould, victim, mate);
  s.game.kill(mould, victim.id);
  assert.equal(victim.ghost, true, 'un complice ne compte pas comme témoin');
});

test('la règle « sans témoin » se choisit au salon, à la vue de tous, et reste d’une partie à l’autre', () => {
  const s = setup(4, { started: false });
  const known = () => s.players.map((p) => p.messages.findLast((m) => m.t === 'status').unseen);
  assert.deepEqual(known(), [false, false, false, false]);
  for (const value of [undefined, 1, 'oui', {}]) s.game.setUnseen(s.players[0], value);
  assert.equal(s.game.unseen, false);
  s.game.setUnseen(s.players[0], true);
  assert.deepEqual(known(), [true, true, true, true]);
  assert.equal(s.game.overview().unseen, true, 'la télé aussi');
  s.game.start();
  s.game.setUnseen(s.players[0], false);
  assert.equal(s.game.unseen, true, 'plus une fois la partie lancée');
  s.game.disconnect(s.players.find((p) => p.mould), false);
  s.wait(RESULT_MS);
  assert.equal(s.game.phase, 'lobby');
  assert.equal(s.game.unseen, true);
});

/** A lobby: `come(character, more)` brings someone in, and keeps what they were told last. */
function lobby() {
  let changes = 0;
  const game = new Game({ now: () => 0, onRoster: () => (changes += 1) });
  const come = (character, more) => {
    let last;
    const player = game.join({ name: character, character, ...more }, (m) => (last = m));
    return player ?? last.t;
  };
  return { game, come, bot: (character) => come(character, { bot: true }), changes: () => changes };
}

test('le premier humain arrivé prépare la partie, et personne d’autre', () => {
  const { game, come, bot } = lobby();
  const robot = bot('maki');
  assert.equal(game.chief, null, 'un bot ne prépare rien');
  const [ana, bo] = [come('carotte'), come('lait')];
  assert.equal(game.chief, ana);
  for (const other of [robot, bo]) {
    game.setMode(other, 'contamination');
    game.setUnseen(other, true);
  }
  assert.deepEqual([game.mode.id, game.unseen], ['classic', false]);
  game.setUnseen(ana, true);
  game.setMode(null, 'contamination'); // the TV
  assert.deepEqual([game.mode.id, game.unseen], ['contamination', true]);

  game.disconnect(ana, true); // the phone went to sleep
  assert.equal(game.chief, bo, 'le suivant prend le relais');
  const back = come('carotte', { token: ana.token });
  assert.equal(game.chief, back, 'le premier retrouve sa place en revenant');
  game.disconnect(back, false);
  assert.equal(come('carotte').rank > bo.rank, true, 'sans son jeton, c’est un nouveau venu');
  assert.equal(game.chief, bo);
});

test('le premier joueur ne lance la partie qu’une fois tous les autres prêts', () => {
  const { game, come, bot } = lobby();
  const [ana, bo, cy, robot] = [come('carotte'), come('lait'), come('tomate'), bot('maki')];
  const tries = () => [ana, null].map((who) => (game.start(who), game.phase)); // the first player, then the TV
  game.setReady(bo, true);
  game.setReady(robot, true);
  assert.deepEqual(tries(), ['lobby', 'lobby'], 'il manque Cy');
  for (const wrong of [undefined, null, 1, 'oui']) game.setReady(cy, wrong);
  game.setReady(cy, true);
  game.setReady(bo, false);
  assert.deepEqual(tries(), ['lobby', 'lobby'], 'on peut changer d’avis');
  game.setReady(bo, true);
  assert.deepEqual(game.roster().map((p) => p.ready), [false, true, true, true], 'tout le monde le voit');
  const late = come('oeuf');
  assert.deepEqual(tries(), ['lobby', 'lobby'], 'un nouveau venu n’est pas prêt');
  game.disconnect(late, false);
  for (const other of [bo, cy, robot]) game.start(other);
  assert.equal(game.phase, 'lobby', 'les autres ne lancent rien');
  game.start(ana);
  assert.equal(game.phase, 'play');
});

test('entre bots, n’importe lequel lance la partie, sans attendre', () => {
  const { game, bot } = lobby();
  const bots = ['carotte', 'lait', 'tomate', 'maki'].map(bot);
  game.start(bots[2]);
  assert.equal(game.phase, 'play');
});

test('au salon, on change de personnage tant qu’un humain ne l’a pas', () => {
  const { game, come, changes } = lobby();
  const [ana] = [come('carotte'), come('lait'), come('tomate'), come('maki')];
  const before = changes();
  for (const wrong of ['lait', 'carotte', 'navet', '__proto__', null, undefined, 3]) game.setCharacter(ana, wrong);
  assert.equal(ana.character, 'carotte');
  assert.equal(changes(), before, 'rien n’a changé, personne n’est prévenu');
  game.setCharacter(ana, 'oeuf');
  assert.equal(game.roster()[0].character, 'oeuf');
  assert.equal(changes(), before + 1);
  assert.equal(typeof come('carotte'), 'object', 'le personnage laissé est libre');
  for (const p of game.players.values()) p.ready = true;
  game.start();
  game.setCharacter(ana, 'chocolat');
  assert.equal(ana.character, 'oeuf', 'plus une fois la partie lancée');
});

test('un bot laisse son personnage à un humain et en prend un autre', () => {
  const { game, come, bot } = lobby();
  const [zoe, tom] = [bot('maki'), bot('lait')];
  assert.equal(bot('maki'), 'refused', 'mais pas à un autre bot');
  assert.deepEqual(game.taken, []);
  const ana = come('maki');
  assert.equal(ana.character, 'maki', 'en arrivant');
  game.setCharacter(ana, 'lait');
  assert.equal(ana.character, 'lait', 'ou plus tard');
  game.setCharacter(zoe, 'lait');
  assert.deepEqual(game.taken, ['lait']);
  const all = () => [...game.players.values()].map((p) => p.character);
  assert.equal(new Set(all()).size, 3, `chacun le sien : ${all()}`);

  for (const { id } of CHARACTERS) if (!all().includes(id)) bot(id);
  assert.equal(game.players.size, 10);
  assert.equal(come(tom.character), 'refused', 'à dix, il ne reste rien à donner au bot');
  const wanted = tom.character;
  game.setCharacter(ana, wanted);
  assert.deepEqual([ana.character, tom.character], [wanted, 'lait'], 'à dix, on échange');
  assert.equal(new Set(all()).size, 10);
});

test('faire coucou : de près, une main à la fois, et seulement sous les yeux de qui est là', () => {
  const s = setup(6);
  const [a, b, c, far] = s.healthy;
  const waves = (viewer) => s.game.snapshot(viewer).waves;
  s.gather(a, b, c);
  assert.equal(waves(b), undefined);
  for (const id of [a.id, far.id, 999, undefined]) s.game.wave(a, id);
  assert.equal(waves(a), undefined, 'ni à soi-même, ni à qui est loin, ni à personne');
  s.game.wave(a, b.id);
  s.game.wave(a, c.id);
  assert.deepEqual(waves(c), [[a.id, b.id]]);
  assert.equal(waves(far), undefined);
  s.wait(WAVE_MS);
  assert.equal(waves(c), undefined);

  b.position = { x: 610, y: 640 };
  a.position = { x: 640, y: 640 };
  c.position = { x: 640 + 5.5 * 20, y: 640 };
  s.game.broken = { kind: 'light', held: [] };
  s.game.wave(a, b.id);
  assert.equal(waves(c), undefined, 'dans le noir, on ne voit pas la main de loin');
});

test('un coucou ne trahit pas un moisi, et ne passe pas entre vivants et fantômes', () => {
  const s = setup(6);
  const [mould] = s.moulds;
  const [a, b, c] = s.healthy;
  s.gather(mould, a);
  s.wait(FIRST_COOLDOWN_MS);
  const before = a.messages.length;
  s.game.wave(mould, a.id);
  assert.deepEqual(s.game.snapshot(a).waves, [[mould.id, a.id]]);
  assert.equal(a.messages.length, before, 'rien d’autre n’est dit');
  assert.ok(mould.readyAt <= s.clock.time, 'son attaque reste prête');

  Object.assign(b, { ghost: true, position: { ...a.position } });
  Object.assign(c, { ghost: true, position: { ...a.position } });
  s.game.wave(a, b.id);
  s.game.wave(b, a.id);
  assert.equal(a.wave, null);
  assert.equal(b.wave, null);
  s.wait(WAVE_MS);
  s.game.wave(b, c.id);
  assert.deepEqual(s.game.snapshot(c).waves, [[b.id, c.id]], 'les fantômes se saluent entre eux');
  assert.equal(s.game.snapshot(a).waves, undefined);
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
  assert.equal(s.game.phase, 'lobby', 'chacun doit se redire prêt');
  for (const p of s.players) p.ready = true;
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
  assert.deepEqual(meeting.caller, { name: witness.name, character: witness.character });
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

/** A round in which `kind` has just been sabotaged, everyone being away from everything. */
function setupSabotage(count, kind) {
  const s = setup(count);
  s.gather();
  s.wait(FIRST_SABOTAGE_MS);
  s.game.sabotage(s.moulds[0], kind);
  assert.equal(s.game.broken?.kind, kind);
  return {
    ...s,
    mould: s.moulds[0],
    /** Walks someone there, and has them start. */
    fix(player, place) {
      player.position = { x: PLACES[place].x - 30, y: PLACES[place].y };
      s.game.fix(player, place);
    },
  };
}
const doneBy = (player) => [...player.tasks.values()].filter(Boolean).length;

test('saboter : un moisi vivant, un sabotage à la fois, et pas tout de suite', () => {
  const s = setup(8);
  const [mould, mate] = s.moulds;
  s.wait(FIRST_SABOTAGE_MS - 1);
  s.game.sabotage(mould, 'light');
  assert.equal(s.game.broken, null, 'trop tôt');
  s.wait(1);
  s.game.sabotage(s.healthy[0], 'light');
  for (const bad of [undefined, null, 3, {}, '__proto__', 'bac']) s.game.sabotage(mould, bad);
  assert.equal(s.game.broken, null);
  s.game.sabotage(mould, 'door');
  s.game.sabotage(mate, 'light');
  assert.equal(s.game.broken.kind, 'door');
  const told = lastStatus(s.healthy[0]).sabotage;
  assert.deepEqual(told, { kind: 'door', held: [], warms: DOOR_WARMS_MS }, 'tout le monde est prévenu, sans savoir par qui');
});

test('lumière coupée : les sains voient à 3 cases, le moisi et les fantômes comme avant', () => {
  const s = setupSabotage(6, 'light');
  const [a, b, c] = s.healthy;
  const place = (player, x) => (player.position = { x, y: 640 });
  place(a, 600);
  place(b, 655);
  place(c, 670);
  place(s.mould, 520);
  assert.deepEqual(ids(s.game, a).sort(), [a.id, b.id].sort());
  assert.ok([a, b, c].every((p) => ids(s.game, s.mould).includes(p.id)));

  s.fix(c, 'ampoule');
  s.game.finishFix(c);
  assert.ok(s.game.broken, 'trop vite');
  s.wait(MIN_WORK_MS);
  s.game.finishFix(b);
  assert.ok(s.game.broken, 'il n’y travaillait pas');
  s.game.finishFix(c);
  assert.equal(s.game.broken, null);
  assert.equal(lastStatus(a).sabotage, null);
  assert.ok(ids(s.game, a).includes(s.mould.id));

  s.wait(SABOTAGE_MS - 1);
  s.game.sabotage(s.mould, 'door');
  assert.equal(s.game.broken, null, 'délai entre deux sabotages');
  s.wait(1);
  s.game.sabotage(s.mould, 'door');
  assert.equal(s.game.broken.kind, 'door');
});

test('réparer : sur place, vivant, et partir c’est lâcher', () => {
  const s = setupSabotage(6, 'door');
  const [a, b] = s.healthy;
  s.game.fix(a, 'haute');
  assert.equal(a.fixing, null, 'trop loin');
  s.fix(a, 'haute');
  for (const bad of ['ampoule', 'basse', undefined, null, {}, '__proto__']) s.game.fix(a, bad);
  assert.equal(a.fixing.place, 'haute');
  s.wait(50);
  assert.deepEqual(lastStatus(b).sabotage.held, ['haute']);
  s.game.input(a, { s: 1, x: -100, y: 0 });
  assert.equal(a.fixing, null);
  s.wait(50);
  assert.deepEqual(lastStatus(b).sabotage.held, []);
  a.ghost = true;
  s.fix(a, 'haute');
  assert.equal(a.fixing, null, 'un fantôme ne répare pas');
});

test('la porte se ferme à deux, une personne à chaque poignée, en même temps', () => {
  const s = setupSabotage(6, 'door');
  const [a, b, c] = s.healthy;
  s.fix(a, 'haute');
  s.fix(b, 'haute');
  s.wait(DOOR_PUSH_MS);
  s.wait(DOOR_PUSH_MS);
  assert.ok(s.game.broken, 'deux à la même poignée ne suffisent pas');
  s.fix(c, 'basse');
  s.wait(50);
  s.wait(DOOR_PUSH_MS - 50);
  s.game.disconnect(c, true);
  s.wait(50);
  assert.ok(s.game.broken, 'la connexion perdue lâche la poignée');
  s.fix(s.mould, 'basse');
  s.wait(50);
  s.wait(DOOR_PUSH_MS);
  assert.equal(s.game.broken, null, 'le moisi peut aider');
});

test('la porte ouverte défait une mission de chacun à 30 s, une autre à 45 s, et se referme à 60 s', () => {
  const s = setupSabotage(6, 'door');
  for (const p of s.players) for (const id of [...p.tasks.keys()].slice(0, 3)) p.tasks.set(id, true);
  s.healthy[0].tasks = new Map([['joint', false]]);
  const counts = () => [s.mould, ...s.healthy].map(doneBy);
  s.wait(DOOR_WARMS_MS - 1);
  assert.deepEqual(counts(), [3, 0, 3, 3, 3, 3]);
  s.wait(1);
  assert.deepEqual(counts(), [2, 0, 2, 2, 2, 2], 'celles du moisi aussi');
  assert.equal(lastStatus(s.healthy[1]).sabotage.warms, DOOR_AGAIN_MS);
  assert.equal(lastStatus(s.healthy[1]).tasks.filter(([, done]) => done).length, 2);
  s.wait(DOOR_AGAIN_MS);
  assert.deepEqual(counts(), [1, 0, 1, 1, 1, 1]);
  assert.equal(lastStatus(s.healthy[1]).sabotage.warms, null);
  s.wait(DOOR_SHUTS_MS - DOOR_WARMS_MS - DOOR_AGAIN_MS);
  assert.equal(s.game.broken, null);
  assert.deepEqual(counts(), [1, 0, 1, 1, 1, 1]);
});

test('porte ouverte, les missions finies ne font gagner qu’une fois la porte fermée', () => {
  const s = setupSabotage(5, 'door');
  for (const p of s.healthy) p.tasks = new Map([['bocaux', true], ['givre', p !== s.healthy[0]]]);
  doTask(s, s.healthy[0], 'givre');
  assert.equal(s.game.phase, 'play');
  s.fix(s.healthy[0], 'haute');
  s.fix(s.healthy[1], 'basse');
  s.wait(50);
  s.wait(DOOR_PUSH_MS);
  assert.equal(s.game.result.winner, 'healthy');
});

test('pendant un sabotage, le minuteur est bloqué ; la réunion répare tout et dit qui a réparé', () => {
  const s = setupSabotage(6, 'light');
  const [a, b, victim] = s.healthy;
  s.fix(a, 'ampoule');
  s.wait(MIN_WORK_MS);
  s.game.finishFix(a);
  s.wait(SABOTAGE_MS);
  s.game.sabotage(s.mould, 'door');
  b.position = { x: BELL.x + 55, y: BELL.y };
  s.game.ringBell(b);
  assert.equal(s.game.phase, 'play');
  assert.equal(b.bells, 1);

  s.gather(s.mould, victim, b);
  s.game.kill(s.mould, victim.id);
  s.game.report(b, victim.id);
  assert.equal(s.game.phase, 'meeting');
  assert.equal(s.game.broken, null);
  assert.deepEqual(lastStatus(b).meeting.repairs, [{ kind: 'light', by: [{ name: a.name, character: a.character }] }]);
  s.game.sabotage(s.mould, 'light');
  assert.equal(s.game.broken, null);

  s.wait(MEETING_MS);
  s.wait(VERDICT_MS);
  assert.equal(lastStatus(s.mould).sabotageWait, FIRST_SABOTAGE_MS);
  s.wait(BELL_DELAY_MS);
  b.position = { x: BELL.x + 55, y: BELL.y };
  s.game.ringBell(b);
  assert.deepEqual(lastStatus(b).meeting.repairs, [], 'seulement depuis la réunion précédente');
});

/** A meeting of six: `finder` has just reported the body of `victim`. */
function setupTalk() {
  const s = setup(6);
  const [mould] = s.moulds;
  const [finder, victim, a, b, c] = s.healthy;
  s.wait(FIRST_COOLDOWN_MS);
  s.gather(mould, victim, finder);
  s.game.kill(mould, victim.id);
  s.game.report(finder, victim.id);
  assert.equal(s.game.phase, 'meeting');
  const meeting = (player = a) => lastStatus(player).meeting;
  return { ...s, mould, finder, victim, a, b, c, meeting };
}

test('à la réunion, chaque phrase est entendue de tous, vraie ou fausse', () => {
  const s = setupTalk();
  s.game.say(s.mould, { kind: 'here', room: 'moteur' });
  s.game.say(s.a, { kind: 'saw', player: s.victim.id, room: 'restes' });
  s.game.say(s.b, { kind: 'nothing', player: s.a.id, room: 'bac' });
  const lines = [
    { from: s.mould.id, kind: 'here', room: 'moteur', yes: [], no: [] },
    { from: s.a.id, kind: 'saw', player: s.victim.id, room: 'restes', yes: [], no: [] },
    { from: s.b.id, kind: 'nothing', yes: [], no: [] },
  ];
  for (const player of s.players) assert.deepEqual(s.meeting(player).lines, lines, player.name);
});

test('une phrase incomplète, d’un fantôme ou hors réunion ne se dit pas', () => {
  const s = setupTalk();
  const { a, b, victim } = s;
  const bad = [
    undefined, null, 'here', {}, { kind: '__proto__' }, { kind: ['nothing'] }, { kind: 'here' }, { kind: 'here', room: 'couloir' },
    { kind: 'here', room: ['moteur'] }, { kind: 'saw', player: b.id }, { kind: 'saw', room: 'moteur' }, { kind: 'saw', player: 999, room: 'moteur' },
    { kind: 'suspect', player: a.id }, { kind: 'suspect', player: victim.id }, { kind: 'ask', player: victim.id }, { kind: 'body', room: 'moteur' },
  ];
  for (const said of bad) s.game.say(a, said);
  s.game.say(victim, { kind: 'nothing' });
  assert.deepEqual(s.meeting().lines, []);
  assert.deepEqual(s.meeting().speak, { left: SAY_EACH, wait: 0, asked: false, body: false });
  assert.equal(s.meeting(victim).speak, null, 'un fantôme écoute');

  assert.equal(s.meeting(s.finder).speak.body, true, 'seul celui qui l’a signalé dit où était le corps');
  s.game.say(s.finder, { kind: 'body', room: 'restes' });
  assert.equal(s.meeting().lines.length, 1);

  s.wait(MEETING_MS);
  assert.equal(s.game.phase, 'verdict');
  s.game.say(a, { kind: 'nothing' });
  assert.equal(s.meeting().lines.length, 1);
  assert.equal(s.meeting().speak, null);
  s.wait(VERDICT_MS);
  s.game.say(a, { kind: 'nothing' });
  assert.equal(s.game.phase, 'play');
});

test('cinq phrases par réunion, espacées ; répondre à « Où étais-tu ? » ne compte pas', () => {
  const s = setupTalk();
  const { a, b } = s;
  const said = () => s.meeting().lines.filter((line) => line.from === a.id).length;
  s.game.say(a, { kind: 'nothing' });
  s.wait(SAY_GAP_MS - 1);
  s.game.say(a, { kind: 'nothing' });
  assert.equal(said(), 1, 'trop tôt');
  assert.deepEqual(s.meeting().speak, { left: SAY_EACH - 1, wait: SAY_GAP_MS, asked: false, body: false });
  for (let i = 0; i < 9; i++) {
    s.wait(SAY_GAP_MS);
    s.game.say(a, { kind: 'here', room: 'moteur' });
  }
  assert.equal(said(), SAY_EACH);

  s.game.vote(a, BLANK);
  s.game.say(b, { kind: 'ask', player: a.id });
  assert.equal(s.meeting().speak.asked, true);
  s.game.say(a, { kind: 'nothing' });
  assert.equal(said(), SAY_EACH, 'seule la réponse est offerte');
  s.game.say(a, { kind: 'here', room: 'restes' });
  assert.equal(said(), SAY_EACH + 1, 'même après avoir voté');
  s.wait(SAY_GAP_MS);
  s.game.say(a, { kind: 'here', room: 'restes' });
  assert.equal(said(), SAY_EACH + 1, 'une réponse par question');
});

test('vrai ou faux : à la phrase d’un autre, pas à une question, et l’on peut se raviser', () => {
  const s = setupTalk();
  const { a, b, victim } = s;
  s.game.say(b, { kind: 'here', room: 'moteur' });
  s.wait(SAY_GAP_MS);
  s.game.say(b, { kind: 'ask', player: a.id });
  for (const bad of [undefined, null, {}, { line: 0 }, { line: 9, yes: true }, { line: '0', yes: true }, { line: 0, yes: 1 }, { line: 1, yes: true }]) s.game.answer(a, bad);
  s.game.answer(b, { line: 0, yes: true });
  s.game.answer(victim, { line: 0, yes: true });
  assert.deepEqual([s.meeting().lines[0].yes, s.meeting().lines[0].no], [[], []]);

  s.game.answer(a, { line: 0, yes: true });
  s.wait(ANSWER_GAP_MS);
  s.game.answer(a, { line: 0, yes: false });
  s.game.answer(s.c, { line: 0, yes: false });
  assert.deepEqual([s.meeting().lines[0].yes, s.meeting().lines[0].no], [[], [a.id, s.c.id]]);
  assert.equal(s.meeting().speak.left, SAY_EACH, 'cela ne coûte aucune phrase');
});

test('ce qu’a dit un joueur qui quitte la réunion reste, et personne ne dit plus où était le corps à sa place', () => {
  const s = setupTalk();
  const { a, b, finder } = s;
  s.game.say(finder, { kind: 'here', room: 'restes' });
  s.game.answer(a, { line: 0, yes: true });
  s.game.disconnect(finder, false);
  assert.equal(s.game.phase, 'meeting');
  const [line] = s.meeting().lines;
  assert.deepEqual([line.from, line.yes], [finder.id, [a.id]]);
  assert.equal(s.meeting().caller.name, finder.name);
  s.game.say(a, { kind: 'suspect', player: finder.id });
  s.game.say(a, { kind: 'ask', player: finder.id });
  s.game.say(b, { kind: 'body', room: 'restes' });
  assert.equal(s.meeting().lines.length, 1);
});
