// The full-screen notices of the phone: a face, one word, and what it means in drawings.
import { recipeOf } from '/shared/characters.js';
import { binOf } from './characters/ejection.js';
import { icon } from './icons.js';
import { object, strip } from './pictograms.js';
import { picture, tellResult, tellVerdict } from './tell.js';

const DURATION_MS = 4500;
const chores = () => ['thermostat', 'bocaux', 'grille'].map(object);

/** `mates`: the characters of the accomplices. */
export function roleNotice({ character, mould, mates }) {
  if (!mould) {
    return {
      art: [picture(`${character}-idle`)],
      title: 'Frais !',
      strips: [strip(...chores(), icon('go'), icon('cold')), strip(icon('mould'), icon('go'), picture('poubelle'))],
      spoken: 'Finis tes missions pour refroidir le frigo, et démasque le moisi.',
      tone: 'healthy',
      duration: DURATION_MS,
    };
  }
  return {
    art: [picture(`${character}-mould`)],
    title: 'Moisi !',
    strips: [
      strip(picture(`${character === 'oeuf' ? 'carotte' : 'oeuf'}-idle`), icon('go'), icon('bite')),
      strip(icon('eye'), icon('never')),
      ...mates.map((mate) => strip(picture(`${mate}-mould`), icon('heart'))),
    ],
    spoken: 'Élimine les autres sans te faire voir. Tes missions ne comptent pas.',
    tone: 'mould',
    duration: DURATION_MS,
  };
}

/** `counts`: do the tasks of this ghost still bring the fridge back to 4 °C? */
const ghostStrips = (character, counts) => [
  strip(picture(`${character}-ghost`), ...(counts ? [...chores(), icon('go'), icon('cold')] : [icon('eye')])),
];

export const deathNotice = (character) => ({
  art: [picture(`${character}-dead`)],
  title: 'Fantôme !',
  strips: ghostStrips(character, true),
  text: `Recette du jour : ${recipeOf(character)}.`,
  spoken: 'Le moisi t’a eu. Tu vois tout, tu traverses les murs, et tes missions comptent toujours.',
  tone: 'mould',
  duration: DURATION_MS,
});

/** `isMe`: we are the one thrown out. */
export function verdictNotice(verdict, isMe) {
  const { ejected, name, character, wasMould, mouldsLeft } = verdict;
  const { title, text, tone } = tellVerdict(verdict);
  const left = Array.from({ length: mouldsLeft }, () => icon('mould'));
  const told = { spoken: `${title}. ${text}`, tone };
  if (ejected === null) return { ...told, art: [picture('poubelle')], title: 'Personne', strips: [strip(icon('ask'), ...left)] };
  return {
    ...told,
    art: [binOf(character)],
    title: name,
    strips: [
      strip(picture(`${character}-${wasMould ? 'mould' : 'idle'}`), icon(wasMould ? 'check' : 'no')),
      ...(left.length ? [strip(icon('ask'), ...left)] : []),
      ...(isMe ? ghostStrips(character, !wasMould) : []),
    ],
  };
}

export function resultNotice(result, isMould) {
  const { title, text, tone } = tellResult(result);
  const won = (result.winner === 'mould') === isMould;
  return {
    art: result.moulds.map((m) => picture(`${m.character}-mould`)),
    title: won ? 'Gagné !' : 'Perdu !',
    strips: [strip(icon(result.winner === 'mould' ? 'mould' : 'cold'), icon('check'))],
    text: result.moulds.map((m) => m.name).join(' · '),
    spoken: `${title}. ${text}`,
    tone,
  };
}
