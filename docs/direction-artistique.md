# Direction artistique des pièces

Choisie le 25 décembre 2026 sur des maquettes jouables : la **Veilleuse** pour jouer, la **Nuit noire** quand la lumière est coupée.

![Les condiments : avant, Veilleuse, Emballages (écartée) et Nuit noire](images/pistes.png)

- **Veilleuse** : chaque pièce est un petit plateau de théâtre, avec un mur de fond, un sol à elle, de la nourriture géante en guise de meubles et sa propre lumière. La nuit est un bleu qui assombrit sans effacer.
- **Nuit noire** : les mêmes dessins presque éteints, une seule couleur de lumière par pièce, un sol mouillé qui reflète. Le moisi la déclenche en grillant l'ampoule. Pour la voir sans sabotage, ajouter `?nuit-noire` à l'adresse du jeu : seule l'image change alors.

## Règles à garder

- Le décor ne se met que là où l'on ne marche pas : contre les murs, ou à plat au sol. Il ne change ni les trajets ni les bots.
- Les objets de mission restent dans leur rectangle de `shared/map.js`, avec un contour plus marqué que le décor.
- Le décor n'a pas de visage, sauf le minuteur. Ses aliments sont bien plus grands que les joueurs, pour qu'on ne les confonde pas.
- La lumière du joueur monte sur le mur du fond, sinon le décor resterait toujours dans le noir.
- Le plan (touche M et tableau de bord) reste plus simple que la vue des joueurs. Il garde les objets à trait épais, lisibles en petit.

## Où c'est

| Fichier | Rôle |
|---|---|
| `public/scenery/rooms.js` | Ce qu'il y a dans chaque pièce : sol, mur, nourriture, lumières, air |
| `public/scenery/objects.js` | Les objets de la carte : missions, minuteur, ampoule, poignées de la porte |
| `public/scenery/sets.js` | Murs, couloirs, fond du frigo, et les deux ambiances (`VEILLEUSE`, `NUIT_NOIRE`) |
| `public/scenery/brush.js` | Les outils de dessin |
| `public/scenery.js` | Assemble le tout à chaque image, garde en mémoire ce qui ne bouge pas, dessine la nuit |

## La lumière coupée

Le jeu choisit l'ambiance avec `dark`, passé à `renderer.draw` dans `public/main.js`, selon l'état envoyé par le serveur. Les sains voient alors à 3 cases au lieu de 6 ; le moisi voit comme avant, dans la même ambiance. Règles : [sabotages.md](sabotages.md).

## Mesures du 25 décembre 2026

Dans Chrome sans fenêtre, sur le Mac de développement (M5 Pro), en traversant le frigo pendant de vraies parties avec six bots :

| | Images par seconde | Calcul d'une image (médiane) | Mémoire des canevas |
|---|---|---|---|
| Avant, 1920 × 1080 | 60 | 0,5 ms | 35 Mo |
| Veilleuse, 1920 × 1080 | 60 | 0,4 ms | 98 Mo |
| Nuit noire, 1920 × 1080 | 60 | 0,4 ms | 98 Mo |
| Veilleuse, taille de téléphone, processeur bridé 4 fois | 60 | 1,2 ms | 78 Mo |

Les tailles sont celles d'écrans à deux pixels par point. **Pas encore essayé sur un vrai téléphone** : c'est là que la mémoire pourrait gêner. Si c'est le cas, baisser `MAX_PIXELS` ou `MAX_SCALE` dans `public/scenery.js`.
