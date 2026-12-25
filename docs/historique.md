# Historique

Ce qui a été fait et pourquoi, du plus récent au plus ancien. Le détail des changements est dans git, à partir du 25 décembre 2026.

## 25 décembre 2026 : tableau de bord

**But** : comprendre ce qui se passe dans une partie, et pourquoi les bots agissent comme ils le font, pour améliorer le jeu.

**Fait**

- Une page web en direct : carte complète, cartes des joueurs, journal, frise, relecture des parties passées. Mode d'emploi dans [tableau-de-bord.md](tableau-de-bord.md).
- `game.js` annonce ce qui se passe (`onEvent`) et sait décrire tout son état (`inspect`). Les règles n'ont pas changé.
- Les bots disent ce qu'ils décident et pourquoi (`think`), et savent enchaîner les parties seuls (`--auto`). Leur comportement n'a pas changé.
- Le dessin du sol est sorti de `public/render.js` vers `public/floor.js`, pour que le jeu et le tableau de bord montrent toujours la même carte.
- Sept tests de plus.

**Choix**

- Une page web plutôt qu'un affichage dans le terminal : la carte et les dessins du jeu servent tels quels.
- Le tableau de bord ne commande rien, il regarde.
- Il est sur un port à part, réservé à l'ordinateur qui le lance, parce qu'il montre qui est moisi.
- Une partie est gardée sous la même forme en direct et sur le disque : la relecture et le direct passent par le même code.

**Constats** : voir [ameliorations.md](ameliorations.md).

## 25 décembre 2026 : missions

Huit missions, aux mêmes endroits que sur le plan de la carte. Les sains gagnent aussi quand elles sont toutes finies.

Deux choix provisoires, à confirmer en jouant : six missions par joueur, et un thermomètre relevé seulement aux réunions pour ne pas trahir un moisi qui fait semblant.

## 24 décembre 2026 : du prototype au jeu

Dans l'ordre : se déplacer à plusieurs, puis le moisi, les éliminations et la vision limitée, puis les corps signalés, les réunions et le vote.

## 23 décembre 2026 : le thème

« Frigo la nuit » a été préféré à un monastère médiéval, une ruche, un musée et un hôtel des années 1930 : c'est là que l'objectif commun, ramener le frigo à 4 °C, est le plus clair.
