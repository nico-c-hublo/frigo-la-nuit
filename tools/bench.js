// Plays many rounds of bots in quick time, and says who wins: npm run bench -- 5,7,8,10 --rounds=300
// Run it before and after a change to see what it does; 200 rounds of each size unless told otherwise.
// With --unseen, under the rule of the lobby « sans témoin ». With --mode=contamination, in that mode.
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { playRounds } from './bench/play.js';
import { MODES } from '../shared/modes.js';
import { printTable, summary } from './measure/round.js';

const CHUNK = 25; // rounds per seed

async function main() {
  const words = process.argv.slice(2);
  const wanted = Number(words.find((word) => word.startsWith('--rounds='))?.split('=')[1] ?? 200);
  const counts = (words.find((word) => !word.startsWith('--')) ?? '5,7,8,10').split(',').map(Number);
  const mode = words.find((word) => word.startsWith('--mode='))?.split('=')[1] ?? 'classic';
  if (!(wanted > 0) || !Object.hasOwn(MODES, mode) || !counts.every((count) => count >= 4 && count <= 10)) {
    console.error('Exemple : npm run bench -- 5,7,8,10 --rounds=200 (de 4 à 10 joueurs)');
    process.exit(1);
  }
  const unseen = words.includes('--unseen');
  const began = performance.now();
  const played = new Map(counts.map((count) => [count, []]));
  // The largest tables take the longest: first, so that nobody waits for them at the end.
  const chunks = Array.from({ length: Math.ceil(wanted / CHUNK) }, (_, i) => i);
  const jobs = counts.toSorted((a, b) => b - a).flatMap((count) => chunks.map((i) => ({ count, seed: 1000 * count + i, mode, unseen })));
  const crew = Math.min(jobs.length, Math.max(1, availableParallelism() - 2));
  const keep = ({ count, rounds }) => played.get(count).push(...rounds);
  await Promise.all(Array.from({ length: crew }, () => runWorker(jobs, keep)));
  printTable([...played].map(([count, rounds]) => [`${count} joueurs`, summary(rounds)]));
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

if (isMainThread) await main();
else parentPort.on('message', ({ count, ...job }) => parentPort.postMessage({ count, rounds: playRounds({ count, rounds: CHUNK, ...job }) }));
