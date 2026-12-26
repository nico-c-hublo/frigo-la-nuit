// When the room hears something. In a living room everyone hears everything: a sound may only come from what the
// whole room is told, never from a kill, a finished task or a repair under way. So this file only knows the
// messages sent to the TV. No sound here: `play(id, options)` and `hush(id)` do it, see sounds/player.js.
const PRESSING_MS = 3400; // the ticks that quicken before a task is undone
const LAST_SECONDS_MS = 5000; // of the vote, or of a night
const AHEAD_MS = 400; // more than between two calls of `tick`
const FALLS_S = 1.55; // into the bin, for the clang to come with the picture: see `bin` in characters/styles/demarche.js
const SHUTS_S = 1.95; // the door of the freezer: see `freeze` in characters/contamination/demarche.js
const TELLS_S = 3.2; // then, was it a mould?

/** What has just happened, between two messages in a row. */
function changes(before, now) {
  if (now.phase !== before.phase) {
    if (now.phase === 'meeting') return [now.meeting.body ? 'corps' : 'minuteur'];
    if (now.phase === 'over') return [now.result.winner === 'mould' ? 'perdu' : 'sauve'];
    if (now.phase === 'play' && before.phase !== 'verdict') return ['debut'];
    return [];
  }
  if (now.phase !== 'play' || now.sabotage?.kind === before.sabotage?.kind) return [];
  if (!now.sabotage) return ['repare'];
  return [now.sabotage.kind === 'door' ? 'porte' : 'lumiere'];
}

export function createEars({ play, hush }) {
  let before = null; // null: a TV that comes in the middle of a round does not catch up on what it missed
  let known = null; // ids of the players
  let isHumming = false;

  /** Starts `lasts` ms before the end, once, and stops if the end is called off. */
  function countdown(id, lasts) {
    let isOn = false;
    return (left) => {
      const isNear = left !== null && left <= lasts + AHEAD_MS;
      if (isNear === isOn) return;
      isOn = isNear;
      if (!isNear) hush(id);
      else if (left >= lasts) play(id, { after: (left - lasts) / 1000 });
    };
  }
  const pressing = countdown('presse', PRESSING_MS);
  const lastSeconds = countdown('tictac', LAST_SECONDS_MS);

  return {
    overview(now) {
      if (before) for (const id of changes(before, now)) play(id);
      before = now;
      // The motor stops with the light: the silence is heard too.
      const hums = now.phase === 'play' && now.sabotage?.kind !== 'light';
      if (hums === isHumming) return;
      isHumming = hums;
      if (hums) play('ambiance');
      else hush('ambiance');
    },
    roster({ phase, players }) {
      const isNew = known && players.some(({ id }) => !known.has(id));
      known = new Set(players.map(({ id }) => id));
      if (isNew && phase !== 'play') play('arrivee');
    },
    /** ms before the open door undoes a task, and before the end of the vote or of the night; null when there is no such thing. */
    tick({ warms, left }) {
      pressing(before?.phase === 'play' ? warms : null);
      lastSeconds(['meeting', 'play'].includes(before?.phase) ? left : null);
    },
    vote: (rank) => play('vote', { rank }),
    verdict({ ejected, isFrozen, wasSource, wasMould }) {
      if (ejected === null) return play('personne', { after: 0.3 });
      play('poubelle', { after: isFrozen ? SHUTS_S : FALLS_S });
      play((isFrozen ? wasSource : wasMould) ? 'moisi' : 'sain', { after: TELLS_S });
    },
    film: (kind) => (kind === 'kill' || kind === 'infect') && play('film'),
    /** The browser has just allowed the sound: only what goes on is worth starting. */
    wake: () => isHumming && play('ambiance'),
    /** The connection is lost: silence, and what comes next is not the continuation of what was known. */
    forget() {
      before = null;
      known = null;
      pressing(null);
      lastSeconds(null);
      if (isHumming) hush('ambiance');
      isHumming = false;
    },
  };
}
