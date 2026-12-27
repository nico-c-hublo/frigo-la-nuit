// Every line of the recording, told in French, with the pictures that go with it.
import { CHARACTERS } from '/shared/characters.js';
import { ROOMS, placeName } from '/shared/map.js';
import { MODES } from '/shared/modes.js';
import { BLANK } from '/shared/rules.js';
import { PLACES, SABOTAGES } from '/shared/sabotage.js';
import { tell } from '/shared/speech.js';
import { TASKS } from '/shared/tasks.js';

export const taskPicture = (id) => (TASKS[id] ? `decor/${TASKS[id].stops[0].at}` : null);
export const portrait = (player, pose = 'idle') => player && `${player.character}-${pose}`;
export const list = (names) => new Intl.ListFormat('fr').format(names);
export const plural = (n, one, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;

export function clock(ms) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

const nobody = { name: 'Quelqu’un', character: 'carotte' };
const lower = (text) => text[0].toLowerCase() + text.slice(1);
const taskTitle = (id) => TASKS[id]?.title ?? id;
const roomName = (id) => ROOMS[id]?.name ?? id;
const placeTitle = (id) => (PLACES[id]?.title ?? String(id)).toLowerCase();
const placePicture = (id) => (id === 'ampoule' ? 'decor/ampoule' : 'decor/poignee');
const sentence = (line, players) => tell(line, (id) => players.get(id)?.name ?? nobody.name);
const brokenPicture = (kind) => placePicture(SABOTAGES[kind]?.places[0]);

/** What a bot is up to, in a few words, for its card. */
export function planText(plan, players) {
  const name = (id) => players.get(id)?.name ?? nobody.name;
  if (plan.kind === 'task') return `Va ${lower(taskTitle(plan.target))}`;
  if (plan.kind === 'fix') return `Va réparer : ${placeTitle(plan.target)}`;
  if (plan.kind === 'wander') return `Se promène vers ${lower(roomName(plan.target))}`;
  if (plan.kind === 'hunt') return `Chasse ${name(plan.target)}`;
  if (plan.kind === 'report') return `Va signaler le corps de ${name(plan.target)}`;
  if (plan.kind === 'bell') return 'Va convoquer une réunion';
  if (plan.kind === 'vote') return plan.target === BLANK ? 'Vote blanc' : `Vote contre ${name(plan.target)}`;
  return plan.kind;
}

/** The picture that stands for a plan: an object, a face, a body; null when words are needed. */
export function planPicture(plan, players) {
  if (plan.kind === 'task') return taskPicture(plan.target);
  if (plan.kind === 'fix') return placePicture(plan.target);
  if (plan.kind === 'bell') return 'decor/minuteur';
  if (plan.kind === 'hunt') return portrait(players.get(plan.target));
  if (plan.kind === 'report') return portrait(players.get(plan.target), 'dead');
  if (plan.kind === 'vote' && plan.target !== BLANK) return portrait(players.get(plan.target));
  return null;
}

const REQUESTS = {
  character: 'Changer de personnage',
  mode: 'Changer de mode',
  unseen: 'Changer la règle des témoins',
  ready: 'Se dire prêt',
  start: 'Lancer la partie',
  kill: 'Attaquer',
  wave: 'Faire coucou',
  work: 'Commencer une mission',
  done: 'Finir une mission',
  report: 'Signaler un corps',
  bell: 'Convoquer une réunion',
  vote: 'Voter',
  say: 'Parler',
  answer: 'Répondre vrai ou faux',
  sabotage: 'Saboter',
  fix: 'Réparer',
  fixed: 'Finir de réparer',
};
const PHASES = { lobby: 'salon', play: 'partie en cours', meeting: 'réunion', verdict: 'verdict', over: 'partie finie' };
export const phaseName = (phase) => PHASES[phase] ?? phase;

/**
 * {title, detail, pictures: [left, right?], options: [pictures], chosen, tone, big, votes}.
 * `tone` is danger, cold, good or warn; `big` entries are the turning points of a round.
 */
export function describe(entry, recording) {
  const { players } = recording;
  const who = players.get(entry.who) ?? nobody;
  const target = players.get(entry.target) ?? nobody;
  const isMould = recording.isMould(who.id, entry.at);
  const face = portrait(who, isMould ? 'mould' : 'idle');
  if (entry.source === 'server') {
    const { message } = entry;
    const title = entry.who ? `${who.name} : ${message[0].toLowerCase()}${message.slice(1)}` : message;
    return { title, detail: '', pictures: entry.who ? [face] : [], tone: entry.kind === 'warn' ? 'warn' : '' };
  }
  if (entry.source === 'bot') return describeThought(entry, recording, who, face);

  switch (entry.kind) {
    case 'start': {
      const moulds = [...players.values()].filter((p) => p.mould);
      return {
        title: `La partie commence à ${players.size}`,
        detail: `${entry.mode === 'contamination' ? 'Mode Contamination. Souche' : moulds.length > 1 ? 'Moisis' : 'Moisi'} : ${list(moulds.map((p) => p.name))}${entry.unseen ? '. Règle « sans témoin »' : ''}`,
        pictures: moulds.map((p) => portrait(p, 'mould')),
        big: true,
      };
    }
    case 'mode':
      return {
        title: `${entry.who === null ? 'La télé' : who.name} choisit le mode ${MODES[entry.mode].title}`,
        detail: MODES[entry.mode].told,
        pictures: entry.who === null ? [] : [face],
      };
    case 'rule':
      return {
        title: `${entry.who === null ? 'La télé' : who.name} ${entry.unseen ? 'choisit' : 'enlève'} la règle « sans témoin »`,
        detail: entry.unseen ? 'Un moisi n’attaque que si aucun aliment sain ne le voit' : 'Un moisi peut attaquer devant tout le monde',
        pictures: entry.who === null ? [] : [face],
      };
    case 'wave':
      return { title: `${who.name} fait coucou à ${target.name}`, pictures: [face, portrait(target)] };
    case 'join':
      return { title: `${who.name} entre dans le frigo`, pictures: [face] };
    case 'character':
      return { title: `${who.name} change de personnage : ${lower(CHARACTERS.find((c) => c.id === entry.character)?.name ?? entry.character)}`, pictures: [`${entry.character}-idle`] };
    case 'ready':
      return { title: `${who.name} ${entry.ready ? 'attend le départ' : 'n’attend plus le départ'}`, pictures: [face], tone: entry.ready ? 'good' : '' };
    case 'leave':
      return { title: `${who.name} quitte le frigo`, pictures: [face] };
    case 'drop':
      return { title: `${who.name} perd la connexion`, detail: 'Vingt secondes pour revenir', pictures: [face], tone: 'warn' };
    case 'back':
      return { title: `${who.name} est de retour`, pictures: [face] };
    case 'kill': {
      const seen = entry.witnesses.map((id) => players.get(id)).filter(Boolean);
      return {
        title: `${who.name} élimine ${target.name}`,
        detail: `${placeName(entry.x, entry.y)}, ${seen.length ? `sous les yeux de ${list(seen.map((p) => p.name))}` : 'sans témoin'}`,
        pictures: [face, portrait(target, 'dead')],
        options: seen.map((p) => portrait(p)),
        tone: 'danger',
        big: true,
      };
    }
    case 'contact':
      return { title: `${who.name} s’approche de ${target.name} pour le contaminer`, pictures: [face, portrait(target)], tone: 'danger' };
    case 'missed':
      return { title: `${target.name} s’éloigne à temps de ${who.name}`, pictures: [portrait(target), face] };
    case 'infect':
      return { title: `${who.name} contamine ${target.name}`, detail: placeName(entry.x, entry.y), pictures: [face, portrait(target)], tone: 'danger', big: true };
    case 'learn':
      return { title: `${who.name} apprend sa contamination`, detail: 'Sans savoir par qui', pictures: [face], tone: 'warn' };
    case 'turn':
      return { title: `${who.name} devient moisi`, detail: 'Jusqu’à la fin de la partie', pictures: [portrait(who, 'mould')], tone: 'danger', big: true };
    case 'night':
      return { title: `La nuit ${entry.night} commence`, pictures: [] };
    case 'ring':
      return { title: 'Le minuteur sonne : fin de la nuit', pictures: ['decor/minuteur'], tone: 'warn', big: true };
    case 'work':
      return { title: `${who.name} commence : ${lower(taskTitle(entry.task))}`, pictures: [face, taskPicture(entry.task)] };
    case 'ice':
      return { title: `${who.name} prend des glaçons`, pictures: [face, 'decor/glacons'] };
    case 'melt':
      return { title: `Les glaçons de ${who.name} ont fondu`, detail: 'Trop lent jusqu’au moteur', pictures: [face, 'decor/glacons'], tone: 'warn' };
    case 'done':
      return {
        title: `${who.name} a fini : ${lower(taskTitle(entry.task))}`,
        detail: isMould ? 'Faux travail de moisi, ne compte pas' : '',
        pictures: [face, taskPicture(entry.task)],
        tone: isMould ? '' : 'cold',
      };
    case 'sabotage':
      return {
        title: entry.what === 'door' ? `${who.name} ouvre la porte` : `${who.name} coupe la lumière`,
        pictures: [face, brokenPicture(entry.what)],
        tone: 'danger',
        big: true,
      };
    case 'fix':
      return { title: `${who.name} commence à réparer : ${placeTitle(entry.place)}`, pictures: [face, placePicture(entry.place)] };
    case 'repaired': {
      const by = entry.by.map((id) => players.get(id) ?? nobody);
      return {
        title: entry.what === 'door' ? 'La porte est refermée' : 'La lumière est revenue',
        detail: `Grâce à ${list(by.map((p) => p.name))}`,
        pictures: [brokenPicture(entry.what)],
        options: by.map((p) => portrait(p, recording.isMould(p.id, entry.at) ? 'mould' : 'idle')),
        tone: 'good',
      };
    }
    case 'shut':
      return { title: 'La porte se referme toute seule', detail: 'Personne ne l’a fermée à temps', pictures: ['decor/poignee'], tone: 'warn' };
    case 'warm':
      return {
        title: 'Le frigo se réchauffe',
        detail: entry.undone.length ? `À refaire : ${list(entry.undone.map(([id, task]) => `${lower(taskTitle(task))} (${players.get(id)?.name ?? nobody.name})`))}` : 'Aucune mission à défaire',
        pictures: ['decor/thermostat'],
        tone: 'warn',
      };
    case 'report': {
      const body = players.get(entry.body) ?? nobody;
      const kill = recording.events.findLast((e) => e.kind === 'kill' && e.target === entry.body);
      return {
        title: `${who.name} signale le corps de ${body.name}`,
        detail: kill ? `Trouvé ${Math.round((entry.at - kill.at) / 1000)} s après l’attaque` : '',
        pictures: [face, portrait(body, 'dead')],
        tone: 'warn',
        big: true,
      };
    }
    case 'bell':
      return { title: `${who.name} convoque une réunion`, pictures: [face, 'decor/minuteur'], tone: 'warn', big: true };
    case 'say':
      return {
        title: `${who.name} : « ${sentence({ kind: entry.what, player: entry.target, room: entry.room }, players)} »`,
        pictures: [face, portrait(players.get(entry.target))],
      };
    case 'answer':
      return {
        title: `${who.name} répond « ${entry.yes ? 'C’est vrai' : 'C’est faux'} » à ${target.name}`,
        detail: sentence(entry.line, players),
        pictures: [face, portrait(target)],
      };
    case 'vote':
      return {
        title: entry.target === BLANK ? `${who.name} vote blanc` : `${who.name} vote contre ${target.name}`,
        pictures: [face, entry.target === BLANK ? null : portrait(target)],
      };
    case 'verdict': {
      const out = players.get(entry.ejected);
      const piles = new Map();
      for (const [voter, against] of entry.votes) piles.set(against, [...(piles.get(against) ?? []), portrait(players.get(voter))]);
      const ballots = [...piles]
        .sort((a, b) => b[1].length - a[1].length)
        .map(([against, voters]) => ({ against: portrait(players.get(against)), name: players.get(against)?.name ?? 'Blanc', voters }));
      if (entry.isFrozen) {
        return {
          title: out ? `${out.name} passe la nuit au congélateur` : 'Personne au congélateur',
          detail: !out ? 'Égalité, ou majorité de blancs' : entry.wasSource ? 'C’était la souche' : `Ce n’était pas la souche${entry.wasMould ? ', mais c’était un moisi' : ''}`,
          pictures: out ? [portrait(out, entry.wasMould ? 'mould' : 'idle')] : [],
          votes: ballots,
          tone: entry.wasSource ? 'good' : out ? 'danger' : '',
          big: true,
        };
      }
      return {
        title: out ? `${out.name} part à la poubelle` : 'Personne ne sort',
        detail: out ? (entry.wasMould ? 'C’était bien un moisi' : 'C’était un aliment sain') : 'Égalité, ou majorité de blancs',
        pictures: out ? [portrait(out, entry.wasMould ? 'mould' : 'dead')] : [],
        votes: ballots,
        tone: out && !entry.wasMould ? 'danger' : 'good',
        big: true,
      };
    }
    case 'resume':
      return { title: 'La partie reprend', pictures: [] };
    case 'end':
      return {
        title: entry.winner === 'mould' ? 'Les moisis gagnent' : 'Les aliments sains gagnent',
        detail: entry.reason,
        pictures: [...players.values()]
          .filter((p) => recording.isMould(p.id, entry.at) === (entry.winner === 'mould'))
          .map((p) => portrait(p, entry.winner === 'mould' ? 'mould' : 'idle')),
        tone: entry.winner === 'mould' ? 'danger' : 'good',
        big: true,
      };
    case 'lobby':
      return { title: 'Retour au salon', pictures: [] };
    case 'ignored': {
      const facts = [phaseName(entry.phase)];
      if (entry.tiles !== undefined) facts.push(`à ${String(entry.tiles).replace('.', ',')} cases du but`);
      if (entry.cooldown) facts.push(`attaque prête dans ${Math.ceil(entry.cooldown / 1000)} s`);
      return {
        title: `Demande ignorée de ${who.name} : ${lower(REQUESTS[entry.action] ?? entry.action)}`,
        detail: facts.join(', '),
        pictures: [face],
        tone: 'warn',
      };
    }
    default:
      return { title: `${entry.kind} (${who.name})`, pictures: [face] };
  }
}

function describeThought(entry, { players }, who, face) {
  const name = (id) => players.get(id)?.name ?? nobody.name;
  const detail = entry.why ? entry.why[0].toUpperCase() + entry.why.slice(1) : '';
  const people = (entry.options ?? []).map((id) => (id === BLANK ? 'blank' : portrait(players.get(id)))).filter(Boolean);
  switch (entry.kind) {
    case 'task':
      return {
        title: `${who.name} choisit : ${lower(taskTitle(entry.target))}`,
        detail,
        pictures: [face, taskPicture(entry.target)],
        options: (entry.options ?? []).map(taskPicture).filter(Boolean),
        chosen: taskPicture(entry.target),
      };
    case 'sabotage':
      return { title: `${who.name} décide de saboter : ${lower(SABOTAGES[entry.target]?.title ?? entry.target)}`, detail, pictures: [face, brokenPicture(entry.target)], tone: 'danger' };
    case 'fix':
      return { title: `${who.name} va réparer : ${placeTitle(entry.target)}`, detail, pictures: [face, placePicture(entry.target)] };
    case 'wander':
      return { title: `${who.name} se promène vers ${lower(roomName(entry.target))}`, detail, pictures: [face] };
    case 'hunt':
      return { title: `${who.name} prend ${name(entry.target)} en chasse`, detail, pictures: [face, portrait(players.get(entry.target))], tone: 'danger' };
    case 'hold':
      return { title: `${who.name} se retient d’attaquer`, detail, pictures: [face], options: people };
    case 'near':
      return { title: `${who.name} se demande qui était là`, detail, pictures: [face], options: people };
    case 'lie':
      return { title: `${who.name} s’apprête à mentir`, detail, pictures: [face], tone: 'danger' };
    case 'suspect':
      return { title: `${who.name} a démasqué ${name(entry.target)}`, detail, pictures: [face, portrait(players.get(entry.target), 'mould')], tone: 'good' };
    case 'report':
      return { title: `${who.name} a trouvé ${name(entry.target)}`, detail, pictures: [face, portrait(players.get(entry.target), 'dead')], tone: 'warn' };
    case 'bell':
      return { title: `${who.name} va convoquer une réunion`, detail, pictures: [face, 'decor/minuteur'], tone: 'warn' };
    case 'vote':
      return {
        title: `${who.name} ${lower(planText(entry, players))}`,
        detail,
        pictures: [face, entry.target === BLANK ? null : portrait(players.get(entry.target))],
        options: people,
        chosen: entry.target === BLANK ? 'blank' : portrait(players.get(entry.target)),
      };
    default:
      return { title: `${who.name} : ${entry.kind}`, detail, pictures: [face] };
  }
}

/** Room names are written « Le moteur »: « dans le moteur » reads better in the middle of a line. */
export const placeOf = ({ x, y }) => lower(placeName(x, y));

