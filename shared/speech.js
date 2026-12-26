// What can be said at a meeting: the same ready-made sentences for everybody, bots included.
import { atRoom } from './map.js';

// `needs`: what completes the sentence, in the order it is asked. `label`: its button. `mode`: the only one it is for.
export const PHRASES = {
  body: { mode: 'classic', label: 'Le corps était…', needs: ['room'], tell: ({ room }) => `Le corps était ${room}.` }, // only whoever found it
  here: { label: 'J’étais…', needs: ['room'], tell: ({ room }) => `Quand ça a sonné, j’étais ${room}.` },
  saw: { label: 'J’ai vu…', needs: ['player', 'room'], tell: ({ name, room }) => `J’ai vu ${name} ${room}.` },
  near: { mode: 'contamination', label: 'J’ai été contaminé près de…', needs: ['player'], tell: ({ name }) => `J’ai été contaminé, et ${name} était tout près.` },
  attack: { mode: 'classic', label: 'J’ai vu attaquer…', needs: ['player'], tell: ({ name }) => `J’ai vu ${name} attaquer !` },
  suspect: { label: 'Je soupçonne…', needs: ['player'], tell: ({ name }) => `Je soupçonne ${name}.` },
  trust: { label: 'Je fais confiance à…', needs: ['player'], tell: ({ name }) => `Je fais confiance à ${name}.` },
  ask: { label: 'Où étais-tu… ?', needs: ['player'], tell: ({ name }) => `Où étais-tu, ${name} ?` },
  nothing: { label: 'Je n’ai rien vu', needs: [], tell: () => 'Je n’ai rien vu.' },
};

/** The kinds one can say in this mode. */
export const phrasesOf = (mode) => Object.keys(PHRASES).filter((kind) => (PHRASES[kind].mode ?? mode) === mode);

/** The sentence in full. `nameOf` gives the name of a player from their id. */
export const tell = ({ kind, player, room }, nameOf) =>
  PHRASES[kind].tell({ name: player === undefined ? '' : nameOf(player), room: room === undefined ? '' : atRoom(room) });

/** One answers « C’est vrai » or « C’est faux » to a statement, not to a question. */
export const canAnswer = (kind) => kind !== 'ask';
