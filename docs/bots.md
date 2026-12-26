# Des bots qu'on prend pour des joueurs

Proposition du 25 décembre 2026, appuyée sur un prototype et plusieurs milliers de parties simulées. **Le socle, les phrases toutes prêtes et l'écoute sont dans le jeu** : les bots retiennent ce qui se dit, le comparent à ce qu'ils ont vu et votent en conséquence. Les phrases sont décrites dans [parole.md](parole.md).

## En bref

1. **Séparer le bot en couches** : sens, mémoire, soupçons, intentions, gestes. C'est fait. Avant, une seule boucle faisait tout, et plusieurs défauts venaient de là.
2. **Calculer les soupçons, sans modèle d'IA.** Qui pouvait être près du corps à ce moment-là est une affaire de distances et de temps : le code y répond en 1 ms environ (médiane).
3. **Faire parler les joueurs, bots compris, par phrases toutes prêtes avant le texte libre.** C'est ce qui change le plus le jeu, et c'est là qu'un bot se confond le mieux avec un humain.
4. **Garder Jev pour comprendre et doser la conversation**, quand le chat écrit arrivera. Pas pour se déplacer, ni pour déduire.
5. **Enregistrer de vrais joueurs.** Sans eux, « naturel » reste une opinion.

## Dans le jeu

| Fichier de `bots/` | Couche |
|---|---|
| `bot.js` | Assemble les autres et tient à jour ce que le bot sait. On lui donne l'heure, le hasard et une fonction `send`, comme à `game.js`. |
| `names.js` | Des noms qu'un joueur aurait pu taper |
| `temper.js` | Le caractère : au pouce ou au clavier, vif ou lent, audacieux ou non, ses missions préférées |
| `senses.js` | Remarquer prend un moment, plus long pendant une mission |
| `plans.js` | Les intentions. Un seul projet à la fois ; l'abandonner n'en laisse rien, délais compris |
| `hands.js`, `paths.js` | Les gestes, et les trajets autour des murs et des objets |
| `doubts.js` | Les soupçons : qui peut être moisi, d'après ce qu'il a vu, entendu, et les votes |
| `traces.js` | La même chose en mode Contamination : qui peut être la souche, d'après qui était près de chaque contaminé |
| `meeting.js` | Ce qu'il dit en réunion, ce qu'il répond, et son vote |
| `greetings.js` | Il rend les coucous, la plupart du temps, et n'en fait jamais le premier |

La mémoire est celle de l'aide-mémoire des joueurs, `shared/memory.js`.

    npm run bench -- 5,7,8,10 --rounds=200

Le banc d'essai fait jouer ces mêmes bots avec le vrai `game.js` et une horloge accélérée, puis affiche qui gagne et les manies qu'un joueur remarquerait. Une même graine redonne exactement les mêmes parties.

### Ce que chaque étape a changé

Part des parties gagnées par les moisis, à chaque étape :

| | 5 joueurs | 7 joueurs | 8 joueurs | 10 joueurs |
|---|---|---|---|---|
| Anciens bots | 87 % | 77 % | 100 % | 98 % |
| Avec le socle, vote au hasard | 82 % | 50 % | 97 % | 92 % |
| Ils raisonnent, mais n'écoutent pas | 59 % | 40 % | 83 % | 73 % |
| Ils écoutent | 55 % | 17 % | 56 % | 29 % |
| Le moisi est plus malin | 63 % | 31 % | 77 % | 57 % |
| Une phrase à la fois en réunion | 60 % | 26 % | 79 % | 54 % |
| **Au rythme des joueurs** | **68 %** | **33 %** | **83 %** | **53 %** |

200 à 1000 parties par case, soit une marge de 1 à 7 points. L'avant-dernière ligne ne change rien de mesurable : elle sert aux humains, qui n'avaient pas le temps de lire. Voir [parole.md](parole.md). La dernière est expliquée juste après.

- **À partir de 7 joueurs, c'est surtout l'écoute qui compte.** À 5, raisonner sur ce qu'on a vu suffit presque.
- **Le moisi plus malin regagne du terrain partout.** À 10 joueurs, la partie est à peu près équilibrée. Les sains restent favoris à 7, et les moisis à 8 : voir l'équilibre dans [ameliorations.md](ameliorations.md).
- **Les soupçons sont justes, sauf entre 60 et 80 %.** Un soupçon annoncé à 25 % vise un moisi 22 à 30 % du temps selon la table, et 96 % du temps ou plus quand il est annoncé à 97 %. Mais ceux annoncés à 65 ou 75 % n'en visent un que 45 à 67 % du temps : les bots y sont trop sûrs d'eux.
- **Les votes des sains** : de 19 à 42 % visent un moisi, 12 à 25 % un sain, le reste est blanc. Avant le moisi plus malin, 33 à 58 % visaient un moisi.

### Au rythme des joueurs

Réglé le 26 décembre 2026 sur les 14 parties enregistrées ce jour-là, dont 12 à trois humains et un bot. Médianes ; entre parenthèses, le nombre de mesures. Les bots sont mesurés dans des parties simulées à 4 joueurs.

| | Humains | Bots, avant | Bots, après |
|---|---|---|---|
| Thermostat | 2,0 s (17) | 3,5 s | 2,0 s |
| Grille à dégivrer | 4,1 s (11) | 6,8 s | 3,7 s |
| Bocaux | 4,5 s (15) | 7,5 s | 4,4 s |
| Ventilateur | 3,5 s (12) | 4,9 s | 3,5 s |
| Périmés | 8,3 s (15) | 8,7 s | 7,9 s |
| Joint | 3,5 s (9) | 8,0 s | 3,4 s |
| Écoulement | 4,9 s (13) | 8,2 s | 4,9 s |
| Mission finie, puis premier pas | 1,5 s (41) | 0,6 s | 1,5 s |
| Chemin parcouru, 1 = le plus court | 1,35 (41) | 0,98 | 1,27 |
| Temps du trajet, pause comprise, 1 = tout droit sans s'arrêter | 2,0 (41) | 1,2 | 1,8 |
| Ampoule grillée : la main dessus | 7,4 s (7) | 5,6 s | 6,9 s |
| Porte ouverte : la main dessus | 17,5 s (6) | 7,4 s | 9,8 s |
| Missions commencées là où quelqu'un est déjà | 13 % | 19 % | 9 % |

- **Les humains sont plus rapides sur une mission, et plus lents entre deux.** D'une mission finie à la suivante, ils mettent 18 s et les anciens bots 14 : ne régler que la durée des missions aurait éloigné les bots des joueurs.
- **Les détours se font dans les pièces.** Les joueurs prennent le bon couloir, puis tournent, dépassent et reviennent. Un bot passe donc par un endroit choisi au hasard dans une pièce, pour allonger son trajet d'autant (`findByway`, dans `paths.js`). Pas pour attaquer, donner l'alerte ou sonner : il va alors droit au but.
- **On finit sa mission avant d'aller réparer** : cinq joueurs sur les six surpris en pleine mission l'ont fait. Les bots la lâchaient.
- **Un bot qui voit quelqu'un devant une mission en choisit une autre**, une fois sur deux s'il était déjà en route.

Ce qui reste différent : les bots marchent toujours à pleine vitesse (les joueurs à 91 %), vont plus vite à la porte ouverte et enchaînent encore les missions en 13 s. La porte n'a que six mesures : pas assez pour aller plus loin. Les votes et les mensonges n'ont pas été touchés, faute de mesures.

### Comment un bot soupçonne

Il passe en revue toutes les équipes de moisis possibles et se demande si chacune explique :

- ce qu'il a vu : une attaque, qui était près du corps, qui l'a laissé en vie alors qu'ils étaient seuls ;
- ce qui s'est dit : hors de l'équipe, personne ne ment. Deux témoignages contraires désignent donc l'un des deux. Dire « C'est vrai », c'est témoigner aussi ;
- les votes passés : un moisi vote rarement contre son complice.

Il s'en sert pour voter, mais aussi pour répondre « C'est vrai » ou « C'est faux » quand il sait, demander « Où étais-tu ? » à qui ne l'a pas dit, et annoncer « Je soupçonne… ». Il vote blanc s'il n'est pas assez sûr ; le seuil dépend de son caractère, et baisse quand une perte de plus ferait perdre la partie. Le moisi accuse celui qui paraît le plus suspect aux yeux des autres, jamais son complice.

### Comment joue le moisi

Mesuré sur l'ancien moisi, quand son attaque n'était pas dénoncée : il était exclu 40 à 67 % des fois où il signalait lui-même le corps, 43 à 55 % quand il démentait quelqu'un, 33 à 40 % quand il mentait, et 20 à 27 % quand il disait vrai. Le nouveau en tire quatre règles :

- **Mentir le moins possible.** Il dit où il est vraiment, sauf s'il est encore dans la pièce où il a attaqué. Il choisit alors une autre pièce, si possible une où il n'a croisé personne.
- **Se taire plutôt que démentir** quand on l'a vu dans cette pièce.
- **Rarement signaler sa victime.** Rarement et non jamais : sinon, avec un seul moisi, celui qui signale serait toujours innocent.
- **Ne pas attaquer devant témoin**, sauf si une perte de plus fait gagner la partie. Les attaques vues par un sain passent de 5 à 11 % à 1 à 3 %.

Essayé et abandonné, faute d'effet mesurable : calculer l'alibi le moins suspect, aller se montrer ailleurs, chercher les joueurs isolés, confirmer l'alibi du complice, voter plus vite. Attendre que personne ne soit passé récemment lui fait même perdre du temps : à 7 joueurs, les sains gagnent alors par les missions dans plus de 40 % des parties, contre environ 20 %.

### En mode Contamination

- **Celui qui apprend sa contamination** cherche qui est resté près de lui 20 à 50 s plus tôt, et en oublie un sur trois environ. Six fois sur dix, il le dit à la réunion, même si un autre a déjà désigné le même joueur : c'est un témoignage de plus, pas une répétition.
- **Chacun recoupe** ces témoignages avec ce qui lui est arrivé, et se méfie un peu plus de qui témoigne. Celui qui est allé au congélateur sans que la partie s'arrête est innocenté.
- **On vote plus facilement** : à partir de 40 % de soupçon, puisqu'une nuit au congélateur coûte peu.
- **Un moisi vise quelqu'un qui n'est pas seul**, pour que la victime hésite, qu'il soit la souche ou un converti. Après 15 s sans trouver de groupe, il se contente d'un joueur isolé.
- **Ils raisonnent comme si seule la souche contaminait.** Un témoignage tardif peut donc désigner un converti sans que les bots s'en méfient : à corriger si les parties entre humains montrent que cela compte.
- **Un moisi accuse** le plus souvent quelqu'un qu'il vient de croiser.

    npm run bench -- 5,7,10 --rounds=200 --mode=contamination

Les proportions sont des suppositions, à régler sur de vraies parties. Résultats dans [ameliorations.md](ameliorations.md).

### Ce que le socle a changé

Anciens bots, puis socle, sur 300 et 600 parties par case :

| | 5 joueurs | 7 joueurs | 8 joueurs | 10 joueurs |
|---|---|---|---|---|
| Moisis gagnants | 87 → 82 % | 77 → 50 % | 100 → 97 % | 98 → 92 % |
| Victoires par missions | 0 → 5 % | 4 → 29 % | 0 → 2 % | 0 → 5 % |
| Moisi figé après une attaque, pour 100 parties | 56 → 0 | 113 → 1 | 104 → 1 | 188 → 1 |
| Fausse fin de mission, pour 100 parties | 56 → 0 | 108 → 2 | 93 → 2 | 171 → 3 |
| Missions faites à deux en même temps | 16 → 22 % | 21 → 29 % | 27 → 33 % | 31 → 36 % |

- La marge est de 1 à 5 points sur les victoires.
- **À 7 joueurs, le jeu devenait équilibré**, presque uniquement grâce aux victoires par missions. L'écoute l'a fait pencher du côté des sains.
- **Les fausses fins de mission qui restent sont normales** : dans les sept cas regardés, le bot dit avoir fini à l'instant où une réunion ou la fin de partie commence.
- **Les missions en double augmentent**, parce que les bots tiennent maintenant compte du trajet : voir [ameliorations.md](ameliorations.md).

## Ce que montrait le prototype

Avant le socle et avant les sabotages, avec une horloge accélérée. « Bots actuels » désigne donc ici les anciens bots. Part des parties gagnées par les moisis :

| | 5 joueurs | 7 joueurs | 10 joueurs |
|---|---|---|---|
| Bots actuels | 84 % | 99 % | 97 % |
| Bots actuels, sans moisi figé ni fantôme obstiné | 79 % | 99 % | 96 % |
| Prototype, vote au hasard | 67 % | 97 % | 90 % |
| Prototype avec déduction | 61 % | 88 % | 79 % |
| Avec déduction et quelques mots en réunion | 52 % | 76 % | 23 % |
| Avec déduction et témoignages complets | 42 % | 70 % | 14 % |

300 parties par case, 200 pour « quelques mots », soit une marge de 1 à 7 points. « Quelques mots » : l'endroit du corps et qui l'on a vu attaquer, toujours ; sept fois sur dix, le dernier endroit où l'on était et deux personnes vues, au plus. Tout cela avec la position et l'heure exactes : c'est plus précis que les phrases du jeu, mesurées dans [parole.md](parole.md).

- **Corriger les défauts un par un ne suffit pas.** Le moisi ne reste plus figé, mais le résultat des parties ne bouge presque pas.
- **Sans parole, un sain ne peut presque rien savoir.** La réunion annonce qui est mort et qui l'a trouvé, pas où. Un bon raisonnement manque alors de matière.
- **Les soupçons calculés sont honnêtes.** À 10 joueurs, sans parole, ceux annoncés à 40 % visent un vrai moisi 40 % du temps ; à 57 %, 56 % du temps.
- **À 7 joueurs, le déséquilibre vient de la règle.** Avec quelques mots, les moisis gagnent 75 % des parties à deux et 15 % s'il n'y en a qu'un. À 8 joueurs et deux moisis : 53 %. Depuis, le jeu n'a deux moisis qu'à partir de 8 joueurs.

### Ce qui trahissait un bot

![Trajets de six parties à sept : à gauche les bots actuels, à droite le prototype](images/trajets-bots.png)

| | Anciens bots | Bots du jeu |
|---|---|---|
| Marche au centre exact des couloirs | 92 % du temps | 14 % |
| Remarque un corps en vue | aussitôt | en 0,3 à 0,6 s, le plus souvent |
| S'arrête devant une mission | toujours à la même distance | distance variable |
| Moisi devant un corps | ne le signale jamais | le signale parfois |
| Réunion au minuteur | jamais | s'il a vu une attaque |
| Fantôme | suit les couloirs | traverse les murs |
| Nom | « Bot 3 » | « Bot 3 », à faire |

L'image vient du prototype, dont les gestes ont été repris.

## L'architecture

Un bot reste un joueur connecté comme les autres, qui ne sait que ce que son personnage voit.

| Couche | Rôle | Ce qu'elle corrige |
|---|---|---|
| Sens | Voir n'est pas remarquer : délai variable, plus long pendant une mission | Réactions instantanées |
| Mémoire | Qui, où, quand, avec qui ; ce que chacun a dit et voté | Votes au hasard |
| Soupçons | Toutes les équipes de moisis possibles (36 au plus), chacune notée selon ce qu'elle explique | Votes au hasard |
| Intentions | Un seul projet à la fois, abandonné proprement s'il arrive autre chose | Moisi figé, fantôme obstiné |
| Gestes | Un vrai trajet, suivi au clavier (8 directions) ou au doigt, avec de petites erreurs | Lignes droites, bots coincés |
| Parole | Ce que le bot veut dire, avant de choisir les mots | Prépare le chat |

Un **caractère** traverse ces couches et dure toute la session : prudent ou audacieux, vif ou lent, bavard ou discret, sûr de lui ou non. Il doit aussi limiter le bot : un bot qui déduit trop bien passe pour un tricheur.

L'horloge, le hasard et la connexion sont donnés au bot, comme pour `game.js`. Le même code joue donc en vrai et dans le banc d'essai.

## La parole : une seule idée pour les emotes, l'écrit et la voix

Le bot décide d'abord d'un **acte de parole** : « j'étais aux œufs », « j'ai vu Maki près du moteur », « je soupçonne Lait », « pourquoi moi ? », « je passe ». Le canal ne change que la mise en mots.

1. **Phrases toutes prêtes et emotes d'abord.** Humains et bots ont exactement le même vocabulaire : rien à comprendre, rien à générer, aucun style qui trahit. C'est aussi plus rapide au téléphone. Les phrases sont dans le jeu, pas les emotes.
2. **Chat écrit ensuite.** Il faut traduire les messages en actes de parole, puis écrire ceux des bots.
3. **Voix en dernier.** C'est la même chaîne, avec transcription et synthèse en plus. C'est là qu'un bot sera le plus difficile à faire passer pour un humain.

Un moisi ment par le choix de l'acte : il cache le moment de l'attaque et protège son complice. Le modèle qui écrit ne décide jamais du mensonge.

## Jev : où il aide, où il n'aide pas

[Jev](https://docs.typesafe.ai/concepts/system-one) répond à des questions fermées sur une situation décrite en texte, avec une probabilité par réponse. Il n'écrit pas de texte.

| Décision | Jev ? | Pourquoi |
|---|---|---|
| Se déplacer, réagir, poursuivre | Non | Une réponse prend environ 0,4 s, et il en faudrait plusieurs par seconde |
| Déduire qui est moisi | Non | Son éditeur le dit [faible en calcul, en comptage et en comparaison de dates](https://docs.typesafe.ai/model-jaggedness.md) |
| Attaquer ou attendre, voter | À comparer | Le calcul suffit déjà ; Jev pourrait nuancer |
| Comprendre un message : qui accuse qui, est-ce une question, une blague ? | **Oui** | Plusieurs questions fermées en un seul appel |
| Se taire, répondre, accuser, se défendre | **Oui** | Un jugement social ; tirer au sort selon ses probabilités évite les bots prévisibles |
| Écrire la phrase | Impossible | Il faut un modèle de langage, par exemple [Claude Haiku 5.5](https://platform.claude.com/docs/en/models/haiku-5-5/overview) |

À savoir avant de s'engager :

- **Pas encore essayé ici** : il faut une clé d'API. Aucune des études lues ne le teste sur un jeu à information cachée.
- **Dans la seule étude lue qui oppose des modèles de décision à des règles simples sur un jeu, les règles font [au moins jeu égal](https://arxiv.org/abs/2611.28713).** D'où l'ordre proposé : un bon bot sans modèle, puis Jev s'il fait mieux.
- **Le français n'est pas mentionné** dans la documentation lue. C'est le premier essai à faire, avec de vrais messages de joueurs.
- **Coût négligeable** : à [0,042 $ par million de jetons lus](https://docs.typesafe.ai/models.md), environ 150 appels de 1 000 jetons coûtent moins d'un centime par partie. C'est une estimation.
- **Les messages des joueurs partiraient chez un tiers.** Il faudra le leur dire.
- **Le jeu doit marcher sans lui** : si la réponse tarde, le bot suit son propre calcul.

## Savoir si c'est réussi

- **La mesure qui compte** : en fin de partie, demander « qui était un bot ? », puis le révéler. L'objectif est atteint quand les joueurs ne désignent pas les bots plus souvent que les humains. Attention, un humain est souvent pris pour un bot : dans [une étude](https://www.frontiersin.org/articles/10.3389/frobt.2020.531805/full), 45 % seulement des humains ont été reconnus comme tels.
- **Le réglage** : enregistrer les gestes des joueurs humains, délais, trajets, durée de chaque mission, moment du vote, et en tirer les valeurs des bots.
- **Prévenir sans gâcher** : annoncer au salon que des bots peuvent compléter la table, sans dire lesquels. Aujourd'hui, seuls la télé et le premier joueur voient leur nombre. Et depuis qu'on peut prendre le personnage d'un bot, un joueur attentif devine lesquels : leurs personnages ne sont pas grisés. En Europe, l'article 50 du règlement sur l'IA impose depuis août 2026 d'informer les personnes qui échangent avec une IA. Son application à un jeu comme celui-ci reste à vérifier.

## Étapes proposées

1. **Le socle, sans modèle** : les couches, le banc d'essai, les soupçons et des noms crédibles. C'est fait.
2. **De vrais joueurs** : `npm run stats` mesure leurs habitudes à côté de celles des bots, voir [tableau-de-bord.md](tableau-de-bord.md). Les gestes sont réglés dessus. Restent les votes et la parole, après d'autres soirées, et « qui était un bot ? ».
3. **Phrases toutes prêtes et emotes**, pour tout le monde. Les phrases sont faites, avant les étapes 1 et 2. Restent les emotes, puis revoir l'équilibre.
4. **Chat écrit** : comparer Jev et Haiku sur les mêmes messages en français, garder le meilleur.
5. **Voix.**

## Limites de ces mesures

- Ce sont des bots contre des bots. Ils parlent et raisonnent selon les mêmes hypothèses, ce qui est favorable : avec des humains, la déduction sera moins juste.
- La durée des missions, les pauses et les trajets viennent de peu de joueurs, presque toujours les trois mêmes. Le temps de remarquer quelqu'un, la parole et le vote restent des estimations.
- Des humains ont joué avec ces bots, mais on ne leur a pas demandé qui en était un : rien ne prouve qu'ils passent pour des humains.
