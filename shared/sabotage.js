// What a mould can break from afar, and where the others go to repair it.
import { baseOf } from './map.js';

// `places` must all be held at the same time.
export const SABOTAGES = {
  light: { title: 'Griller l’ampoule', alarm: 'Lumière coupée !', places: ['ampoule'] },
  door: { title: 'Ouvrir la porte', alarm: 'Porte ouverte !', places: ['haute', 'basse'] },
};

export const BULB = 'ampoule'; // the only place with a gesture of its own; one leans on the handles
export const PLACES = {
  ampoule: { room: 'plafonnier', title: 'Changer l’ampoule', verb: 'Changer', ...baseOf('ampoule') },
  haute: { room: 'condiments', title: 'Poignée haute', verb: 'Pousser', ...baseOf('haute') },
  basse: { room: 'bouteilles', title: 'Poignée basse', verb: 'Pousser', ...baseOf('basse') },
};
