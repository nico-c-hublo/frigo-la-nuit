// What the phones and the TV say in the same words.
import { recipeOf } from '/shared/characters.js';

export const names = (list) => new Intl.ListFormat('fr').format(list);

export const degrees = (temperature) => `${temperature.toLocaleString('fr')} °C`;

/** Why everyone is there. `night` is the one that ends, when it is what rang. */
export const tellMeeting = ({ caller, body }, night) =>
  !caller
    ? { title: `Fin de la nuit ${night.number} sur ${night.of}`, reason: 'Le minuteur a sonné.' }
  : body
    ? { title: 'Corps signalé', reason: `${caller.name} a trouvé ${body.name} : ${recipeOf(body.character)}.` }
    : { title: 'Réunion au minuteur', reason: `${caller.name} a quelque chose à dire.` };

/** « Maki a changé l’ampoule. Lait et Brie ont fermé la porte. » The mould may well be among them. */
export const tellRepairs = (repairs) =>
  repairs
    .map(({ kind, by }) => `${names(by.map((p) => p.name))} ${by.length > 1 ? 'ont' : 'a'} ${kind === 'door' ? 'fermé la porte' : 'changé l’ampoule'}.`)
    .join(' ');

/** `text` is what everyone learns from it. */
export function tellVerdict({ ejected, name, isFrozen, wasSource, wasMould, mouldsLeft }) {
  if (isFrozen) {
    if (ejected === null) return { title: 'Personne au congélateur', text: 'Pas de majorité : la souche court toujours.', tone: 'healthy' };
    return {
      title: `${name} passe la nuit au congélateur`,
      text: wasSource ? 'C’était la souche !' : 'Ce n’était pas la souche : elle est toujours là.',
      tone: wasSource ? 'healthy' : 'mould',
    };
  }
  if (ejected === null) return { title: 'Personne ne sort', text: 'Pas de majorité : le moisi court toujours.', tone: 'healthy' };
  const left = mouldsLeft ? ` Il en reste ${mouldsLeft}.` : '';
  return {
    title: `${name} part à la poubelle`,
    text: wasMould ? `C’était bien un moisi !${left}` : 'C’était un aliment sain. Le moisi est toujours là.',
    tone: wasMould ? 'healthy' : 'mould',
  };
}

/** Those the source has won over, or an empty text. */
export function tellTurned(moulds) {
  const others = moulds.filter((m) => !m.isSource).map((m) => m.name);
  return others.length ? `${others.length > 1 ? 'Devenus moisis' : 'Devenu moisi'}\u00a0: ${names(others)}.` : '';
}

export function tellResult({ winner, reason, moulds }) {
  const title = winner === 'mould' ? 'Le moisi a gagné' : 'Le frigo est sauvé';
  const source = moulds.find((m) => m.isSource);
  if (source) return { title, text: [reason, `La souche était ${source.name}.`, tellTurned(moulds)].join('\n').trimEnd(), tone: winner };
  const who = names(moulds.map((m) => m.name));
  const reveal = moulds.length ? `\n${moulds.length > 1 ? 'Les moisis étaient' : 'Le moisi était'} ${who}.` : '';
  return { title, text: reason + reveal, tone: winner };
}

export const picture = (name, className = '') => Object.assign(new Image(), { src: `/sprites/${name}.svg`, alt: '', className });
