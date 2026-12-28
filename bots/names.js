import { plainName } from '../shared/names.js';

// Names that people could have typed, so that nothing gives the bots away. 14 characters at most, like
// everybody. None is a character's: « Lait accuse Tomate » is confusing enough.
export const NAMES = [
  'Léa', 'max', 'Zoé', 'Tom', 'juju', 'Inès', 'Hugo', 'Manon', 'sam', 'Nina', 'Théo', 'Lulu', 'Yanis', 'clem', 'Momo',
  'Sarah', 'Gab', 'Aya', 'Loulou', 'Eliott', 'mimi', 'Rayan', 'Chloé', 'Jo', 'Titi', 'Alex', 'Lina', 'nono', 'Fanny',
  'Kev', 'Zaza', 'Bibi', 'Malik', 'Camille', 'Pau', 'Noémie', 'MrFrigo', 'la miette', 'Dodo', 'xX_Givre_Xx',
];

/** Those that nobody has. */
export function freeNames(taken) {
  const known = new Set(taken.map(plainName));
  return NAMES.filter((name) => !known.has(plainName(name)));
}
