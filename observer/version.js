// Which game was played: rounds are only worth comparing if they had the same rules and the same bots.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

const RULES = ['game.js', 'modes', 'shared', 'bots'];

/** A short print of the rules and of the bots. The same one means the same game, whatever happened to the drawings or the docs. */
export async function rulesOf(root) {
  const lists = await Promise.all(
    RULES.map(async (name) => (name.endsWith('.js') ? [name] : (await readdir(path.join(root, name), { recursive: true })).map((file) => path.join(name, file)))),
  );
  const hash = createHash('sha256');
  for (const name of lists.flat().filter((file) => file.endsWith('.js')).sort()) {
    hash.update(name.split(path.sep).join('/')).update(await readFile(path.join(root, name)));
  }
  return hash.digest('hex').slice(0, 8);
}

/** The commit to look at in git, with a + if the rules have been changed since; null without git. */
export async function commitOf(root) {
  const git = async (...words) => (await promisify(execFile)('git', ['-C', root, ...words])).stdout;
  try {
    const [inside, commit] = (await git('rev-parse', '--show-prefix', '--short=7', 'HEAD')).split('\n');
    if (inside) return null; // the game has been copied into another project
    return commit + ((await git('status', '--porcelain', '--', ...RULES)) ? '+' : '');
  } catch {
    return null;
  }
}
