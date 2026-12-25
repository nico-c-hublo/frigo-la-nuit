# Frigo la nuit

Un jeu de déduction à plusieurs, dans le navigateur, sur ordinateur et sur téléphone. Les aliments font des missions pour ramener le frigo à 4 °C, pendant qu'un moisi caché parmi eux les élimine un par un. Ils signalent les corps, se réunissent et votent.

![Une partie, vue par un joueur](docs/images/jeu.png)

C'est un prototype jouable. Les sabotages et les passages secrets du moisi n'existent pas encore.

## Jouer

Il faut Node 22.15 ou plus récent.

    npm install
    npm start

- **Ordinateur** : http://localhost:3000. Flèches ou ZQSD pour bouger, Espace pour attaquer (moisi), E pour faire une mission, signaler un corps ou convoquer une réunion, M pour la carte.
- **Téléphone** : même Wi-Fi, ouvrir l'adresse affichée au démarrage. Poser le doigt n'importe où fait apparaître le joystick.
- **Seul ?** `npm run bots -- 5` ajoute cinq personnages qui font leurs missions, attaquent s'ils sont moisis, signalent les corps et votent.

Le serveur accepte toutes les machines du réseau local, sans mot de passe. Autre port : `PORT=4000 npm start`.

## Observer

    npm run dashboard
    npm run bots -- 7 --auto

La première commande remplace `npm start` et ajoute un tableau de bord sur http://localhost:3001. La seconde, dans un autre terminal, fait enchaîner les parties à sept bots.

![Le tableau de bord pendant une partie de bots](docs/images/tableau-de-bord.png)

Mode d'emploi : [docs/tableau-de-bord.md](docs/tableau-de-bord.md).

## Règles

- 4 joueurs au minimum, 10 au maximum. Un moisi, deux à partir de 7 joueurs.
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

## Faire évoluer le jeu

| Pour | Lire |
|---|---|
| Comprendre le code, régler une valeur, ajouter une mission | [docs/architecture.md](docs/architecture.md) |
| Regarder une partie et comprendre les bots | [docs/tableau-de-bord.md](docs/tableau-de-bord.md) |
| Savoir ce qui ne va pas et quoi faire ensuite | [docs/ameliorations.md](docs/ameliorations.md) |
| Savoir ce qui a été fait, et pourquoi | [docs/historique.md](docs/historique.md) |

`npm test` lance les tests, en moins d'une seconde.
