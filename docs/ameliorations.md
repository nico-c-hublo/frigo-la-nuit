# Améliorations

Ce qu'on a observé et ce qu'on pourrait faire. Quand un point est réglé, le retirer d'ici et le noter dans [historique.md](historique.md).

## Mesure du 25 décembre 2026

Neuf serveurs en parallèle, bots seulement, environ quatre minutes et demie. On ne compte que les parties terminées. **L'échantillon est petit** : il montre des tendances, pas des réglages au point près. Et il parle des bots : des humains, qui discutent, voteraient autrement.

| | 5 bots (1 moisi) | 7 bots (2 moisis) | 10 bots (2 moisis) |
|---|---|---|---|
| Parties terminées | 6 | 12 | 4 |
| Gagnées par les moisis | 4 | 12 | 4 |
| Durée médiane | 86 s | 53 s | 140 s |
| Température finale médiane | 9,3 °C | 10,1 °C | 7,7 °C |
| Éliminations | 15 | 36 | 23 |
| dont vues par un témoin | 0 | 5 | 0 |
| Réunions | 8 | 8 | 11 |
| Exclus : moisi, sain, personne | 2, 0, 6 | 0, 0, 8 | 0, 1, 10 |

Aucune partie n'a été gagnée par les missions : les deux victoires des sains viennent d'un vote.

Une simulation accélérée, faite le même jour sur 300 parties par taille de table, confirme ces tendances. Elle corrige un point : à 5 joueurs, 9 % des parties se gagnent par les missions. La mesure ci-dessus s'arrêtait trop tôt pour les voir.

## Défauts des bots

Proposition d'ensemble : [bots.md](bots.md). Les défauts corrigés sont dans [historique.md](historique.md).

1. **Les bots font souvent la même mission en même temps.** De 23 % des missions à 5 joueurs jusqu'à 38 % à 10, contre 16 à 31 % quand ils les tiraient au hasard. Ils tiennent compte du trajet, or tout le monde part du même endroit. Leurs goûts, propres à chacun, ne suffisent pas à les séparer.
   Piste : renoncer à une mission quand on voit quelqu'un devant. À 10 joueurs pour huit missions, il en restera toujours.
2. **Le moisi joue trop simplement.** Il ment sur l'endroit où il était, mais se fait contredire par ceux qui l'ont vu, et attaque parfois devant témoin. Un joueur malin ferait mieux.
   Piste : ne pas attaquer si on vient de le croiser près de là, et choisir un alibi que personne ne peut démentir.

## Équilibre du jeu

- **À 7 et à 10 joueurs, les moisis ont tout gagné, et à 7 très vite.** À 7, avec deux moisis et cinq sains, trois pertes suffisent. C'était avec les premiers bots. Leviers, tous dans `shared/rules.js` : `mouldCount`, `FIRST_COOLDOWN_MS`, `COOLDOWN_MS`, `VISION`.
- **Depuis, les bots écoutent, et l'avantage a changé de camp.** Les moisis gagnent 55 % des parties à 5, 17 % à 7, 56 % à 8 et 29 % à 10. Détail dans [bots.md](bots.md).
- **Aucun réglage simple ne rééquilibre 7 et 10 joueurs.** Mesuré entre bots, sur 150 ou 200 parties par case, soit une marge de 5 à 8 points :

  | Réglage | 7 joueurs | 10 joueurs |
  |---|---|---|
  | Règles actuelles | 20 % | 31 % |
  | Attaque toutes les 15 s au lieu de 20 | 23 % | 31 % |
  | Attaque toutes les 12 s | 21 % | 37 % |
  | Première attaque après 5 s au lieu de 10 | 14 % | 27 % |
  | Les sains voient à 5 cases au lieu de 6 | 21 % | 33 % |
  | Deux phrases par réunion au lieu de cinq | 33 % | 35 % |
  | Un moisi de plus | 70 % | 78 % |

  Attaquer plus souvent laisse aussi plus d'indices. À revoir avec un moisi plus malin, et surtout après des parties entre humains, qui mentiront et raisonneront autrement.
- **Les victoires par missions restent rares** (11 % à 7, 4 % ou moins ailleurs) : les parties se décident plutôt au vote. Levier : `TASKS_EACH`, dans `shared/rules.js`. À décider après des parties entre humains.
- **À confirmer avec de vrais joueurs** : six missions par personne, et le thermomètre relevé seulement aux réunions.

## Prochaines étapes du jeu

- **Un moisi plus malin** : voir les défauts des bots, plus haut.
- Jouer les réunions à plusieurs humains : cinq phrases, 2 s d'intervalle et 75 s sont des choix, pas des mesures. À voir aussi : sur un petit téléphone (360 × 640) à dix, il faut faire défiler la page pour atteindre les boutons de vote.
- Les passages secrets du moisi, et avec eux le troisième sabotage, le bac coincé : voir [sabotages.md](sabotages.md).
- Jouer les sabotages à plusieurs humains : le mini-jeu, les délais et les alarmes n'ont été essayés qu'avec des bots.
- Un essai sur un vrai téléphone, qui n'a pas encore eu lieu.

## Outils

- Le banc d'essai, `npm run bench`, compare des bots avant et après un réglage. Pour des parties entre humains, il faudrait calculer les mêmes chiffres à partir de `logs/`.
