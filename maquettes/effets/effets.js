// What is proposed, in the order of the page. `keys`: the switches of public/effects/chosen.js that it turns off.
// `scenes`: the buttons that show it, see scenes.js. `about`: what the remark is about, so that nobody mistakes the line.
// `isHeard`: its buttons turn the sound on. `asked`: the user's words, for what was retouched on the page before.
export const EFFECTS = [
  {
    id: 'moteur', keys: ['motor'], where: ['tele'], about: 'le moteur', isHeard: true,
    title: 'Le moteur',
    text: 'Il tousse, comme avant. Il a le hoquet : de petits sauts imprévus, le dernier plus gros. Ou il cale : il ralentit, l’affichage s’éteint, plus un bruit… et il repart au deuxième coup, dans un gros nuage.',
    scenes: ['shudder', 'hiccup', 'stall'],
  },
  {
    id: 'chocs', keys: ['knocks'], where: ['tele'], about: 'les chocs', isHeard: true,
    title: 'Les chocs dans le frigo',
    text: 'Un choc contre la porte, comme avant. Quelqu’un frappe pour sortir, attend, et recommence. Ou tout dégringole, une étagère après l’autre, et un couvercle roule hors du frigo.',
    scenes: ['bump', 'knock', 'tumble'],
  },
  {
    id: 'ailleurs', keys: ['around'], where: ['tele'], about: 'le reste de la cuisine', isHeard: true,
    title: 'Ailleurs dans la cuisine',
    text: 'Le robinet goutte. La bouilloire, que personne n’a allumée, fait trembler son couvercle et siffle. L’étoile filante reste silencieuse.',
    scenes: ['drip', 'kettle', 'star'],
  },
  {
    id: 'regards', keys: ['peeps'], where: ['tele'], about: 'celui qui jette un œil', isHeard: true,
    title: 'Quelqu’un jette un œil',
    text: 'La porte grince maintenant, et claque en se refermant. Quatre façons de regarder : normalement, avec un signe de la main, la tête en bas, ou à deux. Appuie plusieurs fois pour les voir.',
    scenes: ['peep'],
  },
  {
    id: 'ampoule', keys: ['light'], where: ['tele', 'tous'], about: 'l’explosion de l’ampoule',
    title: 'L’explosion de l’ampoule',
    asked: 'Retoucher l’explosion, avec des fragments plus détaillés.',
    text: 'Le verre se fendille, puis se casse en vrais morceaux de l’ampoule : bords arrondis, épaisseur, reflets. Ils tournent sur eux-mêmes, rebondissent au sol et y restent un instant, avec des éclats fins, de la poussière et le filament qui saute. Les gros nuages gris qui cachaient tout sont partis.',
    scenes: ['light'],
  },
  {
    id: 'chat', keys: ['cat'], where: ['tele'], about: 'le chat',
    title: 'Le chat',
    asked: 'Une queue qui bouge de temps en temps, un œil qui s’ouvre pour un effet discret, un sursaut pour un effet violent.',
    text: 'Sa queue pend devant le frigo et bouge toutes les 4 à 11 secondes : elle balance, tressaille du bout ou s’enroule. Un petit bruit lui fait tourner l’oreille, puis ouvrir un seul œil du côté du bruit. L’ampoule, la porte ou un choc le font sauter, poil hérissé ; il surveille un moment avant de se rendormir.',
    scenes: ['wag', 'peek', 'startle'],
  },
];
/** Said yes to on the first page: they can still be played with the buttons under the screens. */
export const SETTLED = ['Mission réussie', 'Le givre contre la moisissure', 'La porte s’ouvre', 'Être mangé', 'Voir une attaque, ou attaquer', 'La réunion commence', 'Le vote', 'La fin de la partie', 'Les vibrations', 'La bouffée de froid à chaque mission'];

export const WHERE = { tele: 'Télé', tous: 'Tous les téléphones', moi: 'Un seul téléphone' };

/** The buttons under the screens. `off`: what the same button says while the sabotage is on. */
export const BUTTONS = {
  light: { label: 'Griller l’ampoule', off: 'Changer l’ampoule' },
  door: { label: 'Ouvrir la porte', off: 'Refermer la porte' },
  melt: { label: 'Perdre une mission' },
  task: { label: 'Réussir une mission' },
  last: { label: 'Réussir la dernière' },
  eaten: { label: 'Être mangé' },
  witness: { label: 'Voir une attaque' },
  bite: { label: 'Attaquer' },
  body: { label: 'Un corps trouvé' },
  bell: { label: 'Le minuteur sonne' },
  outMould: { label: 'Un moisi sort' },
  outHealthy: { label: 'Un sain sort' },
  saved: { label: 'Le frigo est sauvé' },
  mouldy: { label: 'Le moisi gagne' },
  peep: { label: 'Quelqu’un jette un œil' },
  shudder: { label: 'Le moteur tousse' },
  hiccup: { label: 'Il a le hoquet' },
  stall: { label: 'Il cale' },
  bump: { label: 'Un choc' },
  knock: { label: 'Quelqu’un frappe' },
  tumble: { label: 'Tout dégringole' },
  drip: { label: 'Le robinet goutte' },
  kettle: { label: 'La bouilloire siffle' },
  star: { label: 'Une étoile file' },
  puff: { label: 'Une bouffée de froid' },
  wag: { label: 'Bouger la queue' },
  peek: { label: 'Ouvrir un œil' },
  startle: { label: 'Sursauter' },
};
export const GROUPS = [
  ['Sabotages', ['light', 'door', 'melt']],
  ['Missions', ['task', 'last']],
  ['Attaques', ['eaten', 'witness', 'bite']],
  ['Réunions', ['body', 'bell', 'outMould', 'outHealthy']],
  ['Fin de partie', ['saved', 'mouldy']],
  ['La cuisine vit', ['peep', 'shudder', 'hiccup', 'stall', 'bump', 'knock', 'tumble', 'drip', 'kettle', 'star', 'puff']],
  ['Le chat', ['wag', 'peek', 'startle']],
];
