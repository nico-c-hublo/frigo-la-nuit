// Rooms, objects and sentences as drawings: the same ones on the buttons, on the map and at the meetings.
import { DECOR, ROOMS } from '/shared/map.js';
import { icon } from './icons.js';
import { picture } from './tell.js';

const SPRITES = new Map(DECOR.map(({ id, sprite }) => [id ?? sprite, sprite])); // the two handles look the same

/** The drawing of something in the fridge, from its name in map.js. */
export const spriteOf = (id) => `decor/${SPRITES.get(id) ?? id}`;
export const object = (id) => picture(spriteOf(id));

/** On the plan, a handle is next to a task: units to move its tile by, to keep them apart. */
export const NUDGE = { haute: -60, basse: 110 };

/** What makes each room easy to tell from the others. */
export const EMBLEMS = {
  congelateur: 'glacons',
  plafonnier: 'ampoule',
  condiments: 'bocaux',
  ventilateur: 'ventilateur',
  etagere: 'minuteur',
  oeufs: 'oeufs',
  moteur: 'moteur',
  restes: 'restes',
  bouteilles: 'bouteilles',
  bac: 'radis',
};
export function roomTile(id) {
  const tile = document.createElement('span');
  tile.className = 'room-tile';
  tile.style.background = ROOMS[id].color;
  tile.append(object(EMBLEMS[id]));
  return tile;
}

/** The icon of each mode of shared/modes.js: what is to be feared there. */
export const MODE_SIGNS = { classic: 'bite', contamination: 'sick' };

/** For each sentence of shared/speech.js: its drawing, and the one or two words under it. */
export const SIGNS = {
  body: { icon: null, word: 'Trouvé' }, // the body itself
  here: { icon: 'pin', word: 'J’étais' },
  saw: { icon: 'eye', word: 'J’ai vu' },
  near: { icon: 'sick', word: 'Contaminé' },
  attack: { icon: 'bite', word: 'Il mord !' },
  suspect: { icon: 'point', word: 'C’est lui ?' },
  trust: { icon: 'heart', word: 'Gentil' },
  ask: { icon: 'ask', word: 'Où ?' },
  nothing: { icon: 'blind', word: 'Rien vu' },
};
/** `victim`: the character lying there, for the sentence about the body. */
export const sign = (kind, victim) => (SIGNS[kind].icon ? icon(SIGNS[kind].icon) : picture(`${victim ?? 'carotte'}-dead`));

/** A whole sentence: what, who, where. `characterOf` gives a character from the id of a player. */
export const spell = ({ kind, player, room }, characterOf, victim) => [
  sign(kind, victim),
  ...(player === undefined ? [] : [picture(`${characterOf(player)}-idle`)]),
  ...(room === undefined ? [] : [roomTile(room)]),
];

/** Drawings that go together, in a light box. */
export function strip(...drawings) {
  const box = document.createElement('span');
  box.className = 'strip';
  box.append(...drawings);
  return box;
}

/** The same thing in words, for screen readers. */
export const spoken = (text) => Object.assign(document.createElement('span'), { className: 'spoken', textContent: text });
