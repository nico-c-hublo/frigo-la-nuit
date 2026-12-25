// `recipe` is what is left of them once eliminated.
export const CHARACTERS = [
  { id: 'carotte', name: 'La carotte', recipe: 'carotte en rondelles' },
  { id: 'oeuf', name: 'L’œuf', recipe: 'œuf au plat' },
  { id: 'lait', name: 'Le lait', recipe: 'lait renversé' },
  { id: 'tomate', name: 'La tomate', recipe: 'sauce tomate' },
  { id: 'fromage', name: 'Le fromage', recipe: 'fromage râpé' },
  { id: 'aubergine', name: 'L’aubergine', recipe: 'tranches d’aubergine' },
  { id: 'brocoli', name: 'Le brocoli', recipe: 'bouquets de brocoli' },
  { id: 'yaourt', name: 'Le yaourt', recipe: 'yaourt renversé' },
  { id: 'maki', name: 'Le maki', recipe: 'maki déroulé' },
  { id: 'chocolat', name: 'Le chocolat', recipe: 'carrés de chocolat' },
];

export const isCharacter = (id) => CHARACTERS.some((c) => c.id === id);
export const recipeOf = (id) => CHARACTERS.find((c) => c.id === id)?.recipe ?? '';
