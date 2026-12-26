// What the phones and the TV say in the same words.
import { recipeOf } from '/shared/characters.js';

export const names = (list) => new Intl.ListFormat('fr').format(list);

export const degrees = (temperature) => `${temperature.toLocaleString('fr')} °C`;

/** Why everyone is there. */
export const tellMeeting = ({ caller, body }) =>
  body
    ? { title: 'Corps signalé', reason: `${caller} a trouvé ${body.name} : ${recipeOf(body.character)}.` }
    : { title: 'Réunion au minuteur', reason: `${caller} a quelque chose à dire.` };

/** « Maki a changé l’ampoule. Lait et Brie ont fermé la porte. » The mould may well be among them. */
export const tellRepairs = (repairs) =>
  repairs
    .map(({ kind, by }) => `${names(by)} ${by.length > 1 ? 'ont' : 'a'} ${kind === 'door' ? 'fermé la porte' : 'changé l’ampoule'}.`)
    .join(' ');

/** `text` is what everyone learns from it. */
export function tellVerdict({ ejected, name, wasMould, mouldsLeft }) {
  if (ejected === null) return { title: 'Personne ne sort', text: 'Pas de majorité : le moisi court toujours.', tone: 'healthy' };
  const left = mouldsLeft ? ` Il en reste ${mouldsLeft}.` : '';
  return {
    title: `${name} part à la poubelle`,
    text: wasMould ? `C’était bien un moisi !${left}` : 'C’était un aliment sain. Le moisi est toujours là.',
    tone: wasMould ? 'healthy' : 'mould',
  };
}

export function tellResult({ winner, reason, moulds }) {
  const who = names(moulds.map((m) => m.name));
  const reveal = moulds.length ? `\n${moulds.length > 1 ? 'Les moisis étaient' : 'Le moisi était'} ${who}.` : '';
  return { title: winner === 'mould' ? 'Le moisi a gagné' : 'Le frigo est sauvé', text: reason + reveal, tone: winner };
}

export const picture = (name, className = '') => Object.assign(new Image(), { src: `/sprites/${name}.svg`, alt: '', className });

/** Someone falling into the bin. */
export function binOf(character) {
  const bin = document.createElement('div');
  bin.className = 'bin';
  bin.append(picture('poubelle-dos'), picture(`${character}-idle`, 'thrown'), picture('poubelle'));
  return bin;
}
