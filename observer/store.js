// The recorded rounds on the disk: one folder for the whole computer, whichever copy of the game is running.
// A round under way is a plain .jsonl file, so that nothing is lost if the power goes. Once over, it is
// compressed: about thirteen times smaller. Both are read in the same way.
import { randomBytes } from 'node:crypto';
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import { finished } from 'node:stream/promises';
import { promisify } from 'node:util';
import { gunzip, gzip } from 'node:zlib';

const PLAIN = '.jsonl';
const PACKED = '.jsonl.gz';
const MACHINE = 'machine.txt'; // may be changed by hand for a name that speaks

/** FRIGO_PARTIES gives another folder; left empty, nothing is kept: null. */
export function roundsFolder(env = process.env) {
  if (env.FRIGO_PARTIES !== undefined) return env.FRIGO_PARTIES || null;
  return path.join(env.XDG_DATA_HOME || path.join(homedir(), '.local', 'share'), 'frigo-la-nuit', 'parties');
}

/** Where the rounds with a rigged draw go: inside the folder of the others, but never counted with them. */
export const trialsFolder = (folder) => folder && path.join(folder, 'essais');

/** Makes the folder if need be, and returns the name of this machine: drawn at random, since that of a computer often tells whose it is. */
export async function openFolder(folder) {
  await mkdir(folder, { recursive: true });
  const file = path.join(folder, MACHINE);
  await writeFile(file, `${randomBytes(2).toString('hex')}\n`, { flag: 'wx' }).catch((error) => {
    if (error.code !== 'EEXIST') throw error;
  });
  return (await readFile(file, 'utf8')).trim().slice(0, 20);
}

export const plainFile = (folder, id) => path.join(folder, id + PLAIN);

/** The ids of the rounds, oldest first. */
export async function listRounds(folder) {
  const names = await readdir(folder).catch(() => []);
  const ids = names.flatMap((name) => [PACKED, PLAIN].filter((end) => name.endsWith(end)).map((end) => name.slice(0, -end.length)));
  return [...new Set(ids)].sort();
}

/** The lines of a round, or null if they cannot be read. */
export async function readLines(folder, id) {
  try {
    return String(await promisify(gunzip)(await readFile(path.join(folder, id + PACKED))));
  } catch {
    return readFile(plainFile(folder, id), 'utf8').catch(() => null);
  }
}

/** Ends the file of a round, a stream made on plainFile(), and compresses it. */
export async function seal(stream) {
  stream.end();
  await finished(stream);
  const packed = stream.path.slice(0, -PLAIN.length) + PACKED;
  await writeFile(`${packed}.part`, await promisify(gzip)(await readFile(stream.path)));
  await rename(`${packed}.part`, packed); // from here on, a whole file
  await rm(stream.path);
}
