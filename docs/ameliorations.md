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

Proposition d'ensemble : [bots.md](bots.md). Corriger seulement les défauts 1 et 2 ne change presque pas qui gagne.

1. **Le moisi reste figé après avoir attaqué.** Sur 54 éliminations qui n'ont pas fini la partie, il est resté immobile plus d'une seconde à côté du corps 20 fois, jusqu'à 8,1 s.
   Cause : `waitUntil`, dans `tools/bots.js`, garde la fin prévue de la mission qu'il a quittée pour attaquer.
   Piste : remettre `waitUntil` à zéro en abandonnant la mission.
2. **Un bot éliminé en pleine mission s'obstine.** Le jeu a annulé sa mission, mais il attend la fin prévue, puis annonce avoir fini : le serveur l'ignore. Vu 31 fois, et c'est la cause de toutes les fins de mission refusées. Le fantôme perd plusieurs secondes et doit recommencer.
   Piste : abandonner la mission en devenant fantôme, comme le fait la page des humains.
3. **Les sains votent presque au hasard.** Sur 97 votes de bots sains, 10 désignaient un moisi vu en train d'attaquer, 42 étaient blancs et 45 visaient quelqu'un au hasard. D'où 24 réunions sur 27 sans exclusion.
   Depuis, ils retiennent qui ils ont croisé et le disent, mais n'en tirent rien.
   Piste : comparer ce qui se dit à ce qu'on a vu, et soupçonner ceux qui étaient près du corps ou se contredisent.
4. **Les bots font souvent la même mission en même temps.** Une mission sur quatre (91 sur 365) commence alors qu'un autre bot est déjà sur la même. Ils la tirent au hasard, sans regarder la distance ni les autres.
   Préférer la mission la plus proche ne marche pas : tout le monde part du même endroit, et la part de missions simultanées monte de 17 à 35 % à 5 joueurs, de 32 à 46 % à 10.
   Piste : des préférences propres à chaque bot. À 10 joueurs pour huit missions, il en restera toujours.
5. **Un bot peut rester coincé en allant vers un corps.** Il marche en ligne droite, sans contourner les murs. Vu dans 2 parties simulées sur 267, avec les défauts 1 et 2 corrigés : deux bots contre un angle de mur, pendant 20 minutes. Pas vu en 3 000 parties avec les bots actuels, mais le code en cause est le même.
   Cause : `walkTowards(body, distance)`, dans `tools/bots.js`.
   Piste : calculer un vrai trajet, comme pour les missions.

## Équilibre du jeu

- **À 7 et à 10 joueurs, les moisis ont tout gagné, et à 7 très vite.** À 7, avec deux moisis et cinq sains, trois pertes suffisent. D'après la simulation, de meilleurs bots rééquilibrent les parties à 10, pas à 7 : voir [bots.md](bots.md). Les joueurs peuvent maintenant se parler ; à régler quand les bots écouteront. Leviers, tous dans `shared/rules.js` : `mouldCount`, `FIRST_COOLDOWN_MS`, `COOLDOWN_MS`, `VISION`.
- **Depuis, il n'y a qu'un moisi à 7 joueurs**, et les sabotages existent. Avec les mêmes bots, les moisis gagnent 79 % des parties à 7, 91 % à 5, 98 % ou plus à 8 et 10. Détail dans [sabotages.md](sabotages.md).
- **Les victoires par missions ont presque disparu avec les bots** (4 % à 7, 0 % ailleurs), parce que réparer prend du temps. Levier : `TASKS_EACH`, dans `shared/rules.js`. À décider après des parties entre humains.
- **À confirmer avec de vrais joueurs** : six missions par personne, et le thermomètre relevé seulement aux réunions.

## Prochaines étapes du jeu

- **Des bots qui écoutent** : aujourd'hui, ils parlent sans tenir compte de ce qu'ils entendent. Dans la simulation, c'est ce qui rééquilibre le plus les parties : voir [parole.md](parole.md).
- Jouer les réunions à plusieurs humains : cinq phrases, 2 s d'intervalle et 75 s sont des choix, pas des mesures. À voir aussi : sur un petit téléphone (360 × 640) à dix, il faut faire défiler la page pour atteindre les boutons de vote.
- Les passages secrets du moisi, et avec eux le troisième sabotage, le bac coincé : voir [sabotages.md](sabotages.md).
- Jouer les sabotages à plusieurs humains : le mini-jeu, les délais et les alarmes n'ont été essayés qu'avec des bots.
- Un essai sur un vrai téléphone, qui n'a pas encore eu lieu.

## Outils

- Un script qui recalcule le tableau ci-dessus à partir de `logs/`, pour comparer avant et après un réglage. La mesure du 25 décembre a été faite avec un script jetable.
- Une option pour jouer en accéléré : à vitesse réelle, réunir assez de parties prend du temps.
