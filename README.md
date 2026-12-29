# Frigo la nuit

Un jeu de déduction à plusieurs, dans le navigateur, sur ordinateur et sur téléphone. Les aliments font des missions pour ramener le frigo à 4 °C, pendant qu'un moisi caché parmi eux les élimine un par un. Ils signalent les corps, se réunissent, s'expliquent et votent.

![Une partie, vue par un joueur](docs/images/jeu.png)

C'est un prototype jouable. Les passages secrets du moisi n'existent pas encore.

## Jouer

Il faut Node 26 ou plus récent.

    npm install
    npm start

- **Ordinateur** : http://localhost:3000. Flèches ou ZQSD pour bouger, Espace pour le bouton des joueurs, E pour celui des objets, M pour la carte. Le moisi sabote depuis la carte.
- **Téléphone** : même Wi-Fi. Ouvrir http://localhost:3000/qr sur l'ordinateur et viser le QR code avec l'appareil photo, ou taper l'adresse affichée au démarrage. Poser le doigt n'importe où fait apparaître le joystick.
- **Deux boutons, les mêmes pour tous**. Celui des joueurs fait coucou au plus proche, donne l'alerte près d'un corps et, pour un moisi, attaque. Celui des objets fait une mission, répare ou convoque une réunion. Leur dessin dit ce qui va se passer.
- **Sans savoir lire** : tout est en dessins, une flèche montre où aller et une main montre comment faire chaque mission. Seuls les pseudos s'écrivent.
- **Sur la télé** : brancher l'ordinateur à la télé et y ouvrir http://localhost:3000/tv, en plein écran. Voir plus bas.
- **Seul ?** Au salon, les boutons − et + à côté du robot invitent des bots : des personnages qui font leurs missions, attaquent et sabotent s'ils sont moisis, réparent, signalent les corps, s'écoutent en réunion et votent selon leurs soupçons. Un moisi peut mentir. Ils portent des noms de joueurs, et seul le tableau de bord dit qui est humain. `npm run bots -- 5` en ajoute cinq depuis un terminal.

**Essayer le rôle du moisi** : avec `FRIGO_MOISI=Nico npm start`, le joueur qui entre avec le pseudo Nico est moisi à chaque partie, et même la souche en mode Contamination. Pour plusieurs, séparer par des virgules : `FRIGO_MOISI="Nico,Léa"`. Les majuscules et les accents ne comptent pas, et un bot du même nom n'est pas concerné. Le nombre de moisis ne change pas : s'il y a trop de pseudos, le sort choisit parmi eux ; s'il en manque, il complète. Cela marche aussi avec `npm run dashboard` et `npm run tv`. Ces parties sont gardées à part et ne comptent pas dans le bilan. Pour retrouver le vrai tirage, relancer sans la variable.

Le serveur accepte toutes les machines du réseau local, sans mot de passe. Si un téléphone n'arrive pas à ouvrir la page, c'est souvent le pare-feu de l'ordinateur : il doit autoriser Node à recevoir des connexions. Autre port : `PORT=4000 npm start`.

**Chaque partie est gardée sur l'ordinateur du jeu**, sans les pseudos, pour régler le jeu et les bots. Rien n'est envoyé ailleurs. Pour ne rien garder : `FRIGO_PARTIES= npm start`. Le détail est dans [docs/tableau-de-bord.md](docs/tableau-de-bord.md#les-parties-gardées).

## Au salon

![Le salon : le premier joueur, un autre joueur, et le choix du personnage](docs/images/salon.jpg)

- **Le premier joueur arrivé prépare la partie** depuis son téléphone : nombre de bots, mode de jeu, règle « sans témoin ». Une toque de cuisinier le désigne, sur les téléphones et sur la télé. Les autres voient ses choix. S'il s'en va, c'est au suivant ; si son téléphone s'est seulement mis en veille, il retrouve sa toque en revenant.
- **Les autres touchent « Prêt »** avant chaque partie. Le bouton « Jouer » du premier joueur montre ceux qu'on attend, et se débloque quand il ne manque plus personne. On peut changer d'avis. Les bots se disent prêts tout seuls, en deux secondes au plus.
- **La télé de l'ordinateur du jeu garde les mêmes pouvoirs que le premier joueur**, et attend aussi que tout le monde soit prêt : voir plus bas.
- **Changer de personnage** : toucher son portrait, en haut à gauche, puis un autre aliment. Ceux des autres joueurs sont grisés. Ceux des bots se prennent : le bot en reçoit un nouveau, au hasard. C'est aussi vrai en arrivant.

## Sur la télé

![La télé pendant une partie, porte du frigo ouverte](docs/images/tele.jpg)

La page `/tv` est un écran pour toute la pièce. Elle ne joue pas : chacun garde son téléphone.

- **Avant** : le QR code, et qui est arrivé. Sur l'ordinateur qui fait tourner le jeu, la porte du frigo sert aussi à préparer la partie : voir plus bas.
- **Pendant** : le frigo vu de l'extérieur, la dernière température relevée, et les alarmes, jamais qui est où. Entre deux événements, la cuisine vit toute seule : ce qu'elle fait est tiré au sort et ne donne aucun indice.
- **En réunion** : ce qui se dit, qui a voté, le temps qui reste, puis les votes un par un. Tant qu'une télé est branchée, les téléphones laissent ce moment à la télé.
- **À la fin** : le film de la partie sur le plan du frigo, avec les moisis démasqués. Bouger la souris montre les boutons pour le passer ou le revoir.
- **Le son** : cliquer une fois sur « Activer le son », car le navigateur le bloque avant. La touche M le coupe et le remet. La télé ne joue que ce que tout le monde sait déjà.

### Préparer la partie depuis le canapé

La télé branchée sur l'ordinateur du jeu se pilote à la manette, au clavier ou à la souris. Elle doit être ouverte à l'adresse http://localhost:3000/tv : ailleurs, elle ne fait que regarder.

| | Manette | Clavier |
|---|---|---|
| Changer de ligne | Haut, bas | ↑ ↓ |
| Nombre de bots, mode de jeu, règle « sans témoin » | Gauche, droite, A | ← → Entrée |
| Lancer la partie | Start | S |
| Passer le film | A, B ou Start | Entrée ou Échap |
| Tout arrêter, avec `npm run tv` | Select + Start | Échap |

Les bots laissent toujours un personnage libre, et s'en vont un par un quand du monde arrive. Pendant une partie, il faut demander deux fois à tout arrêter.

### Tout lancer d'un coup

    npm run tv

Cette commande lance le jeu et le tableau de bord, puis ouvre `/tv` en plein écran dans Chromium, avec le son. Elle se termine quand on arrête depuis la manette ou quand le navigateur se ferme : un autre programme, comme un lanceur de jeux, peut donc l'appeler et reprendre l'écran ensuite. Autre navigateur de la même famille : `TV_BROWSER=chemin npm run tv`.

## Observer

    npm run dashboard
    npm run bots -- 7 --auto

La première commande remplace `npm start` et ajoute un tableau de bord sur http://localhost:3001. La seconde, dans un autre terminal, fait enchaîner les parties à sept bots.

![Le tableau de bord pendant une partie de bots](docs/images/tableau-de-bord.png)

Depuis un autre ordinateur, il faut passer par SSH : voir le mode d'emploi, [docs/tableau-de-bord.md](docs/tableau-de-bord.md).

`npm run bench` fait jouer des centaines de parties entre bots en quelques secondes, sans serveur, et dit qui gagne : utile avant et après un réglage. Avec `-- --unseen`, elles se jouent avec la règle « sans témoin » ; avec `-- --mode=contamination`, dans ce mode.

`npm run stats` fait le bilan des parties gardées : qui gagne, et comment jouent les humains à côté des bots. Il ne mélange pas des parties jouées avec des règles différentes. Les parties jouées « sans témoin » et celles du mode Contamination y sont comptées à part.

## Règles

Le mode se choisit au salon, sur la télé ou sur le téléphone du premier joueur, et reste le même jusqu'à ce que l'un des deux le change. Voici les règles du mode Classique ; celles du mode Contamination sont juste après.

- 4 joueurs au minimum, 10 au maximum. Un moisi, deux à partir de 8 joueurs.
- Chacun voit autour de soi, pas à travers les murs. Le moisi voit un peu plus loin.
- Le moisi gagne quand il reste autant de moisis que de sains. Les sains gagnent s'ils excluent tous les moisis, ou si toutes leurs missions sont faites : le frigo est alors à 4 °C. Il n'y a pas de limite de temps.
- **Devant témoin ou sans témoin**, à choisir au salon avant de lancer la partie. « Sans témoin », un moisi ne peut pas attaquer tant qu'un aliment sain le voit : son bouton fait coucou. La règle se choisit comme le mode, et reste la même d'une partie à l'autre.
- Chacun reçoit 6 missions sur 8. Le moisi en a aussi, mais elles ne comptent pas. Les fantômes sains continuent les leurs.
- La température n'est relevée qu'aux réunions : en direct, elle trahirait le moisi qui fait semblant.
- Les glaçons se portent du congélateur au moteur, à la vue de tous, et fondent en 20 secondes.
- Le moisi peut couper la lumière : les sains voient deux fois moins loin, jusqu'à ce que quelqu'un change l'ampoule.
- Il peut aussi ouvrir la porte : au bout de 30 secondes, chacun perd une mission faite. Il faut être deux pour la fermer, un à chaque poignée. Tant qu'elle est ouverte, les missions ne font pas gagner.
- Près d'un corps, on peut le signaler : tout le monde se retrouve en réunion.
- Près du minuteur, chacun peut convoquer une réunion une fois par partie, au plus tôt 15 secondes après le début ou après la réunion précédente. Pas pendant un sabotage.
- En réunion, on parle avec des phrases toutes prêtes, en dessins : où était le corps, où l'on était, qui l'on a vu, qui l'on soupçonne. Cinq phrases chacun, et l'on peut répondre vrai ou faux à celles des autres. Rien n'empêche de mentir.
- Pour voter, on touche un visage, puis on confirme. La réunion dure 75 secondes, ou moins si tout le monde a voté. Le vote est secret et définitif. En cas d'égalité, ou si les blancs l'emportent, personne ne sort.
- Les éliminés deviennent des fantômes : ils voient tout et traversent les murs.
- On n'entre pas en cours de partie. Après une coupure de réseau, on a 20 secondes pour revenir avec son rôle.

### Le mode Contamination

Personne n'est éliminé. Un seul moisi au départ, **la souche**, contamine les autres, qui finissent par contaminer à leur tour. Les missions, les sabotages et les phrases des réunions sont ceux du mode Classique ; le reste change.

- **Contaminer** : la souche choisit un joueur proche et reste 3 secondes près de lui. Rien ne le montre, ni à lui ni aux autres. Seuls les moisis voient qui est contaminé. La souche doit attendre 12 secondes avant le suivant.
- **L'apprendre** : 20 à 50 secondes plus tard, la victime apprend qu'elle est contaminée, sans savoir par qui. À elle de se rappeler qui était là.
- **Changer de camp** : si elle le sait déjà, elle devient moisie après la réunion suivante, jusqu'à la fin de la partie. Elle apprend alors qui est la souche, et peut saboter, mentir pour elle et contaminer à son tour, mais toutes les 25 secondes seulement.
- **Quatre nuits de 60 secondes** : le minuteur sonne tout seul à la fin de chacune, et tout le monde se réunit. Personne d'autre ne peut convoquer de réunion.
- **Le vote envoie au congélateur pour une nuit**, dans un bloc de glace que tout le monde peut voir. Le froid guérit un contaminé qui n'a pas encore changé de camp. Le jeu dit si c'était la souche, jamais si c'était un autre moisi.
- **Les sains gagnent** en envoyant la souche au congélateur, même si d'autres contaminent encore, ou si le frigo est à 4 °C au matin, après la quatrième nuit. Les missions faites avant de changer de camp comptent toujours.
- **Les moisis gagnent** si le frigo est encore trop chaud au matin, ou si tout le monde a moisi.
- La règle « sans témoin » n'existe pas dans ce mode : contaminer ne se voit jamais.

## Faire évoluer le jeu

| Pour | Lire |
|---|---|
| Comprendre le code, régler une valeur, ajouter une mission | [docs/architecture.md](docs/architecture.md) |
| Regarder une partie et comprendre les bots | [docs/tableau-de-bord.md](docs/tableau-de-bord.md) |
| Rendre les bots plus humains | [docs/bots.md](docs/bots.md) |
| Régler les sabotages, ajouter le suivant | [docs/sabotages.md](docs/sabotages.md) |
| Changer ce qu'on peut dire en réunion | [docs/parole.md](docs/parole.md) |
| Faire parler la télé, ou les joueurs à distance | [docs/voix.md](docs/voix.md) |
| Ajouter les sons, qui manquent encore | [docs/sons.md](docs/sons.md) |
| Savoir ce qui ne va pas et quoi faire ensuite | [docs/ameliorations.md](docs/ameliorations.md) |
| Savoir ce qui a été fait, et pourquoi | [docs/historique.md](docs/historique.md) |

`npm test` lance les tests, en quelques secondes.
