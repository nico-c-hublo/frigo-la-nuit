// What makes the classic mode: a mould eliminates the others, the vote throws out for good, and the round
// ends when one side is gone or the fridge is cold. All the rest, common to every mode, is in game.js.
// The model for another mode: the hooks that only some of them need are listed in game.js, see `mode`.
import { BELLS, COLD, mouldCount } from '../shared/rules.js';

export const classic = {
  id: 'classic',
  mouldCount,
  bells: BELLS,

  /** From 0 to 1: how far the tasks have brought the fridge back to 4 °C. Those of the moulds do not count. */
  progress(players) {
    const tasks = players.filter((p) => !p.mould).flatMap((p) => [...p.tasks.values()]);
    return tasks.length ? tasks.filter(Boolean).length / tasks.length : 0;
  },

  /** The game has already checked that `player` may attack, and is close enough. */
  attack: (game, player, target) => game.eliminate(player, target),

  /** The vote has chosen. */
  throwOut(game, player) {
    player.ghost = true;
  },

  /** What the whole table learns from it. `player` is undefined when nobody leaves. */
  reveal: (game, player) => ({ wasMould: player?.mould ?? null, mouldsLeft: game.moulds.filter((p) => !p.ghost).length }),

  /** What everyone may know of the round, moulds and TV included. */
  overview: (game) => ({ moulds: game.moulds.length }),

  /** {winner, reason}, or null while the round goes on. `healthy` and `moulds`: how many are left. */
  outcome({ healthy, moulds, progress, isDoorOpen }) {
    if (!moulds) return { winner: 'healthy', reason: 'Il n’y a plus de moisi dans le frigo.' };
    if (moulds >= healthy) return { winner: 'mould', reason: 'Il ne reste plus assez d’aliments sains.' };
    if (progress === 1 && !isDoorOpen) return { winner: 'healthy', reason: `Le frigo est revenu à ${COLD} °C.` };
    return null;
  },
};
