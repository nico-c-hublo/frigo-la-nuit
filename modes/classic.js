// What makes the classic mode: a mould eliminates the others, the vote throws out for good, and the round
// ends when one side is gone or the fridge is cold. All the rest, common to every mode, is in game.js.
import { COLD, mouldCount } from '../shared/rules.js';

export const classic = {
  mouldCount,

  /** Do the tasks of this player bring the fridge back to 4 °C? */
  counts: (player) => !player.mould,

  /** The game has already checked that `player` may attack, and is close enough. */
  attack: (game, player, target) => game.eliminate(player, target),

  /** The vote has chosen. */
  throwOut(player) {
    player.ghost = true;
  },

  /** {winner, reason}, or null while the round goes on. `healthy` and `moulds`: how many are left. */
  outcome({ healthy, moulds, progress, isDoorOpen }) {
    if (!moulds) return { winner: 'healthy', reason: 'Il n’y a plus de moisi dans le frigo.' };
    if (moulds >= healthy) return { winner: 'mould', reason: 'Il ne reste plus assez d’aliments sains.' };
    if (progress === 1 && !isDoorOpen) return { winner: 'healthy', reason: `Le frigo est revenu à ${COLD} °C.` };
    return null;
  },
};
