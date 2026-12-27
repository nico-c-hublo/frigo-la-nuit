# Historique

Ce qui a été fait et pourquoi, du plus récent au plus ancien. Le détail des changements est dans git, à partir du 25 décembre 2026.

## 27 décembre 2026 : des parties gardées, qu'on peut comparer

**But** : réunir les parties enregistrées pour régler le jeu et les bots. Rien n'y disait avec quelle version des règles on avait joué, chaque copie du code avait son propre dossier, et les pseudos y étaient écrits.

**Fait**

- Une fiche en tête de chaque partie : version du jeu, empreinte des règles, machine, réglages du salon, nom unique.
- Un seul dossier par ordinateur, hors du code. Les parties finies y sont compressées.
- Ni pseudo ni adresse du réseau sur le disque : le nom du personnage, et un numéro tiré au hasard par chaque téléphone.
- `npm run stats` ne mélange plus les versions.
- Toutes les parties sont gardées, même avec `npm start`.
- Les 23 parties déjà enregistrées ont été converties. Leurs mesures sont restées exactement les mêmes.
- Quatre tests de plus.

**Choix**

- Le format reste une ligne JSON par information : tout y est, 10 fois par seconde, et l'on peut y chercher plus tard ce à quoi on n'avait pas pensé. Le bilan de 23 parties prend moins d'une demi-seconde : une base de données n'apporterait rien pour l'instant.
- Les versions se séparent d'après les règles et les bots, pas d'après le commit : changer un dessin ne doit pas couper une série de parties en deux. Un changement d'écran peut pourtant changer la façon de jouer ; le commit, gardé aussi, permet de le retrouver.
- Pas de dépôt git pour réunir les parties. Le lieu commun reste à choisir.

**Pas vérifié** : sur un vrai téléphone, ni sur la console branchée à la télé.

## 26 décembre 2026 : le premier joueur prépare la partie

**But** : tout le monde pouvait changer le mode et la règle, et les bots ne s'invitaient que depuis la télé ou un terminal. Une fois entré, on ne pouvait plus changer de personnage.

**Fait**

- Le premier humain arrivé porte une toque de cuisinier. Lui seul, avec la télé de l'ordinateur du jeu, choisit le mode, la règle et le nombre de bots. Les autres voient ses choix ; s'ils y touchent, on leur montre qui décide.
- Les autres ont un bouton « Prêt ». « Jouer » n'existe plus que pour le premier joueur, montre les visages de ceux qu'on attend et se débloque quand tous sont prêts. C'est à refaire avant chaque partie.
- Au salon, le portrait en haut à gauche devient un bouton pour changer de personnage.
- Un humain peut prendre le personnage d'un bot, en arrivant ou plus tard. Le bot en reçoit un autre, au hasard.
- Six tests de plus.

**Choix**

- La télé garde ses pouvoirs : on peut toujours tout préparer à la manette. Elle attend aussi que tout le monde soit prêt.
- Le premier joueur n'a pas à se dire prêt : il le dit en lançant.
- Les bots se disent prêts comme les autres, entre une demi-seconde et deux secondes après leur arrivée. Avec `--auto`, ils ne lancent plus la partie eux-mêmes si un humain est là.
- Un téléphone qui se met en veille au salon perd sa connexion : la toque passe au suivant, puis revient au premier avec lui.
- Rien n'est marqué sur les personnages des bots, mais on peut les deviner puisqu'ils ne sont pas grisés. En partie, le serveur n'en dit plus rien.

**Pas vérifié** : sur de vrais téléphones, et avec un enfant. Essayé avec trois pages de téléphone et une télé, dans un navigateur sans écran.

## 26 décembre 2026 : une cuisine qui vit, et des effets

**But** : l'écran de la télé ne bougeait presque pas pendant la partie. Une ampoule cassée, une mission réussie, une élimination ou la fin de la partie ne se voyaient qu'à un encart ou à un texte.

**Fait**

- La cuisine vit pendant la partie : le moteur tousse, a le hoquet ou cale, on frappe à la porte, tout dégringole, le robinet goutte, la bouilloire siffle, un aliment jette un œil dehors. Neuf bruits calculés vont avec.
- Un chat dort sur le frigo. Il ouvre un œil ou sursaute selon le bruit.
- L'ampoule éclate en morceaux, la porte s'ouvre et claque, le givre et la moisissure gagnent le frigo.
- Sur les téléphones : la mission réussie, l'écran mangé de la victime, l'attaque vue ou faite, et des vibrations là où le téléphone le permet.
- Une scène commune pour le début des réunions, la réponse du vote et la fin de la partie.
- Une page pour tout revoir, `maquettes/effets/`.
- Sept tests de plus.

**Choix**

- Force douce, et sons calculés plutôt qu'enregistrés, retenus sur la page.
- La réponse du vote n'arrive qu'après la chute dans la poubelle, avec son bruit. Le résultat reste 7,5 s à l'écran au lieu de 6, avant le film.
- Le serveur dit à la télé qu'une mission vient d'être finie, mais 2 à 7 s plus tard, sans dire qui, et aussi pour un moisi qui fait semblant.
- Pendant un sabotage, la cuisine ne fait plus rien : une partie agitée en montre donc moins.

Règles à garder dans [direction-artistique.md](direction-artistique.md).

**Pas vérifié** : les sons à l'oreille par celui qui les a écrits, les effets sur un vrai téléphone, et la fluidité sur la console branchée à la télé.

## 26 décembre 2026 : des bots au rythme des joueurs

**But** : l'équilibre se mesure entre bots, et leurs gestes n'étaient que des estimations. Les 14 premières parties enregistrées permettent de les régler sur de vrais joueurs.

**Fait**

- La durée des missions, la pause après chacune et les détours dans les pièces suivent ceux des joueurs. Mesures dans [bots.md](bots.md).
- Un bot finit sa mission avant d'aller réparer.
- Un bot laisse le plus souvent une mission à qui est déjà devant. Les missions en double passent de 21 à 11 % à 4 joueurs, et de 36 à 20 % à 10.
- Quatre tests de plus. Trois autres ont été adaptés : une mission plus courte ne laissait plus le temps d'attaquer pendant, et deux graines ne donnaient plus de changement de camp.

**Ce que cela change**

- En Classique, les victoires par missions passent de 20 à 7 % à 7 joueurs. Les victoires des moisis montent de 23 à 33 % à 7 ; ailleurs, l'écart est proche de la marge d'erreur.
- En Contamination, les moisis gagnent plus souvent, surtout à 8 (de 49 à 59 %) et à 10 (de 59 à 71 %). C'est le rythme qui joue, pas les missions en double : essayé séparément, avant que les convertis contaminent.
- Les règles n'ont pas changé. Nouveaux tableaux dans [ameliorations.md](ameliorations.md).

**Une idée fausse, corrigée en mesurant** : les joueurs finissent leurs missions plus vite que les bots, on pouvait donc croire que les sains étaient sous-estimés. C'est l'inverse, parce qu'ils perdent plus de temps entre deux missions qu'ils n'en gagnent dessus.

## 26 décembre 2026 : les convertis contaminent aussi

**But** : dans la première partie de Contamination avec un humain, celui-ci a changé de camp puis cherché à contaminer les autres. Son bouton ne faisait que coucou, et il n'a pas saboté une seule fois.

**Fait**

- Qui a changé de camp contamine comme la souche, avec le même bouton, mais toutes les 25 s au lieu de 12, et pas avant 25 s dans une nuit. Envoyer la souche au congélateur fait toujours gagner les sains.
- Tous les moisis voient qui est déjà contaminé, pour ne pas s'y remettre à deux. Si deux moisis visent la même personne, le plus rapide l'emporte et l'autre peut repartir aussitôt.
- L'annonce « Moisi ! » montre en dessins les deux pouvoirs, contaminer et saboter depuis la carte, et reste 7 s au lieu de 4,5. Un toucher la ferme toujours.
- Le film de la télé montre plusieurs contaminations à la fois. `npm run bench` et `npm run stats` comptent celles des convertis.
- Trois tests de plus.

**Choix**

- 25 s plutôt que 12 : entre bots, l'équilibre reste le même à la marge près, et la souche garde un rôle à part. Chiffres dans [ameliorations.md](ameliorations.md).
- La victime ne reçoit toujours aucun message. Seuls les moisis en reçoivent un.
- Le raisonnement des bots n'a pas changé : ils croient encore que tout vient de la souche.

**Pas vérifié** : la nouvelle règle entre humains, et l'annonce avec un enfant.

## 26 décembre 2026 : de quoi comparer la prochaine soirée

**But** : savoir si les corrections de la réunion ont servi. `npm run stats` comptait déjà ceux qui ne votent pas, mais pas le reste.

**Fait**

- Trois lignes de plus : les parties sans aucune réunion, l'alerte donnée moins d'une seconde après sa propre attaque, et les joueurs sains restés 4 s près d'un corps sans le dire. Sur les parties de la première soirée : 7 sur 12, 2 sur 10 et 2 sur 5.
- En Contamination, les habitudes ne voyaient pas les réunions, ouvertes par la sonnerie de la nuit : ceux qui n'y votent pas n'étaient pas comptés. Et un joueur qui a changé de camp ne compte plus parmi les sains.
- Deux tests de plus.

## 26 décembre 2026 : une réunion qu'on réussit du premier coup

**But** : à la première soirée entre humains, sept fois sur dix, celui qui pouvait voter ne l'a pas fait. Voir [ameliorations.md](ameliorations.md).

**Fait**

- Toucher un visage demande tout de suite « à la poubelle ? » (ou « au congélateur ? », en Contamination), en grand, oui ou non. Accuser quelqu'un le propose aussi, une fois par personne.
- Dans les 25 dernières secondes, celui qui n'a pas voté ne voit plus que les visages et « personne ».
- En Classique, après une attaque, le bouton se repose une seconde : un double appui ne donne plus l'alerte sur sa propre victime.
- Près d'un corps, le bouton d'alerte grossit et bat.
- On ne peut plus agrandir la page avec les doigts. Si cela arrive quand même, le journal du tableau de bord le dit.
- Deux tests de plus. Les règles et les bots n'ont pas changé.

**Choix**

- La rotation n'est pas bloquée : Safari sur iPhone ne le permet ni à une page, ni à une application ajoutée à l'écran d'accueil, d'après les [données de compatibilité de MDN](https://github.com/mdn/browser-compat-data). Le jeu et la réunion tiennent dans les deux sens.
- Pas d'application à installer (PWA) : elle ne bloquerait pas la rotation sur iPhone, rien ne dit qu'elle bloquerait le zoom, et chaque invité devrait l'ajouter à la main au lieu de scanner le QR code.

**Pas vérifié** : le blocage du zoom sur un vrai iPhone.

## 26 décembre 2026 : le mode Contamination

**But** : un second mode, où personne n'est éliminé et où l'on peut changer de camp en cours de partie.

**Fait**

- Une souche contamine en restant près des autres, le vote envoie au congélateur pour une nuit, et la partie dure quatre nuits. Règles complètes dans le [README](../README.md#le-mode-contamination).
- Une ligne « Mode » sur la porte du frigo et un bouton au salon des téléphones.
- Les animations qui attendaient dans la maquette sont dans le jeu, dans les trois styles.
- Des bots qui cherchent la souche d'après qui était près de chaque contaminé, et une souche qui se cache dans les groupes.
- Le film, le tableau de bord, le banc d'essai et le bilan connaissent ce mode.
- Dix-huit tests de plus. Le mode Classique n'a pas changé : douze parties de bots avec les mêmes graines sont identiques avant et après.

**Choix**

- **Rien ne trahit une contamination.** La victime ne reçoit aucun message sur le moment, pas même un message sans contenu. Seule la souche voit qui elle a contaminé.
- **Moisi un jour, moisi jusqu'à la fin.** Dans la maquette, une nuit au congélateur guérissait aussi ceux qui avaient changé de camp : redevenus sains, ils connaissaient la souche et n'avaient plus qu'à la dénoncer. Le froid ne guérit donc que les contaminés.
- **Aucun joueur n'en soigne un autre** : sans limite, cela cassait la tension.
- **Personne ne convoque de réunion** : ce sont les nuits qui rythment la partie.
- **Le verdict dit si c'était la souche, et rien d'autre.** Un moisi congelé passe pour un sain : seuls les moisis savent.
- Une phrase de plus en réunion, « J'ai été contaminé, et … était tout près », à la place des deux qui parlent de corps et d'attaque.
- Aucun nouveau son : ceux qui avaient été choisis servent aussi ici.
- Équilibre entre bots : les moisis gagnent 27 à 38 % des parties de 4 à 6 joueurs, 47 à 53 % de 7 à 10. Détails et doutes dans [ameliorations.md](ameliorations.md).

## 26 décembre 2026 : des réunions qu'on a le temps de lire

**But** : dans la première partie jouée sur la vraie télé, les huit bots ont dit 27 phrases et 35 « vrai ou faux » en 23 s. Personne ne peut suivre.

**Fait**

- Les bots parlent une phrase à la fois et laissent le temps de la lire. Ils disent « C'est vrai » au lieu de répéter, et ne sont plus trois à confirmer la même chose.
- Le banc d'essai et `npm run stats` donnent la durée des réunions, le nombre de phrases et le temps entre deux.
- Quatre tests de plus.

**Choix**

- Les bots se comportent ainsi même entre eux : pas de règle à part quand un humain est là, et le banc d'essai mesure ce que les humains vivent.
- La limite est dans les bots, pas dans les règles : les humains parlent quand ils veulent.
- Les réunions restent de 75 s au plus. Les bots votent avant, et laissent aux humains le temps de finir.

**Mesuré** : quatre secondes entre deux phrases au lieu d'une, et deux fois moins de phrases. L'équilibre n'a pas bougé. À 9 joueurs, une partie dure une demi-minute de plus.

## 26 décembre 2026 : préparer la partie à la manette

**But** : lancer une soirée depuis le canapé, sans clavier ni terminal, sur l'ordinateur branché à la télé.

**Fait**

- Sur la porte du frigo : le nombre de bots, la règle « sans témoin », le départ, et revoir le film. À la manette, au clavier ou à la souris.
- `npm run tv` lance le jeu, le tableau de bord et le navigateur, et rend l'écran quand on quitte.
- Les adresses des réseaux entre conteneurs ne sont plus proposées aux téléphones.
- Six tests de plus. Les règles et les bots n'ont pas changé.

**Choix**

- Les réglages sont dans la page du jeu plutôt que dans le programme qui la lance : on ajoute un bot en voyant qui manque.
- Seule la télé de l'ordinateur du jeu commande. Un téléphone peut toujours choisir la règle et lancer la partie, comme avant.
- Les bots gardent une place libre et cèdent la leur : personne ne trouve la table complète à cause d'eux.
- Start agit quand on le relâche, pour ne pas lancer la partie en voulant faire Select + Start.
- Pas d'image Docker : elle n'emballerait que Node, et le QR code donnerait l'adresse du conteneur.

## 26 décembre 2026 : la télé fait du bruit

**But** : faire lever les yeux vers la télé, alors que chacun regarde son téléphone.

**Fait**

- Dix-huit moments ont un son : alarmes, réunions, votes, poubelle, victoire, film, et le ronron du frigo, qui s'arrête quand la lumière est coupée. Les téléphones restent muets.
- Un bouton « Activer le son », puis « Couper le son », aussi sur la touche M.
- Une page d'écoute, `maquettes/sons/`, pour comparer et changer d'avis après quelques parties.
- Neuf tests de plus. Les règles et les bots n'ont pas changé.

**Choix**

- Les sons ont été choisis à l'oreille : cinq viennent de la banque Kenney, treize sont calculés par le navigateur. Les vrais enregistrements de cuisine ont été écartés pour l'instant.
- Un son ne peut venir que de ce que toute la pièce sait déjà. Une élimination ne s'entend donc que dans le film.
- Seules des banques CC0 ont été retenues, puisque le dépôt est public.

Détails : [sons.md](sons.md).

## 26 décembre 2026 : jouer sans lire

**But** : que tout le monde comprenne l'écran du premier coup, et qu'un enfant de 6 ans qui ne lit pas encore couramment puisse jouer.

**Fait**

- Deux boutons, les mêmes pour tous : un pour les joueurs (coucou, alerte, attaque), un pour les objets (mission, réparation, réunion). Leur dessin change avec ce qui est à portée.
- Le coucou : sans effet sur la partie, il se voit au-dessus des têtes. Les bots le rendent.
- Les missions, l'alarme, la température, les annonces et les réunions sont en dessins. Une flèche montre où aller.
- Une main montre le geste de chaque mini-jeu, à la place de la consigne. Le tri des aliments montre les dates sur une file de calendriers, la poubelle du côté des jours passés, le frigo du côté des jours à venir.
- La règle « sans témoin », à choisir au salon. La télé l'affiche, le tableau de bord la note, le banc d'essai et le bilan la comptent à part.
- Le temps de réponse du réseau n'est plus affiché aux joueurs. Il reste dans le tableau de bord.
- Quinze tests de plus.

**Choix**

- Le bouton des joueurs fait coucou quand il n'a rien d'autre à faire : sain ou moisi, on a toujours une raison d'appuyer.
- « Sans témoin » est un choix au salon plutôt qu'un nouveau mode : une seule condition change, et on veut la comparer sur de vraies parties.
- Un bouton qui passe du coucou à l'attaque ou à l'alerte ignore les appuis pendant un quart de seconde. À une demi-seconde, une attaque voulue se perdait sans que rien ne le dise.
- Si un témoin arrive au dernier instant, l'attaque devient un coucou, pour que le bouton réponde toujours.
- Cacher son rôle aux voisins de canapé a été écarté : regarder l'écran de l'autre restera toujours possible.

## 26 décembre 2026 : à chacun sa démarche

**But** : des animations plus travaillées que deux dessins qui alternent, et surtout amusantes.

**Fait**

- Les dix personnages courent, s'arrêtent, se retournent, attaquent, tombent, hantent et finissent à la poubelle chacun à leur façon. Dans le jeu, sur l'écran du verdict et dans le film de la télé.
- La victime voit enfin ce qui lui arrive : le message « Le moisi t'a eu » attend 0,9 s, le temps de l'attaque. Comme elle est déjà un fantôme, elle voit aussi qui l'a eue.
- Un corps ne tombe que devant ceux qui voyaient la victime.
- Une version calme pour les appareils qui demandent moins d'animations.
- Les glaçons suivent les bonds de celui qui les porte, et les noms sont un peu plus hauts.
- Trois tests de plus. Les règles et les bots n'ont pas changé.

**Choix**

- Trois styles ont été comparés sur une maquette jouable, `maquettes/animations/`. Gélatine et Papier découpé ne sont pas dans le jeu mais restent prêts, et testés, pour des variantes.
- Les personnages sont redessinés à chaque image au lieu d'être des images toutes faites : c'est ce qui permet de les plier, de les couper et de les faire rebondir sans dessiner des centaines de poses. Le coût est mesuré dans [direction-artistique.md](direction-artistique.md).
- Les animations du mode contamination attendent dans la maquette, puisque ce mode n'existe pas encore.

## 26 décembre 2026 : un écran pour la télé

**But** : jouer en famille dans le salon, avec un ordinateur branché à la télé et un téléphone chacun.

**Fait**

- La page `/tv` : l'invitation avant la partie, le frigo vu de l'extérieur et les alarmes pendant, les réunions avec les votes révélés un par un, puis le film de la partie.
- Le serveur filme chaque partie et ne donne le film qu'à la fin.
- Quand une télé est branchée, les téléphones lui laissent la révélation des votes.
- Les mots des réunions, l'invitation et les dessins du plan sont partagés entre les pages au lieu d'être recopiés.
- Cinq tests de plus, dont un qui vérifie que la télé ne reçoit aucun secret avant la fin.

**Choix**

- Un écran en plus plutôt qu'un mode de jeu : les règles n'ont pas changé, et il servira aussi au mode contamination.
- Pendant la partie, le frigo est vu de l'extérieur. Montrer des pièces vides aurait laissé croire qu'il n'y avait personne.
- Les phrases toutes prêtes restent, et s'affichent en grand : à trois ou quatre, il faut des bots, et ils ne parlent que comme ça.

## 26 décembre 2026 : une place pour d'autres modes de jeu

**But** : pouvoir essayer un mode contamination à côté du mode classique, sans mélanger leurs règles.

**Fait**

- Ce qui est propre au mode classique est sorti de `game.js` vers `modes/classic.js`. Les règles n'ont pas changé : 800 parties de bots donnent les mêmes chiffres avant et après.
- Un test de plus.

**Choix**

- Des modes complets, un fichier chacun, plutôt que des options à combiner : chaque mélange serait à équilibrer et à tester.
- Une maquette de la contamination a été essayée d'abord. Ce qu'elle a montré est dans [ameliorations.md](ameliorations.md).

## 25 décembre 2026 : un QR code pour rejoindre la partie

**But** : sur téléphone, il fallait recopier une adresse à la main, et l'ordinateur en annonçait parfois deux.

**Fait**

- La page `/qr` montre un QR code, l'adresse, et qui est déjà au salon. La page d'entrée y mène, et le serveur l'affiche au démarrage.
- L'adresse du vrai réseau passe avant celles des machines virtuelles et des VPN. Un bouton essaie les autres.
- Trois tests de plus, dont un qui fige un QR code relu par macOS.

**Choix**

- Le QR code est calculé par le projet, sans dépendance ni service extérieur : une seule taille suffit pour une adresse locale.

## 25 décembre 2026 : le bilan des parties, et des noms pour les bots

**But** : tout ce qu'on sait vient de parties entre bots. Il fallait pouvoir tirer des chiffres de la première partie entre humains, et ne plus reconnaître les bots à leur nom.

**Fait**

- `npm run stats` lit les parties enregistrées : qui gagne, comment jouent les humains à côté des bots, et la durée des missions. Mode d'emploi dans [tableau-de-bord.md](tableau-de-bord.md).
- Le bilan et le banc d'essai comptent avec le même code, `tools/measure/`. Un test vérifie qu'une même partie donne les mêmes chiffres des deux côtés.
- Les bots prennent un nom qu'un joueur aurait pu taper, et que personne n'a déjà. Le tableau de bord dit toujours qui est humain.
- Trois tests de plus.

**Choix**

- Les parties entre bots sont laissées de côté par défaut, pour ne pas noyer celles des humains.
- Aucun nom de bot ne rappelle un personnage : on parle déjà du lait et de la tomate.

## 25 décembre 2026 : un moisi plus malin

**But** : depuis que les bots écoutent, le moisi se trahissait trop facilement, et les sains gagnaient 83 % des parties à 7 joueurs et 71 % à 10.

**Fait**

- Le moisi ne ment que s'il est encore là où il a attaqué, se tait au lieu de démentir qui l'y a vu, et signale rarement sa propre victime.
- Il n'attaque plus devant témoin, sauf quand une perte de plus fait gagner la partie.
- Deux tests de plus.

**Choix**

- Partir de mesures : chaque idée a été essayée seule dans le banc d'essai, et seules celles qui servent sont restées. Détail dans [bots.md](bots.md).
- Les règles du jeu n'ont pas changé. Les moisis gagnent maintenant 77 % des parties à 8 joueurs et 31 % à 7 : voir [ameliorations.md](ameliorations.md).

**Corrigé** : le banc d'essai comptait le complice parmi les témoins d'une attaque.

## 25 décembre 2026 : des bots qui écoutent

**But** : les bots parlaient sans tenir compte de ce qu'ils entendaient, et quatre réunions sur cinq, ou plus, finissaient sans exclusion.

**Fait**

- Un bot pèse toutes les équipes de moisis possibles d'après ce qu'il a vu, ce qui s'est dit et les votes passés. Détail et mesures dans [bots.md](bots.md).
- Il répond « C'est vrai » ou « C'est faux » quand il sait, demande où il était à celui qu'il soupçonne, dit qui il soupçonne, et vote blanc s'il n'est pas assez sûr.
- Le moisi accuse celui qui paraît le plus suspect, jamais son complice.
- Le tableau de bord donne le soupçon et sa raison pour chaque vote. Le banc d'essai dit si les votes des sains sont justes.
- Huit tests de plus.

**Choix**

- Pas de modèle d'IA : c'est une affaire de distances, de temps et de témoignages.
- Les règles n'ont pas changé, alors que les sains gagnent trop à 7 et à 10 joueurs. Les réglages essayés n'y changent rien ou renversent tout : voir [ameliorations.md](ameliorations.md).

**Corrigé** : un bot au clavier, collé à un angle, pouvait pousser dans le vide pendant deux secondes, parce que les positions envoyées sont arrondies. Il essaie maintenant une autre touche.

## 25 décembre 2026 : le socle des bots

**But** : une seule boucle faisait tout, et ce qu'un bot abandonnait laissait des traces. Il fallait un socle propre avant de leur apprendre à écouter, et un moyen de mesurer chaque changement.

**Fait**

- Les bots sont découpés en couches, dans `bots/`, à partir du prototype. `tools/bots.js` ne fait plus que les brancher au serveur. Détail et mesures dans [bots.md](bots.md).
- Un banc d'essai, `npm run bench`, joue des centaines de parties en quelques secondes.
- Trois défauts corrigés : le moisi figé après une attaque, le bot éliminé qui prétend finir sa mission, et celui qui va droit vers un corps et bute contre un mur.
- Les bots mettent un moment à remarquer les choses, marchent moins droit, choisissent leurs missions selon le trajet et leurs goûts. Un témoin convoque une réunion, un moisi signale parfois un corps, un fantôme traverse les murs.
- Huit tests de plus. Le tableau de bord sait dire qu'un bot va convoquer une réunion.

**Choix**

- Un bot reçoit l'heure, le hasard et une fonction `send`, comme `game.js` : le même code joue en vrai et dans le banc d'essai.
- Le vote n'a pas changé : c'est l'étape suivante, à mesurer à part.
- Après son attaque, le moisi évite pendant 6 s ce qui est près du corps, missions et réparations comprises.

**Trouvé grâce au banc** : la première version butait contre l'angle des portes près de trois fois par partie, quand le bot joue au clavier. Il appuie maintenant sur une deuxième touche pour glisser, comme un joueur.

## 25 décembre 2026 : la parole

**But** : sans se parler, les sains ne pouvaient presque rien savoir, et les réunions finissaient en vote au hasard.

**Fait**

- Huit phrases toutes prêtes en réunion, et « vrai » ou « faux » à celles des autres. Règles et mesures dans [parole.md](parole.md).
- Un aide-mémoire propose d'abord ce qu'on a vu soi-même.
- L'écran de réunion montre le vote et la conversation, côte à côte quand il y a la place.
- Les bots parlent, répondent, et un moisi qui vient d'attaquer ment sur l'endroit où il était. Ils ne raisonnent pas encore sur ce qu'ils entendent.
- Le tableau de bord raconte ce qui se dit, et signale les mensonges des bots.
- Neuf tests de plus.

**Choix**

- Des phrases toutes prêtes avant le texte libre : humains et bots ont le même vocabulaire, et c'est plus rapide au téléphone.
- L'endroit du corps est dit par un joueur, pas annoncé par le jeu : on peut mentir dessus.
- Pas de « juste avant » ni de « plus tôt » : dans la simulation, cela ne changeait rien.

**Corrigé** : dans [bots.md](bots.md), la description de « quelques mots » oubliait que ces bots donnaient aussi l'endroit du corps, et des positions exactes. Les phrases du jeu disent un peu moins.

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
