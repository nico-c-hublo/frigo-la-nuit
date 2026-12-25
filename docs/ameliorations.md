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

## Défauts des bots

1. **Le moisi reste figé après avoir attaqué.** Sur 54 éliminations qui n'ont pas fini la partie, il est resté immobile plus d'une seconde à côté du corps 20 fois, jusqu'à 8,1 s.
   Cause : `waitUntil`, dans `tools/bots.js`, garde la fin prévue de la mission qu'il a quittée pour attaquer.
   Piste : remettre `waitUntil` à zéro en abandonnant la mission.
2. **Un bot éliminé en pleine mission s'obstine.** Le jeu a annulé sa mission, mais il attend la fin prévue, puis annonce avoir fini : le serveur l'ignore. Vu 31 fois, et c'est la cause de toutes les fins de mission refusées. Le fantôme perd plusieurs secondes et doit recommencer.
   Piste : abandonner la mission en devenant fantôme, comme le fait la page des humains.
3. **Les sains votent presque au hasard.** Sur 97 votes de bots sains, 10 désignaient un moisi vu en train d'attaquer, 42 étaient blancs et 45 visaient quelqu'un au hasard. D'où 24 réunions sur 27 sans exclusion.
   Piste : retenir qui on a croisé, où et quand, et soupçonner ceux qui étaient près du corps.
4. **Les bots font souvent la même mission en même temps.** Une mission sur quatre (91 sur 365) commence alors qu'un autre bot est déjà sur la même. Ils la tirent au hasard, sans regarder la distance ni les autres.
   Piste : préférer une mission proche.

## Équilibre du jeu

- **À 7 et à 10 joueurs, les moisis ont tout gagné, et à 7 très vite.** À 7, avec deux moisis et cinq sains, trois pertes suffisent. À revoir une fois les défauts des bots corrigés, sinon on réglerait le jeu sur leurs erreurs. Leviers, tous dans `shared/rules.js` : `mouldCount`, `FIRST_COOLDOWN_MS`, `COOLDOWN_MS`, `VISION`.
- **À confirmer avec de vrais joueurs** : six missions par personne, et le thermomètre relevé seulement aux réunions.

## Prochaines étapes du jeu

- Les sabotages.
- Les passages secrets du moisi.
- Un essai sur un vrai téléphone, qui n'a pas encore eu lieu.

## Outils

- Un script qui recalcule le tableau ci-dessus à partir de `logs/`, pour comparer avant et après un réglage. La mesure du 25 décembre a été faite avec un script jetable.
- Une option pour jouer en accéléré : à vitesse réelle, réunir assez de parties prend du temps.
