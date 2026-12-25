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

1. **Les sains votent presque au hasard.** Ils votent contre qui ils ont vu attaquer ; sinon, blanc ou un nom tiré au sort. Quatre réunions sur cinq, ou plus, finissent sans exclusion.
   Ils retiennent qui ils ont croisé et le disent, mais n'en tirent rien.
   Piste : comparer ce qui se dit à ce qu'on a vu, et soupçonner ceux qui étaient près du corps ou se contredisent.
2. **Les bots font souvent la même mission en même temps.** De 22 % des missions à 5 joueurs jusqu'à 36 % à 10, contre 16 à 31 % quand ils les tiraient au hasard. Ils tiennent compte du trajet, or tout le monde part du même endroit. Leurs goûts, propres à chacun, ne suffisent pas à les séparer.
   Piste : renoncer à une mission quand on voit quelqu'un devant. À 10 joueurs pour huit missions, il en restera toujours.

## Équilibre du jeu

- **À 7 et à 10 joueurs, les moisis ont tout gagné, et à 7 très vite.** À 7, avec deux moisis et cinq sains, trois pertes suffisent. D'après la simulation, de meilleurs bots rééquilibrent les parties à 10, pas à 7 : voir [bots.md](bots.md). Les joueurs peuvent maintenant se parler ; à régler quand les bots écouteront. Leviers, tous dans `shared/rules.js` : `mouldCount`, `FIRST_COOLDOWN_MS`, `COOLDOWN_MS`, `VISION`.
- **Depuis, il n'y a qu'un moisi à 7 joueurs**, les sabotages existent et les bots ont changé. Les moisis gagnent 50 % des parties à 7, 82 % à 5, 97 % à 8 et 92 % à 10. Détail dans [bots.md](bots.md).
- **Les victoires par missions restent rares** (29 % à 7, 5 % ou moins ailleurs), parce que réparer prend du temps. Levier : `TASKS_EACH`, dans `shared/rules.js`. À décider après des parties entre humains.
- **À confirmer avec de vrais joueurs** : six missions par personne, et le thermomètre relevé seulement aux réunions.

## Prochaines étapes du jeu

- **Des bots qui écoutent** : aujourd'hui, ils parlent sans tenir compte de ce qu'ils entendent. Dans la simulation, c'est ce qui rééquilibre le plus les parties : voir [parole.md](parole.md).
- Jouer les réunions à plusieurs humains : cinq phrases, 2 s d'intervalle et 75 s sont des choix, pas des mesures. À voir aussi : sur un petit téléphone (360 × 640) à dix, il faut faire défiler la page pour atteindre les boutons de vote.
- Les passages secrets du moisi, et avec eux le troisième sabotage, le bac coincé : voir [sabotages.md](sabotages.md).
- Jouer les sabotages à plusieurs humains : le mini-jeu, les délais et les alarmes n'ont été essayés qu'avec des bots.
- Un essai sur un vrai téléphone, qui n'a pas encore eu lieu.

## Outils

- Le banc d'essai, `npm run bench`, compare des bots avant et après un réglage. Pour des parties entre humains, il faudrait calculer les mêmes chiffres à partir de `logs/`.
