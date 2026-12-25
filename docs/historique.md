# Historique

Ce qui a été fait et pourquoi, du plus récent au plus ancien. Le détail des changements est dans git, à partir du 25 décembre 2026.

## 25 décembre 2026 : sabotages

**But** : donner au moisi autre chose à faire qu'attendre de pouvoir attaquer, et une raison aux autres de se séparer ou de se retrouver.

**Fait**

- Le moisi peut griller l'ampoule ou ouvrir la porte, depuis la carte. Règles et mesures dans [sabotages.md](sabotages.md).
- La Nuit noire a trouvé son usage, et la vision des sains y est réduite de moitié.
- Deux poignées sur la carte, contre la porte, et un mini-jeu pour changer l'ampoule.
- La réunion dit qui a réparé quoi.
- Deux moisis à partir de 8 joueurs au lieu de 7.
- Les bots sabotent et réparent. Le tableau de bord montre les sabotages sur la carte, dans le journal et dans la frise.
- Sur téléphone, la carte se place sous la liste des missions au lieu de passer dessous, et les messages ne la cachent plus.
- Huit tests de plus.

**Choix**

- La porte ouverte défait des missions au lieu de faire perdre la partie : on évite une défaite soudaine, et elle menace quand même.
- Elle se referme seule au bout de 60 s, parce qu'une simulation est restée bloquée sans cela.
- Les règles ont été simulées avant d'être codées. C'est ce qui a fait passer les délais de 20 et 30 s à 10 et 15 s.

## 25 décembre 2026 : décor des pièces

**But** : les pièces étaient trop pauvres (un sol uni, une grille, un ou deux objets), le jeu devait devenir plus immersif.

**Fait**

- Chaque pièce a son mur de fond, son sol, sa nourriture géante, sa lumière et son air (neige, vapeur, vent…). C'est la « Veilleuse ».
- Le même décor presque éteint, la « Nuit noire », est prêt pour un futur sabotage de la lumière. En attendant, on le voit en ajoutant `?nuit-noire` à l'adresse du jeu.
- Le plan (touche M et tableau de bord) reste simple : noms plus courts, qu'aucun objet ne couvre, couleurs accordées aux pièces, fond plus sombre.
- L'ombre des personnages est devenue transparente : l'ancienne était faite pour un sol clair.
- Les règles, les murs et les trajets n'ont pas changé. Un test de plus.

**Choix** : trois directions ont été essayées en maquettes jouables. « Emballages », où chaque pièce était une boîte ouverte, a été écartée. Détails et règles à garder dans [direction-artistique.md](direction-artistique.md).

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
