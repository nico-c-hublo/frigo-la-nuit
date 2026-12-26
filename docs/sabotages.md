# Les sabotages

Règles choisies le 25 décembre 2026, essayées en simulation, puis ajoutées au jeu le même jour. **L'ampoule et la porte sont jouables.** Le bac coincé attend les passages secrets.

## Les règles

| | Effet | Réparation |
|---|---|---|
| **Ampoule grillée** | Nuit noire. Les sains voient à 3 cases au lieu de 6, le moisi garde ses 8,5. | Une personne au plafonnier, avec un mini-jeu prévu pour 5 s environ. Dure tant que personne ne répare. |
| **Porte ouverte** | Au bout de 30 s, puis toutes les 15 s, chacun a une mission faite à refaire. | Deux personnes en même temps, une aux condiments et une aux bouteilles, pendant 3 s. Bouger, c'est lâcher. Sinon, elle se referme seule au bout de 60 s. |
| **Bac coincé** (plus tard, avec les passages secrets) | Les deux sorties du bac se ferment 8 s. | Se rouvre seul. |

- Seul un moisi vivant sabote, à distance, depuis le plan. Un seul sabotage à la fois, avec un délai commun aux moisis : 10 s après le départ ou une réunion, 15 s après une réparation.
- Tout le monde est prévenu, et voit quelles poignées sont tenues. Rien ne dit qui a saboté.
- Pendant un sabotage, le minuteur est bloqué, mais on peut signaler un corps. La réunion répare tout.
- Le moisi peut réparer ou faire semblant. Les fantômes ne réparent pas.
- La réunion affiche qui a réparé quoi depuis la précédente.
- Porte ouverte, les missions ne font pas gagner : il faut d'abord la fermer.
- Les missions du moisi se défont aussi, sinon sa liste le trahirait.
- Deux moisis à partir de 8 joueurs, et non plus 7 : à 7, deux moisis gagnaient presque toujours.

La porte se referme seule pour qu'une partie puisse toujours finir : sans cela, si personne ne la ferme, le minuteur reste bloqué.

## Ce que la simulation montre

Avant de coder, avec le prototype de bots plus humains décrit dans [bots.md](bots.md). Part des parties gagnées par les moisis, sans sabotages puis avec (délais de 10 et 15 s) :

| Joueurs | Moisis | Sans parole | Avec quelques mots en réunion |
|---|---|---|---|
| 5 | 1 | 60 → 62 % | 51 → 50 % |
| 7 | 1 | 33 → 48 % | 14 → 18 % |
| 7 | 2 | 88 → 90 % | 75 → 75 % |
| 8 | 1 | 19 → 39 % | non mesuré |
| 8 | 2 | 83 → 83 % | 57 → 56 % |
| 10 | 2 | 79 → 76 % | 23 → 24 % |

300 ou 400 parties par case, soit une marge de 3 à 6 points.

- **Les sabotages ne déséquilibrent pas le jeu.** Ils n'aident nettement qu'un moisi seul face à une grande table muette.
- **La parole et le nombre de moisis comptent bien plus.** Avec quelques mots, 8 joueurs et deux moisis donnent les parties les plus serrées après celles à 5.
- **Les victoires par missions se raréfient.** À 7 joueurs et un moisi, elles passent de 41 à 14 % sans parole, de 22 à 6 % avec. Réparer prend du temps. Levier : `TASKS_EACH`.
- **Avec 20 et 30 s de délai, on voit peu de sabotages** : 1,5 par partie de trois minutes à 7 avec quelques mots, contre 2,4 avec 10 et 15 s. Le résultat est le même avec quelques mots (18 %), un peu plus favorable au moisi sans parole (40 puis 48 %).
- **La porte menace plus qu'elle ne punit.** Les bots la ferment en 11 s (médiane) : elle réchauffe le frigo 7 fois sur cent au plus. Avec 20 s puis 10 s, ce serait 14 à 18 fois, sans changer qui gagne. À régler avec des humains, sans doute plus lents.
- **Perdre dès 30 s de porte ouverte** aiderait les moisis d'environ 7 points à 7 joueurs. L'écart est proche de la marge.
- **Afficher les réparations ne change rien de mesurable** (18 % dans les deux cas). Les bots n'en tirent qu'une position ; des humains en discuteraient.

## Avec les bots du jeu

Mesuré le jour de l'ajout, avec les bots d'alors, 300 parties par case, soit une marge de 1 à 5 points. Les chiffres actuels sont dans [bots.md](bots.md).

| Joueurs | Moisis gagnants, avant | Après | Victoires par missions | Sabotages par partie |
|---|---|---|---|---|
| 5 | 84 % | 91 % | 9 → 0 % | 2,2 |
| 7 | 99 % (deux moisis) | 79 % (un seul) | 0 → 4 % | 3,4 |
| 8 | 99 % | 100 % | 1 → 0 % | 2,0 |
| 10 | 97 % | 98 % | 3 → 0 % | 3,0 |

- Aucune partie n'est restée bloquée. La porte s'est refermée seule 3 fois sur 1 200 parties.
- Une réparation prend 9 à 13 s (médiane). Souvent, une réunion arrive avant et répare tout.
- Ces bots votent presque au hasard : ils disent si le jeu tourne, pas s'il est équilibré.

## Limites

- **Aucun humain n'y a encore joué.** Le mini-jeu, les délais et les alarmes sont à essayer à plusieurs, et sur un vrai téléphone.

- Ce sont des bots contre des bots. Leur façon de réagir à un sabotage, qui y va, en combien de temps, est une estimation.
- Leur moisi sabote simplement : la lumière juste avant de pouvoir attaquer, la porte dès que possible. Un joueur malin ferait mieux.
- La fermeture automatique à 60 s n'était pas dans la première simulation.
- Le chiffre des 14 à 18 % vient d'une série faite avant la correction d'un défaut des bots, qui attendaient devant le minuteur bloqué.

## Où c'est

| Quoi | Où |
|---|---|
| Les sabotages, et les endroits où l'on répare | `shared/sabotage.js` |
| Les délais et les durées | `shared/rules.js` : `FIRST_SABOTAGE_MS`, `SABOTAGE_MS`, et ceux qui commencent par `DOOR_` |
| La vision dans le noir | `VISION.dark` dans `shared/rules.js` |
| Les règles | « Sabotage » dans `game.js` |
| Les boutons du moisi, l'alarme | `showThreats` et `showAlarm` dans `public/hud.js` |
| Le mini-jeu de l'ampoule | `ampoule` dans `public/games.js` |
| Les bots | `plotSabotage`, `repair` et `ACTS.fix` dans `bots/plans.js` |

## Pour ajouter le bac coincé

Il demandera des murs qui changent en cours de partie : ils sont calculés une fois au chargement dans `shared/movement.js` et `shared/vision.js`. Les bots et la page du jeu calculent leurs trajets avec les mêmes murs.
