// The full-screen notices of the phone: a face, one word, and what it means in drawings.
import { recipeOf } from '/shared/characters.js';
import { binOf, freezerOf, turningOf } from './characters/ejection.js';
import { CHOSEN } from './effects/chosen.js';
import { hauntOf, partyOf } from './effects/portraits.js';
import { isCalm } from './effects/stage.js';
import { icon } from './icons.js';
import { object, strip } from './pictograms.js';
import { picture, tellResult, tellTurned, tellVerdict } from './tell.js';

const DURATION_MS = 4500;
const LONGER_MS = 7000; // more to look at, and in the middle of the round
const chores = () => ['thermostat', 'bocaux', 'grille'].map(object);

const other = (character) => picture(`${character === 'oeuf' ? 'carotte' : 'oeuf'}-idle`);

/** `mates`: the characters of the accomplices. */
export function roleNotice({ mode, character, mould, mates }) {
  if (mode === 'contamination') return (mould ? sourceNotice : freshNotice)(character);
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
      strip(other(character), icon('go'), icon('bite')),
      strip(icon('eye'), icon('never')),
      ...mates.map((mate) => strip(picture(`${mate}-mould`), icon('heart'))),
    ],
    spoken: 'Élimine les autres sans te faire voir. Tes missions ne comptent pas.',
    tone: 'mould',
    duration: DURATION_MS,
  };
}

const freshNotice = (character) => ({
  art: [picture(`${character}-idle`)],
  title: 'Frais !',
  strips: [strip(...chores(), icon('go'), icon('cold'), icon('sun')), strip(icon('mould'), icon('go'), icon('freezer'))],
  spoken: 'Finis tes missions pour que le frigo soit froid au matin. Une souche contamine ceux qui restent près d’elle : trouvez-la, et envoyez-la au congélateur.',
  tone: 'healthy',
  duration: DURATION_MS,
});

const sourceNotice = (character) => ({
  art: [picture(`${character}-mould`)],
  title: 'La souche !',
  strips: [strip(other(character), icon('go'), icon('sick')), strip(icon('freezer'), icon('never'))],
  spoken: 'Reste trois secondes près de quelqu’un pour le contaminer. Tu es seul à le savoir. Évite le congélateur.',
  tone: 'mould',
  duration: DURATION_MS,
});

/** After a meeting, those who were contaminated change side: what they can do now, then with whom. `source` and `mates` are {name, character}. */
export const turnNotice = ({ character, source, mates }) => ({
  art: [turningOf(character)],
  title: 'Moisi !',
  strips: [
    strip(other(character), icon('go'), icon('sick')),
    strip(icon('map'), icon('go'), icon('dark'), object('haute')),
    strip(icon('sick'), icon('go'), picture(`${source.character}-mould`), icon('heart')),
    ...(mates.length ? [strip(...mates.map((mate) => picture(`${mate.character}-mould`)), icon('heart'))] : []),
  ],
  text: `La souche, c’est ${source.name}.`,
  spoken: 'Tu as changé de camp, jusqu’à la fin de la partie. Reste trois secondes près de quelqu’un pour le contaminer à ton tour, et sabote le frigo depuis la carte. Protège la souche du congélateur.',
  tone: 'mould',
  duration: LONGER_MS,
});

/** `counts`: do the tasks of this ghost still bring the fridge back to 4 °C? */
const ghostStrips = (character, counts) => [
  strip(picture(`${character}-ghost`), ...(counts ? [...chores(), icon('go'), icon('cold')] : [icon('eye')])),
];

export const deathNotice = (character) => ({
  art: [CHOSEN.bitten && !isCalm() ? hauntOf(character) : picture(`${character}-dead`)],
  title: 'Fantôme !',
  strips: ghostStrips(character, true),
  text: `Recette du jour : ${recipeOf(character)}.`,
  spoken: 'Le moisi t’a eu. Tu vois tout, tu traverses les murs, et tes missions comptent toujours.',
  tone: 'mould',
  duration: DURATION_MS,
});

/** `isMe`: we are the one thrown out. `isCured`: the cold has just rid us of what we had caught. */
export function verdictNotice(verdict, isMe, isCured) {
  if (verdict.isFrozen) return freezerNotice(verdict, isCured);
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

function freezerNotice(verdict, isCured) {
  const { ejected, name, character, wasSource } = verdict;
  const { title, text, tone } = tellVerdict(verdict);
  const cured = isCured ? ' Le froid t’a guéri.' : '';
  const told = { spoken: `${title}. ${text}${cured}`, tone };
  if (ejected === null) return { ...told, art: [icon('freezer')], title: 'Personne', strips: [strip(icon('sick'), icon('ask'))] };
  return {
    ...told,
    art: [freezerOf(character)],
    title: name,
    strips: [
      strip(picture(`${character}-idle`), icon('freezer'), icon('moon')),
      strip(icon('sick'), icon(wasSource ? 'check' : 'ask')),
      ...(isCured ? [strip(icon('sick'), icon('go'), icon('cold'), icon('check'))] : []),
    ],
  };
}

/** `character` is ours. */
export function resultNotice(result, isMould, character) {
  const source = result.moulds.find((m) => m.isSource);
  const { title, text, tone } = tellResult(result);
  const won = (result.winner === 'mould') === isMould;
  const isParty = CHOSEN.ending && !isCalm();
  const faces = result.moulds.map((m) => picture(`${m.character}-mould`));
  return {
    art: isParty ? [partyOf(character, { isWon: won, isMould })] : faces,
    title: won ? 'Gagné !' : 'Perdu !',
    strips: [strip(icon(result.winner === 'mould' ? 'mould' : 'cold'), icon('check')), ...(isParty && faces.length ? [strip(...faces)] : [])],
    text: source ? `La souche : ${source.name}\n${tellTurned(result.moulds)}`.trimEnd() : result.moulds.map((m) => m.name).join(' · '),
    spoken: `${title}. ${text}`,
    tone,
  };
}
