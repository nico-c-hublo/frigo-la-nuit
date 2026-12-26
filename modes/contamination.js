// What makes the contamination mode: one source, the same for the whole round, contaminates whoever it stays close
// to. They learn it later, without knowing from whom, and turn mouldy after the next meeting, for good. A round is
// a few nights, each one ended by the egg timer; the vote sends to the freezer for the next one.
import { TILE } from '../shared/map.js';
import { MODES } from '../shared/modes.js';
import { COLD, COLD_SHARE, CONTACT_MS, KILL_RANGE, LEARN_MS, NIGHTS, NIGHT_MS, SPREAD_COOLDOWN_MS, TASKS_EACH } from '../shared/rules.js';
import { canSee } from '../shared/vision.js';

const finished = (player) => [...player.tasks.values()].filter(Boolean).length;

/** The settings are only there to be compared, see tools/bench.js. */
export function createContamination({ nights = NIGHTS, nightMs = NIGHT_MS, contactMs = CONTACT_MS, cooldownMs = SPREAD_COOLDOWN_MS, learnMs = LEARN_MS, coldShare = COLD_SHARE } = {}) {
  let source = null; // the player
  let night = 0;
  let endsAt = 0;
  let metAt = 0; // when the last meeting began
  let contact = null; // {target, since}: whom the source has to stay close to
  const germs = new Map(); // contaminated, not mouldy yet: player -> {learnsAt, isKnown}
  const banked = new Map(); // turned: player -> the tasks they had done before

  function follow(game) {
    const { target, since } = contact;
    if (!game.players.has(target.id) || !canSee(source.position, target.position, KILL_RANGE + TILE)) {
      contact = null;
      game.onEvent('missed', { who: source.id, target: target.id });
      return game.tell(source);
    }
    if (game.now() - since < contactMs) return;
    contact = null;
    source.readyAt = game.now() + cooldownMs;
    germs.set(target, { learnsAt: game.now() + learnMs[0] + game.random() * (learnMs[1] - learnMs[0]), isKnown: false });
    const { x, y } = target.position;
    game.onEvent('infect', { who: source.id, target: target.id, x: Math.round(x), y: Math.round(y) });
    game.tell(source); // and nobody else: even a message that says nothing new would give it away
  }

  function turn(game, player) {
    germs.delete(player);
    banked.set(player, finished(player));
    Object.assign(player, { mould: true, readyAt: Infinity }); // only the source contaminates
    game.onEvent('turn', { who: player.id });
  }

  return {
    id: 'contamination',
    isSilent: MODES.contamination.isSilent,
    bells: 0,
    mouldCount: () => 1,

    start(game) {
      [source] = game.moulds;
      night = 1;
      endsAt = game.now() + nightMs;
      contact = null;
      germs.clear();
      banked.clear();
    },

    attack(game, player, target) {
      if (contact || germs.has(target)) return;
      contact = { target, since: game.now() };
      game.onEvent('contact', { who: player.id, target: target.id });
      game.tell(player);
    },

    tick(game) {
      if (contact) follow(game);
      for (const [player, germ] of germs) {
        if (germ.isKnown || game.now() < germ.learnsAt) continue;
        germ.isKnown = true;
        game.onEvent('learn', { who: player.id });
        game.tell(player);
      }
      if (game.now() >= endsAt) game.gather();
    },

    meet(game) {
      metAt = game.now();
      contact = null;
    },

    /** The cold also cures those who have not turned yet. */
    throwOut(game, player) {
      game.freeze(player);
      germs.delete(player);
    },

    /** That it was mouldy without being the source, only the moulds know. */
    reveal: (game, player) => ({ isFrozen: true, wasSource: player ? player === source : null }),

    resume(game) {
      night += 1;
      endsAt = game.now() + nightMs;
      if (night > nights || source.frozen) return;
      for (const [player, germ] of [...germs]) {
        if (germ.isKnown) turn(game, player);
        else germ.learnsAt += game.now() - metAt; // the meeting does not count
      }
      for (const player of banked.keys()) player.readyAt = Infinity;
      game.onEvent('night', { night });
    },

    /** What was done before turning still counts, what is done afterwards does not. */
    progress(players) {
      const others = players.filter((p) => p !== source);
      const done = others.reduce((sum, p) => sum + (banked.get(p) ?? finished(p)), 0);
      return others.length ? Math.min(1, done / (coldShare * TASKS_EACH * others.length)) : 0;
    },

    outcome({ game, progress }) {
      const players = [...game.players.values()];
      if (!players.includes(source)) return { winner: 'healthy', reason: 'La souche a quitté le frigo.' };
      if (source.frozen) return { winner: 'healthy', reason: 'La souche est au congélateur.' };
      if (players.every((p) => p.mould)) return { winner: 'mould', reason: 'Tout le frigo a moisi.' };
      if (night <= nights) return null;
      if (progress >= 1) return { winner: 'healthy', reason: `Au matin, le frigo est à ${COLD} °C.` };
      return { winner: 'mould', reason: 'Au matin, le frigo est encore trop chaud.' };
    },

    overview: (game) =>
      ['play', 'meeting', 'verdict'].includes(game.phase)
        ? { night: { number: night, of: nights, left: game.phase === 'play' ? Math.max(0, Math.round(endsAt - game.now())) : 0 } }
        : {},

    /** For this player only. */
    about: (game, player) => ({
      ...(player.mould && { source: source.id }),
      ...(player === source && {
        marked: [...germs.keys()].map((p) => p.id),
        contact: contact && { id: contact.target.id, left: Math.max(0, Math.round(contact.since + contactMs - game.now())) },
      }),
      ...(germs.get(player)?.isKnown && { sick: true }),
    }),

    /** Once the round is over. */
    unmask: (player) => ({ isSource: player === source }),
  };
}
