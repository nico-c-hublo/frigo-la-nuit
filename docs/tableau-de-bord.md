# Tableau de bord

    npm run dashboard
    npm run bots -- 7 --auto

Le jeu est sur http://localhost:3000, le tableau de bord sur http://localhost:3001. Avec `PORT=4000 npm run dashboard`, ce sont 4000 et 4001, et les bots se lancent avec `npm run bots -- 7 ws://localhost:4000 --auto`.

`--auto` : les bots lancent eux-mêmes une partie dès qu'ils sont tous au salon. Sans cette option, ou dès qu'un humain est là, ils attendent que le premier joueur ou la télé la lance.

## Depuis un autre ordinateur

Le tableau de bord n'écoute que l'ordinateur qui l'a lancé. Pour le regarder d'ailleurs, par exemple quand le jeu tourne derrière la télé, passer par SSH :

    ssh -N -L 3001:localhost:3001 ordinateur-du-jeu

Puis ouvrir http://localhost:3001. Le port doit être le même des deux côtés : le tableau de bord refuse toute autre adresse que la sienne.

## Lire l'écran

- **En haut** : la phase, la température réelle et celle que les joueurs croient, qui est encore en vie, et le bilan des parties enregistrées.
- **À gauche**, une carte par joueur : son rôle, ce qu'il fait, ses missions. Une pastille verte marque une mission finie, un fond bleu celle en cours.
- **Au centre**, le frigo avec tout ce que les joueurs ne voient pas. La bulle au-dessus d'un bot montre ce qu'il a en tête : l'objet d'une mission, sa proie, un corps. L'anneau aux pieds d'un moisi se remplit, puis devient rouge quand il peut attaquer. Une croix rouge marque chaque élimination, un cercle rouge l'endroit où il faut réparer. En réunion, les flèches montrent les votes.
- **À droite**, le journal, du plus récent au plus ancien : les événements du jeu, ce qui se dit en réunion, les mensonges qu'un bot prépare, les décisions des bots avec leur raison et les choix qu'ils avaient, les messages du serveur, et les demandes que les règles ont ignorées sans rien dire au joueur.
- **En bas**, la frise : une ligne par joueur, avec ses missions, ses chasses et ses déplacements. Le fond rouge marque les sabotages.

En mode Contamination, un trait vert relie sur la frise celui qui contamine à sa victime, et la carte de chaque joueur dit s'il est la souche, contaminé, moisi ou au congélateur.

Quand plusieurs personnages sont exactement au même endroit, la carte les dessine côte à côte pour qu'on les voie tous.

## S'en servir

| Geste | Effet |
|---|---|
| Cliquer sur un joueur | Montre ce qu'il voit et son trajet prévu, et ne garde que ses lignes dans le journal |
| Cliquer sur la frise ou sur une ligne du journal | Revient à ce moment |
| Espace | Pause ou lecture |
| ← et → | Moment fort précédent ou suivant |
| Échap | Retour au direct |
| Cliquer sur une partie passée | La rejoue |
| Passages | Montre où l'on marche le plus : utile pour revoir la carte |

## Faire le bilan

    npm run stats

Lit toutes les parties de `logs/` et affiche trois tableaux :

1. **Les parties**, par nombre de joueurs, avec les mêmes lignes que `npm run bench`.
2. **Les habitudes**, humains et bots côte à côte : le temps pour signaler un corps ou réparer, les phrases, le moment du vote, qui dit la vérité.
3. **La durée des missions**, à côté du réglage des bots.

| Option | Effet |
|---|---|
| `npm run stats -- 2026-12-25` | Seulement les parties dont le nom commence ainsi |
| `npm run stats -- --all` | Compte aussi les parties entre bots, laissées de côté sinon |

- Sous 30 parties, il donne « 3 sur 5 » et non un pourcentage : c'est une tendance, pas un résultat.
- « Dit où il est vraiment » compare « J'étais… » à la pièce où le joueur se trouvait quand la réunion a commencé. Un humain peut se tromper de bonne foi, ou parler d'un peu avant.
- « Voir un corps » veut dire que le corps est entré dans son champ de vision. Personne ne sait s'il l'a remarqué.
- « Reste 4 s près d'un corps » veut dire à portée du bouton d'alerte, 4 s de suite. Entre parenthèses, tous les passages de joueurs sains à portée d'un corps, même brefs.
- « Attaque, puis alerte en moins d'1 s » : presque sûrement un second appui, pas un choix. Entre parenthèses, toutes les attaques.
- Les habitudes mélangent les deux modes. En mode Contamination, un joueur qui a changé de camp ne compte plus parmi les sains.

## Les fichiers de `logs/`

Chaque partie est écrite au fur et à mesure dans `logs/<date>_<heure>.jsonl`, une ligne JSON par information. Ce dossier n'est pas dans git et peut être effacé sans risque.

| Ligne | Contenu |
|---|---|
| `begin` | nom de la partie et heure de début |
| `players` | noms, personnages, rôles et missions |
| `entry` | un événement (`source: "game"`), une décision (`"bot"`) ou un message du serveur (`"server"`) |
| `frame` | la position et l'état de tous, 10 fois par seconde |

`at` compte les millisecondes depuis le début de la partie. Par exemple, pour lister les éliminations avec leurs témoins :

    grep '"kind":"kill"' logs/*.jsonl

Deux pièges à connaître :

- Une décision et un événement peuvent porter le même nom : `report` et `vote` existent des deux côtés. Toujours regarder `source`.
- Si l'ordinateur se met en veille pendant une partie, la durée est faussée. Le journal le signale par « Le serveur a pris du retard ».
