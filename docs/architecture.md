# Architecture

## Qui fait quoi

| Fichier | Rôle |
|---|---|
| `game.js` | Les règles. Fait autorité. Ne connaît pas le réseau : on lui donne l'heure, le hasard et une fonction `send` par joueur. |
| `modes/` | Ce qui distingue un mode de jeu d'un autre : combien de moisis, ce que font une attaque et un vote, qui gagne. `classic.js`, `contamination.js`, et `index.js` qui les réunit. |
| `server.js` | Relie `game.js` au réseau, 20 fois par seconde, et sert les fichiers des pages. |
| `crew.js` | Connecte les bots au serveur, comme des joueurs : ceux de `npm run bots`, et ceux qu'on invite depuis la télé ou le téléphone du premier joueur. |
| `shared/` | Ce que le serveur et le navigateur calculent de la même façon : carte, déplacements, vision, missions, sabotages, phrases des réunions, aide-mémoire, valeurs des règles. `modes.js` donne le nom de chaque mode et ce que les pages et les bots doivent en savoir. `nearby.js` décide de ce que font les deux boutons, d'après ce qui est à portée. |
| `public/` | La page du jeu. `render.js` dessine une image, `scenery.js` et `scenery/` le décor vu par les joueurs, `floor.js` le plan, plus simple, de la touche M et du tableau de bord. |
| `public/hud.js`, `public/hud.css` | Ce qui s'affiche par-dessus le frigo : les deux boutons, les missions, l'alarme, la flèche, les coucous, le salon. |
| `public/pictograms.js`, `public/icons.js` | Ce qui remplace les mots : le dessin de chaque phrase, pièce, mission et lieu. |
| `public/picker.js` | Les dix personnages à choisir, sur la page d'entrée puis au salon. |
| `public/still.js` | Empêche d'agrandir la page avec les doigts, et signale si cela arrive quand même. |
| `public/games.js`, `public/tri.js`, `public/demo.js` | Les mini-jeux, et la main qui montre le geste à faire. |
| `observer/` | Le tableau de bord : `recorder.js` écrit ce qui se passe, `server.js` l'envoie, `page/` le montre. `store.js` range les parties sur le disque, `version.js` dit à quelle version du jeu on a joué. |
| `bots/` | Les bots. Ils ne savent que ce que leur personnage voit, et ne connaissent pas le réseau : on leur donne l'heure, le hasard et une fonction `send`. Découpage dans [bots.md](bots.md). |
| `public/invite.html`, `public/invitation.js`, `public/qr.js` | La page `/qr`, à montrer à ceux qui veulent jouer. Le QR code est calculé dans la page, sans service extérieur. L'écran TV reprend la même invitation. |
| `public/tv.html`, `public/tv.js`, `public/tv/` | La page `/tv`, pour toute la pièce. `tv/meeting.js` montre les réunions, `tv/reel.js` décide du rythme du film, `tv/film.js` le dessine, `tv/ears.js` décide de ce qu'on entend. `tv/lead.js` prépare la partie sur la porte du frigo, `tv/pad.js` lit la manette. |
| `public/sounds/` | Les sons de la télé : `chosen.js` dit lequel jouer à chaque moment, `cues.js` et `kenney/` les fichiers, `synth.js` ceux que le navigateur calcule, `player.js` les joue. Voir [sons.md](sons.md). |
| `public/effects/` | Les effets visuels. `tv.js` pour la télé, `phone.js` pour les téléphones, `scenes.js` ce qu'ils ont en commun. `idles.js` : ce que la cuisine fait toute seule, `cat.js` : le chat. `stage.js` les joue par-dessus la page, `timing.js` donne les instants que les sons doivent suivre. Règles dans [direction-artistique.md](direction-artistique.md). |
| `public/characters/` | Les personnages animés. `puppet.js` en dessine un dans n'importe quelle pose, `styles/` dit quelle pose prendre et quand, `moments.js` choisit le style du jeu, `cast.js` se souvient de ce que chacun faisait à l'image d'avant. `contamination/` ajoute à chaque style les animations de ce mode. Commun au jeu et au film de la télé. |
| `public/tell.js` | Les mots des réunions, du verdict et du résultat, communs aux téléphones et à la télé. |
| `film.js` | Filme chaque partie, 5 images par seconde. Le film ne sort du serveur qu'une fois la partie finie. |
| `tools/bots.js` | La commande `npm run bots`. |
| `tools/tv.js` | La commande `npm run tv` : le jeu, le tableau de bord et un navigateur plein écran, qui se ferment ensemble. |
| `tools/bench.js`, `tools/bench/` | Le banc d'essai : les mêmes bots et les mêmes règles, sans réseau et avec une horloge accélérée. |
| `tools/stats.js` | Le bilan des parties gardées sur l'ordinateur, version par version. |
| `tools/measure/` | Ce qu'on compte dans une partie. Commun aux deux, pour que leurs chiffres se comparent. |
| `tools/*.py` | Dessinent les personnages, et les objets du plan, en SVG. `foods.py` découpe les personnages en morceaux que l'on peut animer. |
| `maquettes/` | Ce qui sert à choisir un style avant de l'ajouter au jeu. Le jeu ne le sert pas. |

## Principes à garder

- **Le serveur n'envoie à chacun que ce que son personnage voit.** Fouiller dans le navigateur ne révèle ni les rôles, ni les positions cachées, ni qui a saboté. Seul `inspect()`, dans `game.js`, dit toute la vérité : il est réservé au tableau de bord, et au film d'une partie finie.
- **Un mode, un fichier.** `game.js` garde ce qui est commun et demande le reste au mode : il ne cherche jamais à savoir lequel est joué. Des modes complets, plutôt que des options à combiner. Une seule exception, à l'essai : la règle « sans témoin », qui se choisit au salon. Si elle s'impose ou si elle déçoit, le choix disparaîtra.
- **La télé ne montre que ce qu'un moisi peut savoir aussi.** Tout le monde la regarde : elle ne reçoit que `overview()`, dans `game.js`, et n'a ni position ni rôle avant la fin. C'est un écran en plus, pas un mode de jeu. Ses sons et ses effets suivent la même règle.
- **Deux personnes préparent la partie : la télé de l'ordinateur du jeu, et le premier joueur humain.** `isAtHome()`, dans `server.js`, reconnaît la télé : une page du jeu, ouverte sur cet ordinateur à l'adresse `localhost`. Un téléphone qui ouvre `/tv` ne reçoit pas `lead` et ses demandes sont ignorées. `chief`, dans `game.js`, est l'humain arrivé le premier parmi ceux qui sont là. Lui seul peut changer le mode, la règle et le nombre de bots, et lancer la partie ; seule la télé peut tout arrêter. `awaited()`, dans `shared/lobby.js`, dit qui l'on attend : tous ceux qui ne se sont pas dits prêts, sauf lui. Sans humain, un bot peut lancer sans attendre personne.
- **On ne montre pas qui est un bot, mais au salon cela se devine.** Un bot le dit en entrant (`bot` dans `join`), pour laisser son personnage à un humain. Les pages reçoivent seulement `taken`, les personnages impossibles à prendre, et seulement au salon : en le comparant à la liste des joueurs, on peut trouver les bots.
- **Une partie gardée ne dit pas qui a joué.** Le tableau de bord entend les pseudos et les adresses du réseau ; `recorder.js` ne les écrit jamais sur le disque. Un nouveau message du serveur désigne un joueur par `who`, jamais par son nom dans la phrase.
- **Le navigateur devine, le serveur corrige.** `public/main.js` applique tout de suite le même calcul que le serveur (`shared/movement.js`) pour que le personnage réponde sans attendre, puis se recale.
- **Une animation ne trahit personne.** Hors d'une attaque, un moisi est animé exactement comme les autres. Contaminer ne se voit que sur l'écran de celui qui le fait, et le résultat que sur ceux des moisis. Un corps ne tombe que sous les yeux de ceux qui voyaient la victime : les autres le trouvent déjà par terre.
- **On doit pouvoir jouer dès 6 ans, sans lire.** Un dessin dit ce qu'un bouton va faire, un ou deux mots l'accompagnent au plus. La phrase entière reste pour les lecteurs d'écran (`spoken()` dans `public/pictograms.js`).
- **Les deux boutons sont les mêmes pour tous.** Leur place et leur taille ne changent pas avec le rôle.
- **Le jeu ne juge pas ce qui se dit.** Une phrase fausse passe comme une vraie, et l'aide-mémoire reste dans le navigateur : le serveur ne sait pas ce qu'un joueur a retenu.
- **Les mini-jeux sont crus sur parole.** Le serveur vérifie qu'on est au bon endroit et qu'on n'a pas fini trop vite, mais pas que le mini-jeu est réussi. Quelqu'un qui bricole son navigateur peut tricher là-dessus.
- **Les fichiers sont lus une fois, au démarrage.** Après une modification, il faut relancer le serveur. Les pages ouvertes se rechargent alors toutes seules.
- **Le tableau de bord est réservé à l'ordinateur qui l'a lancé**, puisqu'il révèle les moisis. Il refuse le reste du réseau et les autres sites ouverts dans le même navigateur.

## Régler

| Quoi | Où |
|---|---|
| Vitesse (6 cases par seconde) | `SPEED` dans `shared/movement.js` |
| Vision, portées, délais, durées, nombre de moisis, réunions, phrases, sabotages | `shared/rules.js` |
| Mode Contamination : nuits, durées, délais, part des missions à faire | `shared/rules.js`, sous « The contamination mode » |
| Nombre de missions, température en direct ou non | `TASKS_EACH` et `LIVE_TEMPERATURE` dans `shared/rules.js` |
| Temps laissé aux votes sur la télé | `VOTES_SHOWN_MS` dans `shared/rules.js` |
| Fin de réunion où l'on ne voit plus que les visages | `VOTE_ONLY_MS` dans `public/meeting.js` |
| Rythme du film, ralentis et pauses | en tête de `public/tv/reel.js` |
| Portion de carte visible | `VIEW_AREA` dans `public/render.js` |
| Couleur et force de la nuit | `night` dans `public/scenery/sets.js` |
| Réactions, portées et durées des bots | en tête des fichiers de `bots/` |
| Son joué à chaque moment | `public/sounds/chosen.js` |
| Force des effets, et lesquels on garde | `strength` et `CHOSEN` dans `public/effects/chosen.js` |
| Rythme de la cuisine pendant la partie | `IDLE_S` dans `public/effects/tv.js` |
| Style des personnages | `CHOSEN` dans `public/characters/moments.js` |
| Mémoire gardée pour le décor | `MAX_PIXELS` dans `public/scenery.js` |

## Ajouter ou changer

- **Un couloir** : `shared/map.js`. Le jeu, les bots et le tableau de bord suivent.
- **Une pièce** : `shared/map.js`, puis son décor dans `public/scenery/rooms.js`. Son emblème est dans `EMBLEMS`, dans `public/pictograms.js`. Son motif sur le plan, dans `public/floor.js`, est facultatif.
- **Un objet** : `shared/map.js`, puis ses deux dessins : celui des joueurs dans `public/scenery/objects.js`, celui du plan avec `tools/sprites.py`. `npm test` signale un décor ou un dessin de joueur oublié.
- **Une mission** : son lieu dans `shared/tasks.js`, son mini-jeu dans `public/games.js`, avec `demo`, le chemin de la main qui montre le geste.
- **Un sabotage** : son nom et ses lieux de réparation dans `shared/sabotage.js`, son effet dans `game.js`. Voir [sabotages.md](sabotages.md).
- **Un mode de jeu** : ses règles dans un fichier de `modes/`, sur le modèle de `classic.js`, à ajouter dans `modes/index.js` ; son nom dans `shared/modes.js` et son dessin dans `MODE_SIGNS`, dans `public/pictograms.js`. Le salon le propose alors tout seul. Il faut aussi ses phrases (`mode` dans `shared/speech.js`), ses textes, et des bots qui raisonnent avec ses règles. Tout ce que `modes/` ajoute à `status` ou à `overview` est lu par quelqu'un : se demander à chaque fois ce que cela trahit, même l'instant de l'envoi.
- **Une phrase** : `shared/speech.js`, et son dessin dans `SIGNS`, dans `public/pictograms.js`. `npm test` signale un dessin oublié. Voir [parole.md](parole.md).
- **Un personnage** : son dessin dans `tools/characters.py`, ses morceaux qui bougent dans `tools/foods.py`, puis `npm run sprites` (Python 3). Enfin sa démarche et sa fin, `WALKS` et `END_OF`, dans `public/characters/styles/demarche.js`. `npm test` signale un oubli.
- **Un son** : une ligne dans `chosen.js`, `cues.js` et `synth.js` de `public/sounds/`, et son moment dans `public/tv/ears.js`. `npm test` signale un oubli.
- **Un tour de la cuisine** : son dessin dans `IDLES` et sa famille dans `public/effects/idles.js`, ses instants dans `timing.js`, son bruit dans `public/sounds/kitchen.js` et son volume dans `player.js`. `npm test` signale un bruit sans image, ou l'inverse.
- **Un style d'animation** : un fichier dans `public/characters/styles/`, avec les mêmes fonctions que les autres. Voir [direction-artistique.md](direction-artistique.md).
- **Le style du décor** : les règles à garder sont dans [direction-artistique.md](direction-artistique.md).
- **Un événement de jeu** : l'annoncer avec `this.onEvent(nom, détails)` dans `game.js`, puis le mettre en mots dans `observer/page/words.js`. Sans mots, il s'affiche sous son nom brut.
- **Une décision de bot** : l'annoncer avec `think()` dans `bots/`, toujours avec sa raison (`why`), puis la mettre en mots au même endroit.

## Messages

Le navigateur et les bots parlent au serveur en JSON, par WebSocket. Le champ `t` donne le type.

| Vers le serveur | |
|---|---|
| `join` | entrer, avec un nom et un personnage, ou un `token` pour reprendre sa place. `bot` : c'est un bot, qui cède son personnage à un humain. `phone` : le numéro que le téléphone a tiré au hasard, seulement pour les parties gardées |
| `character` | au salon : changer de personnage |
| `input` | un pas de déplacement, numéroté |
| `mode` | au salon, le premier joueur ou la télé qui commande : choisir le mode de jeu, `classic` ou `contamination` |
| `unseen` | les mêmes : jouer « sans témoin » (`true`) ou non |
| `wave` | faire coucou à un joueur proche. `kill` refusé parce qu'un témoin regarde devient aussi un coucou |
| `ready` | au salon : se dire prêt (`true`) ou non. À refaire avant chaque partie |
| `start` | le premier joueur ou la télé qui commande : lancer la partie, une fois tous les autres prêts |
| `kill`, `work`, `done`, `report`, `bell`, `vote` | les actions, avec l'`id` de ce qu'elles visent |
| `say` | dire une phrase : `{kind, player, room}`, le joueur et la pièce seulement si la phrase en a besoin |
| `answer` | « C'est vrai » ou « C'est faux » : `{line, yes}`, avec le rang de la phrase dans la réunion |
| `sabotage` | saboter : `light` ou `door` |
| `fix`, `fixed` | commencer à réparer à un endroit ; ampoule changée. La porte n'a pas de `fixed` : le serveur compte les 3 secondes |
| `watch` | devenir un écran TV : ne prend pas de place dans la partie. Refusé à un joueur |
| `bots` | les mêmes, entre deux parties : le nombre de bots voulu |
| `quit` | la télé qui commande : tout arrêter. Sans effet si le jeu n'a pas été lancé par `npm run tv` |
| `zoom` | l'écran d'un joueur est agrandi : `{scale}`. Écrit dans le journal du tableau de bord, ignoré par le jeu |
| `think` | la décision d'un bot : lue par le tableau de bord, ignorée par le jeu |

| Vers les joueurs | |
|---|---|
| `welcome`, `refused` | réponse à `join` |
| `roster` | la liste publique des joueurs, `tv` : un écran est-il branché, et `chief` : qui prépare la partie. Au salon seulement, `ready` pour chaque joueur, et `taken` : les personnages qu'on ne peut pas prendre |
| `lead` | au premier joueur : combien de bots sont invités, et combien au plus |
| `state` | ce que le personnage voit, 20 fois par seconde. `waves` : les coucous en cours, quand il y en a |
| `status` | rôle, phase, mode, règle choisie, missions, sabotage en cours, réunion : envoyé quand quelque chose change. En Contamination, aussi `night` pour tous, pour les moisis `source`, `marked` (qui est contaminé) et `contact` (de qui on reste près), `sick` pour qui se sait contaminé |

| Vers la télé | |
|---|---|
| `overview` | ce que tout le monde peut savoir : phase, mode, nuit en cours, température relevée, alarme, réunion, résultat. Envoyé quand quelque chose change |
| `lead` | à la télé qui commande : combien de bots sont invités, combien au plus, et si elle peut tout arrêter |
| `film` | le film de la dernière partie finie : à la fin d'une partie, ou en se branchant |
| `puff` | une mission vient d'être finie, vraie ou fausse : envoyé 2 à 7 s après, sans dire qui ni laquelle |

## Tests

`npm test` couvre la carte, les murs, la vision, les règles des deux modes, ce que font les deux boutons, les phrases, les dessins, les bots, le serveur, les enregistrements, le film, la manette, ce que la télé peut commander, le moment des sons, les tours de la cuisine et les animations des personnages, et joue des parties entières avec une horloge accélérée. La page du jeu, celle de la télé et celle du tableau de bord n'ont pas de tests automatiques : il faut les regarder.
