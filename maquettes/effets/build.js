// Assemble la page de propositions dans dist/ : la page, le vrai écran de télé et le vrai téléphone (dist/jeu),
// et les règles du jeu, le tout dans dist/jeu. Seul le réseau est remplacé, par net.js. `node maquettes/effets/build.js`
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '../..');
const dist = path.join(here, 'dist');
const LEFT_OUT = /(dashboard|invite\.|gelatine|papier|LICENCE|\.DS_Store|\.png$|\.webmanifest$)/;

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist);
for (const name of ['index.html', 'style.css', 'regie.js', 'scenes.js', 'effets.js']) cpSync(path.join(here, name), path.join(dist, name));
const keep = { recursive: true, filter: (source) => !LEFT_OUT.test(path.basename(source)) };
cpSync(path.join(root, 'public'), path.join(dist, 'jeu'), keep);
cpSync(path.join(root, 'shared'), path.join(dist, 'jeu/shared'), keep);
cpSync(path.join(root, 'modes'), path.join(dist, 'jeu/modes'), keep);
mkdirSync(path.join(dist, 'jeu/bots'));
for (const name of ['hands.js', 'paths.js', 'temper.js']) cpSync(path.join(root, 'bots', name), path.join(dist, 'jeu/bots', name));

const edit = (name, change) => {
  const file = path.join(dist, name);
  writeFileSync(file, change(readFileSync(file, 'utf8')));
};
const replace = (text, from, to) => {
  if (!text.includes(from)) throw new Error(`Introuvable : ${from}`);
  return text.replace(from, to);
};

writeFileSync(path.join(dist, 'jeu/game.js'), replace(readFileSync(path.join(root, 'game.js'), 'utf8'), "import { randomUUID } from 'node:crypto';", 'const randomUUID = () => String(Math.random());'));

// The page may be served from any folder: no address starts from the root of the site.
for (const name of readdirSync(path.join(dist, 'jeu'), { recursive: true })) {
  if (name.endsWith('.js')) {
    const up = '../'.repeat(name.split(path.sep).length - 1) || './';
    edit(`jeu/${name}`, (text) => text.replace(/from '\/(?!\/)/g, `from '${up}`).replace(/(['"`])\/sprites\//g, '$1sprites/'));
  } else if (name.endsWith('.html')) edit(`jeu/${name}`, (text) => text.replace(/(href|src)="\//g, '$1="'));
}
cpSync(path.join(here, 'net.js'), path.join(dist, 'jeu/net.js'));
edit('jeu/tv.js', (text) => replace(text, 'const effects = createTvEffects(', 'const effects = globalThis.effects = createTvEffects('));
edit('jeu/tv/reel.js', (text) => replace(text, '../../shared/', '../shared/'));
// During a demonstration, the gestures are made alone after a moment.
edit('jeu/games.js', (text) => `${text}
for (const task of Object.values(GAMES)) {
  const { play } = task;
  task.play = (svg, done) => {
    if (globalThis.isAlone) setTimeout(() => svg.childElementCount && done(), 1500);
    return play(svg, done);
  };
}
`);
const count = readdirSync(dist, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile()).length;
console.log(`${count} fichiers dans dist/`);
