// Reads the rounds kept on this computer, and says how they went and how people play, next to the bots:
// npm run stats
// Only those of the latest version of the rules, unless told otherwise with --version=ff7457a or --version=toutes:
// figures from before and after a change would hide it. Rounds of bots only are left out, but for --all.
// A word keeps the rounds whose name starts with it, as in npm run stats -- 2026-12-25
import { fileURLToPath } from 'node:url';
import { WORK_S } from '../bots/plans.js';
import { listRounds, readLines, roundsFolder } from '../observer/store.js';
import { parse } from '../observer/summary.js';
import { rulesOf } from '../observer/version.js';
import { TASKS } from '../shared/tasks.js';
import { describeHabits, describeTasks, followHabits, newHabits } from './measure/habits.js';
import { createTally, printTable, summary } from './measure/round.js';

const EVERY = 'toutes';

/** A round from its lines: {begin, players, unseen, tally}, or null. `groups` is {people, bots}, see newHabits. */
export function readRound(text, groups) {
  const players = new Map();
  const messages = [];
  let begin = null;
  let unseen = false; // the rule chosen in the lobby
  for (const line of text.split('\n')) {
    const message = parse(line);
    if (!message) continue;
    if (message.t === 'begin') begin = message;
    // A bot may only be known as such once it has said something: the last list is the right one.
    else if (message.t === 'players') for (const player of message.players) players.set(player.id, player);
    else {
      if (message.kind === 'start' && message.source === 'game') unseen = Boolean(message.unseen);
      messages.push(message);
    }
  }
  if (begin?.kind !== 'round' || !players.size) return null;
  const isMould = (id) => players.get(id)?.mould ?? false;
  const tally = createTally(isMould);
  const habits = followHabits({ isMould, habitsOf: (id) => (players.get(id)?.bot ? groups.bots : groups.people) });
  for (const { t, at, source, kind, ...data } of messages) {
    if (t === 'frame') for (const follower of [tally, habits]) follower.frame(at, data);
    else if (source === 'game') for (const follower of [tally, habits]) follower.event(at, kind, data);
  }
  return { begin, players: [...players.values()], unseen, tally: tally.round };
}

/** The rounds that had the same rules and the same bots, whatever else has changed in between. */
const newVersion = (rules) => ({ rules, commits: new Set(), first: Infinity, last: 0, rounds: 0, phones: new Set(), sizes: new Map(), groups: { people: newHabits(), bots: newHabits() } });

/** What to call a version: its latest commit, which is where to look in git. */
const nameOf = ({ rules, commits }) => (rules === EVERY ? EVERY : ([...commits].at(-1) ?? (rules ? `règles ${rules}` : 'inconnue')));

/** `texts`: the lines of each round, oldest first. Returns the versions played, the latest last. */
export function sortRounds(texts, { isMixed = false } = {}) {
  const versions = new Map();
  for (const text of texts) {
    const begin = parse(text.slice(0, text.indexOf('\n')));
    const key = isMixed ? EVERY : (begin?.rules ?? null);
    const version = versions.get(key) ?? newVersion(key);
    const round = readRound(text, version.groups);
    if (!round) continue;
    versions.set(key, version);
    version.rounds += 1;
    version.first = Math.min(version.first, begin.started);
    version.last = Math.max(version.last, begin.started);
    if (begin.commit) version.commits.add(begin.commit);
    for (const { phone } of round.players) if (phone) version.phones.add(phone);
    // The number of players, the mode and the rule: each its column.
    const size = `${round.players.length} joueurs${round.tally.mode === 'contamination' ? ', contamination' : round.unseen ? ', sans témoin' : ''}`;
    version.sizes.set(size, [...(version.sizes.get(size) ?? []), round.tally]);
  }
  return [...versions.values()].sort((a, b) => a.last - b.last).map((version) => ({ ...version, name: nameOf(version) }));
}

/** The version whose commit or print starts with `asked`, the latest if several do. */
export const findVersion = (versions, asked) =>
  versions.findLast(({ commits, rules }) => commits.has(asked) || rules === asked) ?? versions.findLast(({ commits, rules }) => [...commits, rules ?? ''].some((name) => name.startsWith(asked)));

async function main() {
  const words = process.argv.slice(2);
  const wantsAll = words.includes('--all');
  const asked = words.find((word) => word.startsWith('--version='))?.split('=')[1];
  const start = words.find((word) => !word.startsWith('--')) ?? '';
  const folder = roundsFolder();
  const texts = [];
  let skipped = 0;
  for (const id of folder ? await listRounds(folder) : []) {
    const text = id.startsWith(start) && (await readLines(folder, id));
    if (!text) continue;
    if (wantsAll || hasPeople(text)) texts.push(text);
    else skipped += 1;
  }
  const versions = sortRounds(texts, { isMixed: asked === EVERY });
  if (!versions.length) {
    if (skipped) console.log(`Aucune partie avec un humain parmi les ${skipped} trouvées. Pour les compter quand même : npm run stats -- --all`);
    else if (start) console.log(`Aucune partie dont le nom commence par « ${start} » dans ${folder}.`);
    else console.log(`Aucune partie trouvée${folder ? ` dans ${folder}` : ' : FRIGO_PARTIES est vide'}. Elles y sont écrites quand on joue.`);
    return;
  }
  const version = asked && asked !== EVERY ? findVersion(versions, asked) : versions.at(-1);
  if (versions.length > 1 || !version) {
    console.log('\nLes versions jouées : les règles ou les bots ont changé de l’une à l’autre.');
    const day = (time) => new Date(time).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
    console.table(versions.map(({ name, rounds, phones, first, last }) => ({ version: name, parties: rounds, téléphones: phones.size || '–', première: day(first), dernière: day(last) })));
    if (!version) return console.log(`Aucune ne s’appelle « ${asked} ».`);
    console.log(`La suite ne compte que ${version.name}. Une autre : npm run stats -- --version=${versions.find((v) => v !== version).name}. Toutes ensemble : --version=${EVERY}`);
  }

  console.log(`\nLes parties${skipped ? ` (${skipped} entre bots laissées de côté)` : ''}. * : cas pour 100 parties.`);
  const bySize = [...version.sizes].sort(([a], [b]) => a.localeCompare(b, 'fr', { numeric: true }));
  printTable(bySize.map(([size, played]) => [size, { parties: played.length, ...summary(played) }]));
  const { people, bots } = version.groups;
  console.log('\nLes habitudes. Les durées sont des médianes ; entre parenthèses, le nombre de mesures.');
  printTable([['humains', describeHabits(people)], ['bots', describeHabits(bots)]]);
  console.log('\nLa durée des missions. Réglage : ce que visent les bots, dans bots/plans.js.');
  const aims = Object.fromEntries(Object.entries(WORK_S).map(([id, aim]) => [TASKS[id].title, `${aim} s`]));
  printTable([['humains', describeTasks(people)], ['bots', describeTasks(bots)], ['réglage', aims]]);
  if (version.rounds < 30) console.log('\nMoins de 30 parties : ce sont des tendances, pas encore de quoi régler le jeu.');
  if (version.rules !== (await rulesOf(fileURLToPath(new URL('..', import.meta.url))))) {
    console.log('\nCe dossier a d’autres règles que ces parties : les trajets et ce que chacun voyait sont mesurés sur la carte d’ici, et « réglage » est celui d’ici.');
  }
}

/** Is anyone in there not a bot? Told from the last list of players that is whole, without reading the rest. */
function hasPeople(text) {
  const lists = text.split('\n').filter((line) => line.startsWith('{"t":"players"'));
  return lists.map(parse).findLast(Boolean)?.players.some((player) => !player.bot) ?? false;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
