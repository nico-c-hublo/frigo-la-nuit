# Frigo la nuit

Prototype multijoueur : les aliments font des missions pour ramener le frigo à 4 °C, pendant qu'un moisi caché parmi eux les élimine un par un. Ils signalent les corps, se réunissent et votent. Il n'y a pas encore de sabotages.

## Jouer

    npm install
    npm start

- **Ordinateur** : http://localhost:3000. Flèches ou ZQSD pour bouger, Espace pour attaquer (moisi), E pour faire une mission, signaler un corps ou convoquer une réunion, M pour la carte.
- **Téléphone** : même Wi-Fi, ouvrir l'adresse affichée au démarrage. Poser le doigt n'importe où fait apparaître le joystick.
- **Seul ?** `npm run bots -- 5` ajoute cinq personnages qui font leurs missions. S'ils sont moisis, ils attaquent ceux qu'ils trouvent seuls. Sinon, ils signalent les corps et votent.

Le serveur accepte toutes les machines du réseau local, sans mot de passe. Autre port : `PORT=4000 npm start`.

## Règles actuelles

- 4 joueurs au minimum. Un moisi, deux à partir de 7 joueurs.
- Chacun voit autour de soi, pas à travers les murs. Le moisi voit un peu plus loin.
- Le moisi gagne quand il reste autant de moisis que de sains. Les sains gagnent s'ils excluent tous les moisis, ou si toutes leurs missions sont faites : le frigo est alors à 4 °C. Il n'y a pas de limite de temps.
- Chacun reçoit 6 missions sur 8. Le moisi en a aussi, mais elles ne comptent pas. Les fantômes sains continuent les leurs.
- La température n'est relevée qu'aux réunions : en direct, elle trahirait le moisi qui fait semblant.
- Les glaçons se portent du congélateur au moteur, à la vue de tous, et fondent en 20 secondes.
- Près d'un corps, on peut le signaler : tout le monde se retrouve en réunion.
- Près du minuteur, chacun peut convoquer une réunion une fois par partie, au plus tôt 15 secondes après le début ou après la réunion précédente.
- La réunion dure 75 secondes, ou moins si tout le monde a voté. Le vote est secret et définitif. En cas d'égalité, ou si les blancs l'emportent, personne ne sort.
- Les éliminés deviennent des fantômes : ils voient tout et traversent les murs.
- On n'entre pas en cours de partie. Après une coupure de réseau, on a 20 secondes pour revenir avec son rôle.

## Régler

| Quoi | Où |
|---|---|
| Vitesse (6 cases par seconde) | `SPEED` dans `shared/movement.js` |
| Vision, portées, délais, durées, nombre de moisis, réunions | `shared/rules.js` |
| Nombre de missions, température en direct ou non | `TASKS_EACH` et `LIVE_TEMPERATURE` dans `shared/rules.js` |
| Missions et leurs lieux | `shared/tasks.js` |
| Mini-jeux | `public/games.js` |
| Portion de carte visible | `VIEW_AREA` dans `public/render.js` |
| Pièces, couloirs, objets | `shared/map.js` |
| Dessins des personnages et des objets | `tools/characters.py` et `tools/sprites.py`, puis `npm run sprites` |

## Fonctionnement

- `game.js` contient les règles et fait autorité. `server.js` le relie au réseau, 20 fois par seconde.
- Le serveur n'envoie à chacun que ce que son personnage voit : fouiller dans le navigateur ne révèle ni les rôles, ni les positions cachées.
- `public/main.js` applique tout de suite le même calcul (`shared/movement.js`) pour que le personnage réponde sans attendre, puis se recale sur le serveur.
- Le serveur vérifie qu'on est au bon endroit et qu'on n'a pas fini trop vite, mais il croit le navigateur sur la réussite du mini-jeu : quelqu'un qui bricole son navigateur peut tricher là-dessus.
- Le serveur garde en mémoire les fichiers de son démarrage : après une modification, il faut le relancer. Les pages ouvertes se rechargent alors toutes seules.
- `npm test` vérifie la carte, les murs, la vision, les règles et le serveur, et joue 40 parties entières à pied.
