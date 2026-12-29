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

Lit les parties gardées sur cet ordinateur et affiche trois tableaux :

1. **Les parties**, par nombre de joueurs, avec les mêmes lignes que `npm run bench`.
2. **Les habitudes**, humains et bots côte à côte : le temps pour signaler un corps ou réparer, les phrases, le moment du vote, qui dit la vérité.
3. **La durée des missions**, à côté du réglage des bots.

**Seules comptent les parties de la dernière version.** Quand les règles ou les bots changent, les chiffres d'avant ne se comparent plus à ceux d'après. Le bilan commence donc par la liste des versions jouées, avec le nombre de parties et de téléphones différents.

| Option | Effet |
|---|---|
| `npm run stats -- --version=a1060d8` | Une autre version, par le début de son commit |
| `npm run stats -- --version=toutes` | Toutes ensemble |
| `npm run stats -- 2026-12-25` | Seulement les parties dont le nom commence ainsi |
| `npm run stats -- --all` | Compte aussi les parties entre bots, laissées de côté sinon |

- Sous 30 parties, il donne « 3 sur 5 » et non un pourcentage : c'est une tendance, pas un résultat.
- « Dit où il est vraiment » compare « J'étais… » à la pièce où le joueur se trouvait quand la réunion a commencé. Un humain peut se tromper de bonne foi, ou parler d'un peu avant.
- « Voir un corps » veut dire que le corps est entré dans son champ de vision. Personne ne sait s'il l'a remarqué.
- « Reste 4 s près d'un corps » veut dire à portée du bouton d'alerte, 4 s de suite. Entre parenthèses, tous les passages de joueurs sains à portée d'un corps, même brefs.
- « Attaque, puis alerte en moins d'1 s » : presque sûrement un second appui, pas un choix. Entre parenthèses, toutes les attaques.
- Les habitudes mélangent les deux modes. En mode Contamination, un joueur qui a changé de camp ne compte plus parmi les sains.

## Les parties gardées

Toutes les parties sont gardées, avec ou sans tableau de bord, dans un seul dossier par ordinateur : `~/.local/share/frigo-la-nuit/parties`. Toutes les copies du jeu y écrivent et y lisent.

**Ne pas effacer ce dossier** : ce sont les seules mesures de vrais joueurs. Il n'est pas dans git, et n'est copié nulle part ailleurs pour l'instant.

| Pour | Faire |
|---|---|
| Choisir un autre dossier | `FRIGO_PARTIES=/chemin npm start` |
| Ne rien garder | `FRIGO_PARTIES= npm start` |
| Nommer cet ordinateur | écrire un mot dans `machine.txt`, dans ce dossier. Sinon, c'est un nom tiré au hasard |

Les parties lancées avec `FRIGO_MOISI`, où l'on choisit qui est moisi, vont dans le sous-dossier `essais` : elles fausseraient le bilan. Pour les revoir, `FRIGO_MOISI=Nico npm run dashboard` ; ce tableau de bord ne montre qu'elles.

Une partie en cours est un fichier `.jsonl`, une ligne JSON par information, écrit au fur et à mesure. Une fois finie, elle est compressée en `.jsonl.gz`, environ treize fois plus petit. Si le jeu est coupé en pleine partie, le premier fichier reste, et se lit aussi bien.

| Ligne | Contenu |
|---|---|
| `begin` | la fiche de la partie, voir plus bas |
| `players` | personnages, rôles, missions, et numéro du téléphone |
| `entry` | un événement (`source: "game"`), une décision (`"bot"`) ou un message du serveur (`"server"`) |
| `frame` | la position et l'état de tous, 10 fois par seconde |

`at` compte les millisecondes depuis le début de la partie. Par exemple, pour lister les éliminations avec leurs témoins :

    zgrep '"kind":"kill"' ~/.local/share/frigo-la-nuit/parties/*.jsonl*

La fiche, en tête de chaque partie :

| Champ | Contenu |
|---|---|
| `format` | 2. À augmenter si le sens d'une ligne change |
| `id`, `started` | nom de la partie, qui finit par quatre caractères au hasard pour rester unique d'un ordinateur à l'autre, et heure de début |
| `machine` | le mot de `machine.txt` |
| `commit` | la version du jeu dans git, suivie d'un `+` si les règles ont été modifiées depuis |
| `rules` | l'empreinte des règles et des bots : `game.js`, `modes/`, `shared/` et `bots/`. C'est elle qui sépare les versions dans le bilan. Un changement de dessin ou de page ne la change pas |
| `mode`, `unseen` | le mode, et la règle « sans témoin » |
| `deduced` | seulement pour les 29 parties du 25 au 27 décembre 2026, converties ensuite : leur version est déduite des dates |

**Aucun pseudo n'est écrit, ni aucune adresse du réseau.** Un joueur porte le nom de son personnage. `phone` est un numéro que chaque téléphone tire au hasard une fois pour toutes : il distingue un habitué d'un débutant, sans dire qui c'est. Deux enfants sur le même téléphone ont le même numéro, et un navigateur dont on efface les données en tire un autre. Le tableau de bord montre les pseudos pendant la partie en cours, plus quand on la relit.

Deux pièges à connaître :

- Une décision et un événement peuvent porter le même nom : `report` et `vote` existent des deux côtés. Toujours regarder `source`.
- Si l'ordinateur se met en veille pendant une partie, la durée est faussée. Le journal le signale par « Le serveur a pris du retard ».
