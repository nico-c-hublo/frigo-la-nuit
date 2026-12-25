// Plays many rounds of bots in quick time, and says who wins: npm run bench -- 5,7,8,10 --rounds=300
// Run it before and after a change to see what it does; 200 rounds of each size unless told otherwise.
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { playRounds } from './bench/tally.js';

const CHUNK = 25; // rounds per seed

async function main() {
  const words = process.argv.slice(2);
  const wanted = Number(words.find((word) => word.startsWith('--rounds='))?.split('=')[1] ?? 200);
  const counts = (words.find((word) => !word.startsWith('--')) ?? '5,7,8,10').split(',').map(Number);
  if (!(wanted > 0) || !counts.every((count) => count >= 4 && count <= 10)) {
    console.error('Exemple : npm run bench -- 5,7,8,10 --rounds=200 (de 4 à 10 joueurs)');
    process.exit(1);
  }
  const began = performance.now();
  const played = new Map(counts.map((count) => [count, []]));
  // The largest tables take the longest: first, so that nobody waits for them at the end.
  const chunks = Array.from({ length: Math.ceil(wanted / CHUNK) }, (_, i) => i);
  const jobs = counts.toSorted((a, b) => b - a).flatMap((count) => chunks.map((i) => ({ count, seed: 1000 * count + i })));
  const crew = Math.min(jobs.length, Math.max(1, availableParallelism() - 2));
  const keep = ({ count, rounds }) => played.get(count).push(...rounds);
  await Promise.all(Array.from({ length: crew }, () => runWorker(jobs, keep)));
  const columns = [...played].map(([count, rounds]) => [`${count} joueurs`, summary(rounds)]);
  const lines = Object.keys(columns[0][1]);
  const row = (line) => Object.fromEntries(columns.map(([title, column]) => [title, column[line]]));
  console.table(Object.fromEntries(lines.map((line) => [line, row(line)])));
  const total = [...played.values()].flat().length;
  console.log(`${total} parties en ${((performance.now() - began) / 1000).toFixed(0)} s. * : cas pour 100 parties.`);
}

/** Takes the next job as soon as the last one is done: some last much longer than others. */
function runWorker(jobs, onRounds) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(fileURLToPath(import.meta.url));
    const next = () => (jobs.length ? worker.postMessage(jobs.shift()) : worker.terminate());
    worker.on('message', (result) => {
      onRounds(result);
      next();
    });
    worker.on('error', reject);
    worker.on('exit', resolve);
    next();
  });
}

function summary(rounds) {
  const over = rounds.filter((r) => r.winner);
  const sum = (value) => rounds.reduce((total, r) => total + value(r), 0);
  const each = (value) => (sum(value) / rounds.length).toFixed(1);
  const per100 = (value) => Math.round((100 * sum(value)) / rounds.length);
  const share = (part, whole) => (whole ? Math.round((100 * part) / whole) : 0);
  const won = over.filter((r) => r.winner === 'mould').length / over.length;
  const seconds = over.map((r) => r.duration / 1000).sort((a, b) => a - b);
  /** « 50, 20, 30 % » */
  const split = (values) => `${values.map((n) => share(n, values.reduce((a, b) => a + b, 0))).join(', ')} %`;
  return {
    'moisis gagnants': `${Math.round(100 * won)} % ± ${Math.round(196 * Math.sqrt((won * (1 - won)) / over.length))}`,
    'par missions': `${share(over.filter((r) => r.byTasks).length, over.length)} %`,
    'durée médiane': `${Math.round(seconds[seconds.length >> 1])} s`,
    éliminations: each((r) => r.kills),
    'dont vues': `${share(sum((r) => r.seen), sum((r) => r.kills))} %`,
    réunions: each((r) => r.meetings),
    'exclus : moisi, sain, personne': split(['mould', 'healthy', 'nobody'].map((who) => sum((r) => r.ejected[who]))),
    'votes des sains : moisi, sain, blanc': split(['mould', 'healthy', 'blank'].map((who) => sum((r) => r.votes[who]))),
    sabotages: each((r) => r.sabotages),
    'missions en double': `${share(sum((r) => r.shared), sum((r) => r.works))} %`,
    'figé après une attaque *': per100((r) => r.frozen),
    'fausse fin de mission *': per100((r) => r.refused),
    'bloqué contre un mur *': per100((r) => r.stuck),
    'sans fin': rounds.length - over.length,
  };
}

if (isMainThread) await main();
else parentPort.on('message', ({ count, seed }) => parentPort.postMessage({ count, rounds: playRounds({ count, rounds: CHUNK, seed }) }));
