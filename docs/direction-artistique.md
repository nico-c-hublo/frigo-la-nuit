# Direction artistique

Les pièces d'abord, puis [les personnages](#les-personnages).

## Les pièces

Choisie le 25 décembre 2026 sur des maquettes jouables : la **Veilleuse** pour jouer, la **Nuit noire** quand la lumière est coupée.

![Les condiments : avant, Veilleuse, Emballages (écartée) et Nuit noire](images/pistes.png)

- **Veilleuse** : chaque pièce est un petit plateau de théâtre, avec un mur de fond, un sol à elle, de la nourriture géante en guise de meubles et sa propre lumière. La nuit est un bleu qui assombrit sans effacer.
- **Nuit noire** : les mêmes dessins presque éteints, une seule couleur de lumière par pièce, un sol mouillé qui reflète. Le moisi la déclenche en grillant l'ampoule. Pour la voir sans sabotage, ajouter `?nuit-noire` à l'adresse du jeu : seule l'image change alors.

### Règles à garder

- Le décor ne se met que là où l'on ne marche pas : contre les murs, ou à plat au sol. Il ne change ni les trajets ni les bots.
- Les objets de mission restent dans leur rectangle de `shared/map.js`, avec un contour plus marqué que le décor.
- Le décor n'a pas de visage, sauf le minuteur. Ses aliments sont bien plus grands que les joueurs, pour qu'on ne les confonde pas.
- La lumière du joueur monte sur le mur du fond, sinon le décor resterait toujours dans le noir.
- Le plan (touche M et tableau de bord) reste plus simple que la vue des joueurs. Il garde les objets à trait épais, lisibles en petit.

### Où c'est

| Fichier | Rôle |
|---|---|
| `public/scenery/rooms.js` | Ce qu'il y a dans chaque pièce : sol, mur, nourriture, lumières, air |
| `public/scenery/objects.js` | Les objets de la carte : missions, minuteur, ampoule, poignées de la porte |
| `public/scenery/sets.js` | Murs, couloirs, fond du frigo, et les deux ambiances (`VEILLEUSE`, `NUIT_NOIRE`) |
| `public/scenery/brush.js` | Les outils de dessin |
| `public/scenery.js` | Assemble le tout à chaque image, garde en mémoire ce qui ne bouge pas, dessine la nuit |

### La lumière coupée

Le jeu choisit l'ambiance avec `dark`, passé à `renderer.draw` dans `public/main.js`, selon l'état envoyé par le serveur. Les sains voient alors à 3 cases au lieu de 6 ; le moisi voit comme avant, dans la même ambiance. Règles : [sabotages.md](sabotages.md).

### Mesures du 25 décembre 2026

Dans Chrome sans fenêtre, sur le Mac de développement (M5 Pro), en traversant le frigo pendant de vraies parties avec six bots :

| | Images par seconde | Calcul d'une image (médiane) | Mémoire des canevas |
|---|---|---|---|
| Avant, 1920 × 1080 | 60 | 0,5 ms | 35 Mo |
| Veilleuse, 1920 × 1080 | 60 | 0,4 ms | 98 Mo |
| Nuit noire, 1920 × 1080 | 60 | 0,4 ms | 98 Mo |
| Veilleuse, taille de téléphone, processeur bridé 4 fois | 60 | 1,2 ms | 78 Mo |

Les tailles sont celles d'écrans à deux pixels par point. **Pas encore essayé sur un vrai téléphone** : c'est là que la mémoire pourrait gêner. Si c'est le cas, baisser `MAX_PIXELS` ou `MAX_SCALE` dans `public/scenery.js`.

## Les personnages

Choisie le 26 décembre 2026 sur une maquette jouable : **Chacun sa démarche**, pour tous les moments du jeu. L'aliment décide de la façon de bouger, et de la façon de finir.

![Les dix démarches, puis une attaque en cinq images](images/animations.png)

- **Courir** : la carotte bondit, l'œuf bascule, le maki fait la roue, le fromage file sur huit pattes. À l'arrêt, chacun a son tic.
- **Attaquer** : le moisi s'ouvre en deux et mord trois fois. La victime finit selon sa recette : en rondelles, écrasée, renversée, émiettée ou déroulée.
- **Hanter** : un génie, qui sort du corps une fois celui-ci tombé.
- **La poubelle** : on court dans le vide, on comprend, on dit au revoir.

Deux autres styles restent prêts dans `public/characters/styles/`, pour des variantes : **Gélatine**, où tout le monde est mou, et **Papier découpé**, un théâtre de carton. Pour en changer, importer l'un d'eux dans `public/characters/moments.js`. Pour les comparer côte à côte : `maquettes/animations/`.

### Règles à garder

- Un moisi court exactement comme les autres. Seule une attaque le montre, pendant `REVEAL_MS`.
- Une attaque et la chute de la victime sont une seule scène : les morsures et les tranches tombent au même instant (`BITES` dans `demarche.js`).
- Le tueur est libre de partir pendant sa scène. Il ne reste donc jamais dessiné loin de sa vraie place.
- La victime voit la scène sur son propre écran avant le message qui lui annonce sa fin.
- Quand l'appareil demande moins d'animations, le style `calme.js` prend le relais : ni bond, ni pirouette.
- Le plan (touche M), le tableau de bord et les cartes des réunions gardent les dessins fixes.

### Mesures du 26 décembre 2026

Dans Chrome, sur le Mac de développement (M5 Pro), à la taille d'un téléphone (390 × 780, deux pixels par point), processeur bridé quatre fois, dix personnages à l'écran qui courent tous :

| | Images par seconde | Calcul d'une image (médiane) |
|---|---|---|
| Personne à l'écran | 120 | 0,1 ms |
| Dix personnages | 120 | 1,3 ms |
| Dix fantômes | 120 | 1,3 ms |
| Dix personnages et leurs reflets, Nuit noire | 120 | 2,1 ms |

**Pas encore essayé sur un vrai téléphone.**

## Les effets

Choisis le 26 décembre 2026 sur une page où le vrai jeu tourne, télé et téléphone côte à côte. Force retenue : **douce**. Tout est dans `public/effects/`, et chaque effet se coupe seul dans `chosen.js`.

- **Pendant la partie, sur la télé** : la cuisine vit toute seule, un tour toutes les 14 à 30 s. Le chat dort sur le frigo, ouvre un œil pour un petit bruit et sursaute pour un gros. Le givre et la moisissure gagnent la porte, une bouffée de froid sort à chaque mission.
- **Les sabotages** : l'ampoule clignote, se fendille et se casse en morceaux. La porte s'ouvre d'un coup, et claque en se refermant.
- **Sur le téléphone** : une mission finie envoie son flocon jusqu'à la liste. L'écran de la victime est mangé.
- **Ensemble** : le début d'une réunion, la réponse après la poubelle, et la fin de la partie, où le jour se lève ou tout moisit.

### Règles à garder

- **La télé ne réagit jamais à une attaque, ni à un corps que personne n'a encore trouvé.** Ce que fait la cuisine est tiré au sort : cela ne veut rien dire. La moisissure de la porte ne suit que les pertes annoncées à la dernière réunion.
- **Un effet privé reste sombre et sans vibration.** Dans un salon, un écran qui s'éclaire se voit et une vibration s'entend.
- **Un moisi qui fait semblant voit et sent la même chose que les autres.** La bouffée de froid part aussi pour lui, 2 à 7 s plus tard, sans dire de qui elle vient.
- Un sabotage ou une réunion coupe aussitôt ce que faisait la cuisine, image et bruit.
- Jamais plus de trois éclairs par seconde, le seuil des règles d'accessibilité du W3C.
- Quand l'appareil demande moins d'animations, il n'y a ni secousse, ni éclat, ni écran croqué : seulement les images et les textes.
- Ni flou ni mode de fusion : l'ordinateur branché à la télé peut être lent.

Les vibrations dépendent du téléphone : Safari sur iPhone ne les permet pas.

Pour revoir chaque effet : `maquettes/effets/`.
