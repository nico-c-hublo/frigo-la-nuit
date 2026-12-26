// Assemble la page d'écoute dans dist/ : la page, les sons du jeu, et la cuisine de l'écran TV.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const here = (name) => new URL(name, import.meta.url);
rmSync(here('dist'), { recursive: true, force: true });
mkdirSync(here('dist'));
for (const name of ['moments.js', 'main.js', 'style.css']) cpSync(here(name), here(`dist/${name}`));
cpSync(here('../../public/sounds'), here('dist/sounds'), { recursive: true, filter: (source) => !source.endsWith('.md') });
cpSync(here('../../public/effects/timing.js'), here('dist/effects/timing.js'));
const kitchen = readFileSync(here('../../public/tv.html'), 'utf8').match(/<svg id="kitchen"[\s\S]*?<\/svg>/)[0];
writeFileSync(here('dist/index.html'), readFileSync(here('index.html'), 'utf8').replace('<!-- KITCHEN -->', () => kitchen));
