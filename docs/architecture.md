# Architecture

## Qui fait quoi

| Fichier | Rôle |
|---|---|
| `game.js` | Les règles. Fait autorité. Ne connaît pas le réseau : on lui donne l'heure, le hasard et une fonction `send` par joueur. |
| `server.js` | Relie `game.js` au réseau, 20 fois par seconde, et sert les fichiers des pages. |
| `shared/` | Ce que le serveur et le navigateur calculent de la même façon : carte, déplacements, vision, missions, sabotages, valeurs des règles. |
| `public/` | La page du jeu. `render.js` dessine une image, `scenery.js` et `scenery/` le décor vu par les joueurs, `floor.js` le plan, plus simple, de la touche M et du tableau de bord. |
| `observer/` | Le tableau de bord : `recorder.js` écrit ce qui se passe, `server.js` l'envoie, `page/` le montre. |
| `tools/bots.js` | Les bots. Ils se connectent comme des joueurs et ne savent que ce que leur personnage voit. |
| `tools/*.py` | Dessinent les personnages, et les objets du plan, en SVG. |

## Principes à garder

- **Le serveur n'envoie à chacun que ce que son personnage voit.** Fouiller dans le navigateur ne révèle ni les rôles, ni les positions cachées, ni qui a saboté. Seul `inspect()`, dans `game.js`, dit toute la vérité : il est réservé au tableau de bord.
- **Le navigateur devine, le serveur corrige.** `public/main.js` applique tout de suite le même calcul que le serveur (`shared/movement.js`) pour que le personnage réponde sans attendre, puis se recale.
- **Les mini-jeux sont crus sur parole.** Le serveur vérifie qu'on est au bon endroit et qu'on n'a pas fini trop vite, mais pas que le mini-jeu est réussi. Quelqu'un qui bricole son navigateur peut tricher là-dessus.
- **Les fichiers sont lus une fois, au démarrage.** Après une modification, il faut relancer le serveur. Les pages ouvertes se rechargent alors toutes seules.
- **Le tableau de bord est réservé à l'ordinateur qui l'a lancé**, puisqu'il révèle les moisis. Il refuse le reste du réseau et les autres sites ouverts dans le même navigateur.

## Régler

| Quoi | Où |
|---|---|
| Vitesse (6 cases par seconde) | `SPEED` dans `shared/movement.js` |
| Vision, portées, délais, durées, nombre de moisis, réunions, sabotages | `shared/rules.js` |
| Nombre de missions, température en direct ou non | `TASKS_EACH` et `LIVE_TEMPERATURE` dans `shared/rules.js` |
| Portion de carte visible | `VIEW_AREA` dans `public/render.js` |
| Couleur et force de la nuit | `night` dans `public/scenery/sets.js` |
| Mémoire gardée pour le décor | `MAX_PIXELS` dans `public/scenery.js` |

## Ajouter ou changer

- **Un couloir** : `shared/map.js`. Le jeu, les bots et le tableau de bord suivent.
- **Une pièce** : `shared/map.js`, puis son décor dans `public/scenery/rooms.js`. Son motif sur le plan, dans `public/floor.js`, est facultatif.
- **Un objet** : `shared/map.js`, puis ses deux dessins : celui des joueurs dans `public/scenery/objects.js`, celui du plan avec `tools/sprites.py`. `npm test` signale un décor ou un dessin de joueur oublié.
- **Une mission** : son lieu dans `shared/tasks.js`, son mini-jeu dans `public/games.js`.
- **Un sabotage** : son nom et ses lieux de réparation dans `shared/sabotage.js`, son effet dans `game.js`. Voir [sabotages.md](sabotages.md).
- **Un personnage** : `tools/characters.py`, puis `npm run sprites` (Python 3).
- **Le style du décor** : les règles à garder sont dans [direction-artistique.md](direction-artistique.md).
- **Un événement de jeu** : l'annoncer avec `this.onEvent(nom, détails)` dans `game.js`, puis le mettre en mots dans `observer/page/words.js`. Sans mots, il s'affiche sous son nom brut.
- **Une décision de bot** : l'annoncer avec `think()` dans `tools/bots.js`, toujours avec sa raison (`why`), puis la mettre en mots au même endroit.

## Messages

Le navigateur et les bots parlent au serveur en JSON, par WebSocket. Le champ `t` donne le type.

| Vers le serveur | |
|---|---|
| `join` | entrer, avec un nom et un personnage, ou un `token` pour reprendre sa place |
| `input` | un pas de déplacement, numéroté |
| `start`, `kill`, `work`, `done`, `report`, `bell`, `vote` | les actions, avec l'`id` de ce qu'elles visent |
| `sabotage` | saboter : `light` ou `door` |
| `fix`, `fixed` | commencer à réparer à un endroit ; ampoule changée. La porte n'a pas de `fixed` : le serveur compte les 3 secondes |
| `think` | la décision d'un bot : lue par le tableau de bord, ignorée par le jeu |

| Vers les joueurs | |
|---|---|
| `welcome`, `refused` | réponse à `join` |
| `roster` | la liste publique des joueurs |
| `state` | ce que le personnage voit, 20 fois par seconde |
| `status` | rôle, phase, missions, sabotage en cours, réunion : envoyé quand quelque chose change |

## Tests

`npm test` couvre la carte, les murs, la vision, les règles, le serveur et les enregistrements, et joue 40 parties entières à pied avec une horloge accélérée. La page du jeu et celle du tableau de bord n'ont pas de tests automatiques : il faut les regarder.
