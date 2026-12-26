// Reads the rounds that the dashboard has recorded in logs/, and says how they went and how people play,
// next to the bots: npm run stats
// Rounds of bots only are left out, unless told otherwise with --all. A word keeps the rounds whose name
// starts with it, as in npm run stats -- 2026-12-25
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WORK_S } from '../bots/plans.js';
import { parse } from '../observer/summary.js';
import { TASKS } from '../shared/tasks.js';
import { describeHabits, describeTasks, followHabits, newHabits } from './measure/habits.js';
import { createTally, printTable, summary } from './measure/round.js';

const LOGS = fileURLToPath(new URL('../logs/', import.meta.url));

/** A round from the lines of its file: {players, unseen, tally}, or null. `groups` is {people, bots}, see newHabits. */
export function readRound(text, groups) {
  const players = new Map();
  const messages = [];
  let isRound = false;
  let unseen = false; // the rule chosen in the lobby
  for (const line of text.split('\n')) {
    const message = parse(line);
    if (!message) continue;
    if (message.t === 'begin') isRound = message.kind === 'round';
    // A bot is only known as such once it has said something: the last list is the right one.
    else if (message.t === 'players') for (const player of message.players) players.set(player.id, player);
    else {
      if (message.kind === 'start' && message.source === 'game') unseen = Boolean(message.unseen);
      messages.push(message);
    }
  }
  if (!isRound || !players.size) return null;
  const isMould = (id) => players.get(id)?.mould ?? false;
  const tally = createTally(isMould);
  const habits = followHabits({ isMould, habitsOf: (id) => (players.get(id)?.bot ? groups.bots : groups.people) });
  for (const { t, at, source, kind, ...data } of messages) {
    if (t === 'frame') for (const follower of [tally, habits]) follower.frame(at, data);
    else if (source === 'game') for (const follower of [tally, habits]) follower.event(at, kind, data);
  }
  return { players: [...players.values()], unseen, tally: tally.round };
}

async function main() {
  const words = process.argv.slice(2);
  const wantsAll = words.includes('--all');
  const start = words.find((word) => !word.startsWith('--')) ?? '';
  const names = (await readdir(LOGS).catch(() => [])).filter((name) => name.endsWith('.jsonl') && name.startsWith(start)).sort();
  const groups = { people: newHabits(), bots: newHabits() };
  const sizes = new Map(); // number of players, the mode and the rule -> rounds
  let skipped = 0;
  for (const name of names) {
    const text = await readFile(path.join(LOGS, name), 'utf8');
    if (!wantsAll && !hasPeople(text)) {
      skipped += 1;
      continue;
    }
    const round = readRound(text, groups);
    if (!round) continue;
    const size = `${round.players.length} joueurs${round.tally.mode === 'contamination' ? ', contamination' : round.unseen ? ', sans témoin' : ''}`;
    sizes.set(size, [...(sizes.get(size) ?? []), round.tally]);
  }
  const rounds = [...sizes.values()].flat();
  if (!rounds.length) {
    if (skipped) console.log(`Aucune partie avec un humain parmi les ${skipped} trouvées. Pour les compter quand même : npm run stats -- --all`);
    else if (start) console.log(`Aucune partie dont le nom commence par « ${start} » dans logs/.`);
    else console.log('Aucune partie trouvée dans logs/. Elles y sont écrites quand on lance le jeu avec npm run dashboard.');
    return;
  }

  console.log(`\nLes parties${skipped ? ` (${skipped} entre bots laissées de côté)` : ''}. * : cas pour 100 parties.`);
  const bySize = [...sizes].sort(([a], [b]) => a.localeCompare(b, 'fr', { numeric: true }));
  printTable(bySize.map(([size, played]) => [size, { parties: played.length, ...summary(played) }]));
  console.log('\nLes habitudes. Les durées sont des médianes ; entre parenthèses, le nombre de mesures.');
  printTable([['humains', describeHabits(groups.people)], ['bots', describeHabits(groups.bots)]]);
  console.log('\nLa durée des missions. Réglage : ce que visent les bots, dans bots/plans.js.');
  const aims = Object.fromEntries(Object.entries(WORK_S).map(([id, aim]) => [TASKS[id].title, `${aim} s`]));
  printTable([['humains', describeTasks(groups.people)], ['bots', describeTasks(groups.bots)], ['réglage', aims]]);
  if (rounds.length < 30) console.log('\nMoins de 30 parties : ce sont des tendances, pas encore de quoi régler le jeu.');
}

/** Is anyone in there not a bot? Told from the last list of players that is whole, without reading the rest. */
function hasPeople(text) {
  const lists = text.split('\n').filter((line) => line.startsWith('{"t":"players"'));
  return lists.map(parse).findLast(Boolean)?.players.some((player) => !player.bot) ?? false;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
