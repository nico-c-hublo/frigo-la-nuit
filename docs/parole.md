# La parole

Règles choisies et ajoutées au jeu le 25 décembre 2026, après une simulation. En réunion, on parle avec des **phrases toutes prêtes**, les mêmes pour les humains et les bots.

![Une réunion à six, vue par un joueur](images/reunion.png)

## Les règles

On touche une phrase, puis un joueur ou une pièce. Sur le téléphone, chaque phrase est un dessin avec un ou deux mots, chaque pièce a son emblème, et ce qui se dit s'affiche en dessins. La télé, elle, écrit les phrases en entier.

| Phrase | À compléter |
|---|---|
| Le corps était… | une pièce. Seulement pour qui a signalé le corps |
| Quand ça a sonné, j'étais… | une pièce |
| J'ai vu… | un joueur, puis une pièce. Un éliminé aussi : on l'a croisé avant |
| J'ai vu… attaquer ! | un joueur vivant |
| Je soupçonne… | un joueur vivant |
| Je fais confiance à… | un joueur vivant |
| Où étais-tu… ? | un joueur vivant |
| Je n'ai rien vu. | rien |

En mode Contamination, « Le corps était… » et « J'ai vu… attaquer ! » disparaissent, puisqu'il n'y a ni corps ni attaque visible. Une phrase les remplace : **« J'ai été contaminé, et … était tout près. »**, à compléter par un joueur. Tout le monde peut la dire, contaminé ou non.

- **Vrai ou faux** : on peut répondre « C'est vrai » ou « C'est faux » à la phrase d'un autre, sauf à une question. Le portrait s'ajoute à côté de la phrase. On peut changer d'avis.
- **Quand** : pendant la réunion, même après avoir voté. Elle dure toujours 75 s, ou moins si tout le monde a voté.
- **Qui** : les vivants. Les fantômes lisent.
- **Combien** : cinq phrases par réunion, à 2 s d'intervalle. Répondre à « Où étais-tu ? » ne compte pas, dire vrai ou faux non plus.
- **Mentir** : chacun dit ce qu'il veut. Le jeu ne vérifie rien et ne signale rien.
- **L'aide-mémoire** : les pièces où l'on est passé et les joueurs croisés depuis la dernière réunion sont proposés en premier, en jaune. Lui seul les voit, et tous les autres choix restent possibles. Dans un couloir, c'est la pièce la plus proche qui compte.
- **L'endroit du corps** n'est pas annoncé par le jeu : c'est à celui qui l'a trouvé de le dire, ou de mentir.

## Ce que la simulation montre

Avant de coder, avec le prototype de bots qui raisonnent, décrit dans [bots.md](bots.md), et les sabotages. Part des parties gagnées par les moisis :

| Joueurs | Muets | Positions et heures exactes | Phrases, avec « juste avant » ou « plus tôt » | Phrases du jeu | Phrases du jeu, sans l'endroit du corps |
|---|---|---|---|---|---|
| 5 | 59 % | 51 % | 48 % | 48 % | 65 % |
| 7 | 48 % | 18 % | 28 % | 21 % | 39 % |
| 8 | 81 % | 54 % | 67 % | 64 % | 71 % |
| 10 | 74 % | 24 % | 27 % | 28 % | 48 % |

200 parties par case, soit une marge de 5 à 7 points.

- **L'endroit du corps est la phrase la plus utile.** Sans elle, une bonne part du gain disparaît.
- **Préciser le moment ne change rien de mesurable.** « Juste avant » et « plus tôt » ont été abandonnés : un choix de moins à faire au téléphone.
- **Limites** : dans cette simulation, personne ne ment sur l'endroit du corps. Les soupçons, la confiance, les questions et les vrai ou faux n'ont pas été simulés.

## Ce que disent les bots du jeu

- L'endroit du corps s'ils l'ont signalé, et qui ils ont vu attaquer.
- Le plus souvent, où ils étaient, puis où ils ont vu les deux derniers joueurs croisés. Une fois sur sept environ, seulement « Je n'ai rien vu ».
- **Le moisi ment le moins possible** : seulement s'il est encore dans la pièce où il a attaqué. Il se dit alors dans une autre, si possible une où il n'a croisé personne. Si quelqu'un dit l'avoir vu là où il a attaqué, il se tait. Il ne parle ni de sa victime, ni de son complice, et accuse celui qui paraît le plus suspect.
- Ils répondent quand on leur demande où ils étaient, et disent vrai ou faux aux phrases qui parlent d'eux, ou dont ils savent quelque chose.
- **Une phrase à la fois.** Après une phrase, d'un humain ou d'un bot, ils se taisent au moins 2,5 s, le temps de la lire. L'endroit du corps, une attaque vue et la réponse à « Où étais-tu ? » passent d'abord, puis ceux qui ont le moins parlé. Il arrive, environ deux fois sur cent, que deux bots se lancent en même temps.
- **Ils ne répètent pas.** Celui qui allait dire la même chose répond « C'est vrai », sauf s'il parle de lui : où il était, ou près de qui il a été contaminé. Pour confirmer ce que dit un autre, une seule voix suffit ; pour démentir, chacune compte.
- **Ils gardent la fin pour les soupçons**, puis votent : vers 30 s à quatre survivants, 50 s à neuf. Ce qu'ils n'ont pas eu le temps de dire est oublié.
- **Ils écoutent.** Ils demandent où il était à celui qu'ils soupçonnent, disent qui ils soupçonnent, puis votent. Voir [bots.md](bots.md).

Avec le vrai jeu et une horloge accélérée, 200 parties par case, avant puis après l'ajout des phrases. Les bots ont changé depuis : chiffres actuels dans [bots.md](bots.md).

| Joueurs | Moisis gagnants | Durée médiane d'une partie |
|---|---|---|
| 5 | 89 → 90 % | 99 → 125 s |
| 7 | 79 → 76 % | 180 → 241 s |
| 8 | 100 → 98 % | 92 → 127 s |
| 10 | 98 → 98 % | 137 → 202 s |

- Les écarts de victoires sont dans la marge (1 à 6 points), ce qui est normal : ces bots n'écoutaient pas encore.
- Les parties durent plus longtemps parce que les bots votent entre 20 et 35 s après le début de la réunion, au lieu de 4 à 12 s, pour laisser le temps de parler. Depuis le 26 décembre, ils votent encore plus tard.

Avant puis après « une phrase à la fois », sur 300 parties par case :

| | 5 joueurs | 7 joueurs | 9 joueurs | 10 joueurs |
|---|---|---|---|---|
| Entre deux phrases | 1,4 → 4,4 s | 1,0 → 4,2 s | 0,8 → 4,1 s | 0,7 → 3,9 s |
| Phrases par réunion | 12 → 6 | 16 → 8 | 21 → 10 | 23 → 11 |
| Vrai ou faux par réunion | 9 → 3 | 15 → 4 | 23 → 6 | 27 → 7 |
| Durée d'une réunion | 33 → 33 s | 33 → 38 s | 34 → 46 s | 34 → 47 s |

Les moisis ne gagnent ni plus ni moins souvent : chiffres dans [bots.md](bots.md). Deux fois moins de phrases suffisent donc aux bots pour voter aussi bien.

## Dans le code

- `shared/speech.js` : les phrases. `mode` réserve une phrase à un seul mode de jeu. En ajouter une ici suffit pour qu'elle s'affiche et se dise ; il reste à décider si les bots s'en servent.
- `shared/memory.js` : l'aide-mémoire. Il reste chez le joueur, le serveur n'en sait rien. Les bots ont le même.
- `game.js` : `say` et `answer`, qui font respecter les règles.
- `shared/rules.js` : `SAY_EACH` et `SAY_GAP_MS`.
- `public/talk.js` : la conversation et les boutons.
- `public/pictograms.js` : le dessin de chaque phrase (`SIGNS`) et de chaque pièce (`EMBLEMS`).
