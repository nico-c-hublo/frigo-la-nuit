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

- **Les bots sont trop sûrs d'eux entre 60 et 80 % de soupçon** : ils n'ont alors raison que 45 à 67 % du temps. Mesure dans [bots.md](bots.md).
- **Ils enchaînent encore les missions plus vite que les joueurs** : 13 s de l'une à l'autre, contre 18. Et ils sont plus prompts à fermer la porte. À revoir avec plus de parties enregistrées.

## Équilibre du jeu

- **À 7 et à 10 joueurs, les moisis ont tout gagné, et à 7 très vite.** À 7, avec deux moisis et cinq sains, trois pertes suffisent. C'était avec les premiers bots. Leviers, tous dans `shared/rules.js` : `mouldCount`, `FIRST_COOLDOWN_MS`, `COOLDOWN_MS`, `VISION`.
- **Aujourd'hui, l'équilibre dépend surtout du nombre de joueurs.** Entre bots, les moisis gagnent 72 % des parties à 4, 68 % à 5, 33 % à 7, 83 % à 8 et 53 % à 10 (300 parties par case, marge de 4 à 6 points). À 7, l'unique moisi doit obtenir cinq pertes ; à 8, avec un complice, quatre suffisent.
- **Aucun réglage simple ne corrige à la fois 7 et 8 joueurs.** Part des parties gagnées par les moisis, entre bots, sur 150 parties par case (300 pour les règles actuelles), soit une marge de 5 à 8 points. Mesuré avant que les bots prennent le rythme des joueurs :

  | Réglage | 5 joueurs | 7 joueurs | 8 joueurs | 10 joueurs |
  |---|---|---|---|---|
  | Règles actuelles | 63 % | 31 % | 77 % | 57 % |
  | Attaque toutes les 15 s au lieu de 20 | 65 % | 35 % | 78 % | 69 % |
  | Cinq missions chacun au lieu de six | 59 % | 19 % | 81 % | 63 % |
  | Sept missions chacun | 65 % | 32 % | 83 % | 56 % |
  | Trois phrases par réunion au lieu de cinq | 67 % | 33 % | 81 % | 71 % |
  | Un seul moisi à 8 | | | 12 % | |

  Il faudrait un réglage propre à chaque taille de table. À décider après des parties entre humains, qui mentiront et raisonneront autrement.
- **La règle « sans témoin » ne déplace pas l'équilibre entre bots** : les moisis gagnent 59, 28, 85 et 62 % des parties à 5, 7, 8 et 10 joueurs avec elle, et 62, 28, 80 et 58 % sans (300 parties par case, marge de 4 à 6 points).
- **Les victoires par missions sont devenues très rares** depuis que les bots ont le rythme des joueurs : 7 % à 7, contre 20 % avant, et 2 % ou moins ailleurs. Les humains étant encore un peu plus lents, le jeu réel penche sans doute aussi vers les moisis. Levier : `TASKS_EACH`, dans `shared/rules.js`. À décider après des parties entre humains.
- **À confirmer avec de vrais joueurs** : six missions par personne, et le thermomètre relevé seulement aux réunions.

## Première soirée entre humains, le 26 décembre 2026

Douze parties terminées à quatre, trois humains et un bot, sur la vraie télé et de vrais téléphones. Les moisis en ont gagné huit. **C'est peu, et toujours les mêmes joueurs** : ce qui suit montre où l'on bute, pas comment régler les règles.

- **Voter ne se comprend pas.** Sept fois sur dix, un humain qui pouvait voter ne l'a pas fait. Trois de ces sept fois, il venait de dire « C'est lui ? » de quelqu'un. Les cinq réunions ont donc duré 75 s, et deux des trois exclusions ont été décidées par le bot seul : une fois, deux humains désignaient le vrai moisi, et c'est un innocent qui est sorti.
  Cause probable : un visage touché devient tout jaune, comme si le vote était fait. Il faut encore appuyer sur la poubelle, en bas à droite, éteinte jusque-là.
- **Le moisi se dénonce sans le vouloir.** Deux attaques humaines sur dix ont été suivies d'une alerte du même joueur, 284 et 372 ms après. Le bouton d'attaque devient celui de l'alerte sous le doigt, et le verrou (`CHANGED_MS`, dans `public/hud.js`) ne dure que 250 ms.
- **Sept parties sur douze n'ont eu aucune réunion.** Deux fois au moins, un joueur sain est resté plus de 4 s à portée d'un corps sans donner l'alerte. C'était le même joueur : à revoir avec d'autres. En tout, des humains sains sont passés cinq fois à portée d'un corps, dont trois fois moins de 2 s, et aucun n'a donné l'alerte.
- **Un téléphone n'a plus envoyé un seul appui pendant les trois dernières parties**, alors que son joueur courait partout, y compris comme moisi. Panne ou choix ? Piste : sur iPhone, un zoom fait pendant la réunion pousserait les deux boutons hors de l'écran, et le jeu empêche de dézoomer. C'était bien un iPhone. La piste reste à confirmer : Chrome bloque ce zoom.
- **La première élimination tombe parfois très tôt** : entre 10 et 18 s dans quatre parties sur dix. Le joueur éliminé attend ensuite 88 s (médiane).

Deux des quatre victoires des sains viennent de ce téléphone muet : le moisi n'attaquait pas. **Les 8 victoires sur 12 ne disent donc rien de l'équilibre.**

## Le nouveau vote, en cours d'analyse

Depuis le 26 décembre 2026, toucher un visage demande tout de suite s'il faut voter contre lui (voir [historique.md](historique.md)). **On ne sait pas encore si cela suffit** : on l'essaiera sur plusieurs parties avant de changer quoi que ce soit.

Pour l'instant, deux parties, avec un seul humain et huit bots, une en Contamination et une en Classique :

- L'humain a voté à cinq réunions sur six, et **toujours « personne »**. Ce n'est pas une erreur d'appui, puisque ce choix se confirme aussi.
- Après la partie en Classique, il a dit pourquoi : **il ne savait pas qui soupçonner**. Pourtant, quatre fois sur cinq, quelqu'un avait déjà été accusé avant son vote, dont une fois par un témoin de l'attaque.

Voter se fait donc, mais choisir reste difficile. Deux parties d'une seule personne ne disent pas si c'est le jeu ou le hasard.

À regarder dans les prochaines parties, entre humains surtout :

- combien votent, et combien votent « personne » : lignes « ne vote pas » et « votes des sains » de `npm run stats` ;
- remarque-t-on les accusations, et comprend-on qui accuse qui ?
- se sert-on de la question posée après avoir accusé quelqu'un ? Personne ne l'a encore fait ;
- les 25 dernières secondes, où il ne reste que les visages, aident-elles ? Elles n'ont servi qu'une fois, et le vote a encore été « personne », 5 s après leur début.

Pistes, à ne pas coder avant : montrer sur chaque visage qui l'accuse, ou pouvoir changer son vote jusqu'à la fin de la réunion.

## Prochaines étapes du jeu

- **D'abord : rejouer une soirée, et regarder si la réunion se comprend.** Les corrections sont faites (voir [historique.md](historique.md)), mais un seul humain les a essayées, avec des bots : voir « Le nouveau vote, en cours d'analyse » plus haut. À lire ensuite avec `npm run stats` et le tableau de bord :
  - moins de deux humains sur dix qui ne votent pas ;
  - aucune alerte dans la seconde qui suit une attaque ;
  - des humains sains qui signalent un corps, et moins de sept parties sur douze sans réunion ;
  - la ligne « L'écran de … est agrandi » dans le journal : si elle apparaît, le zoom n'est pas bloqué partout.

  Commencer la soirée en Classique : la Contamination n'a ni corps ni alerte, et le tableau des habitudes mélange les deux modes.
- **À essayer sur un vrai iPhone** : pincer et toucher deux fois, sur le frigo puis en réunion. Chrome ne sait pas imiter ces gestes de Safari.
- **Le fantôme, à occuper.** Moins pressé qu'on ne pensait : à la première soirée, six humains éliminés sur neuf ont continué leurs missions. Dans la première partie jouée sur la vraie télé, un humain et huit bots, l'humain a été éliminé au bout de 41 s sur 160. Il s'est promené ensuite sans commencer aucune des quatre missions qui lui restaient, alors qu'elles comptent encore. À vérifier : l'a-t-il su ? Piste : le dire en grand au moment de l'élimination, et garder la flèche vers la mission suivante.
- **L'écran TV, à regarder en famille.** Il a servi à la première soirée, mais les journaux n'en disent rien. À demander : se lit-il depuis le canapé, les phrases affichées aident-elles ou coupent-elles la conversation, le film est-il trop long (35 s, plus les ralentis et les pauses) ?
- **La manette, à essayer sur la vraie télé.** Le salon n'a été piloté qu'avec une fausse manette et un clavier, dans Chrome. À vérifier avec le Chromium d'un ordinateur sans bureau : la page s'affiche-t-elle en plein écran, la manette répond-elle, le son sort-il sans toucher à rien ?
- **Ensuite, si la soirée est bonne** : une caméra du frigo qui montre une pièce de temps en temps, et des indices à la télé. Les deux changent l'équilibre, puisque les moisis les voient aussi.
- **L'interface en dessins, à essayer avec un enfant de 6 ans.** Elle n'a été vue que par nous. À regarder sans rien lui expliquer : trouve-t-il les deux boutons, suit-il la flèche, comprend-il chaque mini-jeu avec la seule main qui montre, se sert-il des dessins en réunion ?
- **La règle « sans témoin », à comparer sur de vraies parties** : jouer plusieurs soirées de chaque façon, puis lire `npm run stats`, qui les compte à part. Entre bots, elle ne change presque rien (voir plus haut), parce qu'ils attaquent déjà rarement devant quelqu'un.
- **Les sons de la télé, à essayer en jouant** : ils ont été choisis sur une page d'écoute, pas pendant une partie. Quoi écouter, et comment les changer : [sons.md](sons.md). Ensuite, peut-être une voix pour ceux qui ne lisent pas encore.
- **Le mode Contamination, à essayer entre humains** : voir plus bas.
- Jouer les réunions à plusieurs humains : cinq phrases, 2 s d'intervalle et 75 s sont des choix, pas des mesures. Le silence de 2,5 s que laissent les bots après chaque phrase (`READ_MS` dans `bots/meeting.js`) aussi : suffit-il à un enfant, est-il trop long pour un fantôme qui regarde ? À voir aussi : sur un petit téléphone (360 × 640), pendant qu'on choisit une pièce, il faut faire défiler la page pour atteindre les boutons de vote.
- Les passages secrets du moisi, et avec eux le troisième sabotage, le bac coincé : voir [sabotages.md](sabotages.md).
- Jouer les sabotages à plusieurs humains : le mini-jeu, les délais et les alarmes n'ont été essayés qu'avec des bots.

## Le salon

Depuis le 26 décembre 2026, le premier joueur prépare la partie, les autres se disent prêts et chacun peut changer de personnage. À regarder à la prochaine soirée : touche-t-on « Prêt » sans qu'on le demande, et un téléphone oublié bloque-t-il le départ ? Rien ne permet de lancer sans attendre quelqu'un, à part qu'il quitte la page.

Idées pour la suite, de la plus utile à la moins utile :

- **Attendre aussi ceux qui sont encore sur la page d'entrée.** Tant qu'ils n'ont pas choisi leur personnage, le jeu ne les compte pas : la partie peut commencer sans eux.
- **Montrer combien il y aura de moisis.** Passer de 7 à 8 joueurs en ajoute un, et l'équilibre change beaucoup (voir plus haut). Celui qui choisit le nombre de bots ne le sait pas.
- **Expliquer le mode choisi, en dessins.** Sur le téléphone, la phrase qui l'explique n'existe que pour les lecteurs d'écran. Seule la télé l'affiche.
- **Retenir son personnage d'une soirée à l'autre**, comme le pseudo. Aujourd'hui, la page d'entrée en propose un au hasard.
- **Corriger son pseudo sans sortir**, au même endroit que le personnage. Il faut aujourd'hui recharger la page, et l'on perd sa place de premier.
- **Donner sa toque à quelqu'un d'autre**, si le premier arrivé est un enfant ou pose son téléphone.
- **Un QR code sur le téléphone du premier joueur**, pour faire entrer les autres quand il n'y a pas de télé.

## Le mode Contamination

Il est dans le jeu depuis le 26 décembre 2026, avec les règles du [README](../README.md#le-mode-contamination). **Une seule partie avec un humain**, seul avec 8 bots, le jour même : une fois converti, il a cherché à contaminer, ce que les règles ne permettaient pas. Elles le permettent depuis, toutes les 25 s. Tous les chiffres qui suivent viennent de parties entre bots.

| | 4 joueurs | 5 | 6 | 7 | 8 | 10 |
|---|---|---|---|---|---|---|
| Moisis gagnants | 31 % | 35 % | 46 % | 55 % | 59 % | 71 % |
| Contaminations par partie | 1,5 | 2,4 | 3,4 | 4,3 | 5,5 | 7,4 |
| dont par un converti | 0,1 | 0,4 | 0,7 | 1,2 | 1,7 | 2,7 |
| dont devenus moisis | 0,3 | 0,7 | 1,2 | 1,7 | 2,3 | 3,2 |
| Votes qui congèlent la souche | 20 % | 16 % | 10 % | 8 % | 7 % | 6 % |
| Durée d'une réunion | 33 s | 37 s | 41 s | 46 s | 50 s | 58 s |
| Durée médiane d'une partie | 6 min 44 | 7 min 04 | 7 min 22 | 7 min 39 | 7 min 55 | 8 min 28 |

300 parties par case (`npm run bench -- 4,5,6,7,8,10 --mode=contamination --rounds=300`), soit une marge de 5 à 6 points sur les victoires. Laisser les convertis contaminer n'avait presque rien changé, à la marge près : c'est le rythme des bots qui a déplacé ces chiffres.

- **Trop dur pour la souche à 4 et 5, à peu près équilibré de 6 à 8, trop facile à 10.** Avant que les bots prennent le rythme des joueurs, les moisis gagnaient 24, 27, 45, 51, 49 et 59 % des parties : le frigo est maintenant moins souvent froid au matin. Leviers, tous dans `shared/rules.js` : `CONTACT_MS`, `SPREAD_COOLDOWN_MS`, `TURNED_COOLDOWN_MS`, `LEARN_MS`, `NIGHTS`, `COLD_SHARE`. À décider après des parties entre humains.
- **L'équilibre dépend beaucoup de ce que retiennent les joueurs.** Les bots oublient un contact sur trois environ, se taisent quatre fois sur dix et mentent souvent quand ils sont moisis. Ce sont des suppositions.
- **Un contaminé sait qu'il va changer de camp.** Un humain pourrait commencer à aider les moisis avant l'heure, en se taisant ou en accusant quelqu'un d'autre. Les bots ne le font pas. À observer en premier.
- **Les bots raisonnent comme si seule la souche contaminait.** Des humains comprendront peut-être que les contaminations tardives ne la désignent plus, ou au contraire s'y perdront.
- **La foule protège la souche**, alors que le moisi du mode Classique cherche les joueurs isolés.
- **Pistes écartées par la maquette** : remplacer simplement « éliminer » par « contaminer » (les moisis gagnent presque toujours), et se faire soigner par un autre joueur sans limite (ils gagnent moins de 20 % des parties).
- **À regarder pendant une vraie partie** : comprend-on sans lire qu'on est contaminé, puis qu'on a changé de camp ? S'ennuie-t-on pendant une nuit au congélateur ? Quatre nuits, est-ce trop long pour un enfant ? Se penche-t-on sur l'écran du voisin quand le petit moisi apparaît ?

## Outils

- `npm run bench` compare des bots avant et après un réglage, `npm run stats` fait le bilan des parties enregistrées. Il reste à jouer avec des humains, puis à régler les bots sur ce qu'on mesure : durée des missions, délais, moment du vote.
- **Réunir les parties de tous les ordinateurs.** Décidé le 27 décembre 2026 : elles restent pour le moment là où l'on a joué. Piste pour plus tard : un espace privé chez Cloudflare R2, où chaque ordinateur copierait ses parties finies. Les fichiers sont prêts pour cela : noms uniques, sans pseudo, et plus jamais modifiés une fois compressés. Il suffirait de copier les `.jsonl.gz`, sans `machine.txt`, propre à chaque ordinateur. Un dépôt git a été écarté.
- **Si le jeu est distribué un jour**, ne rien envoyer sans un accord explicite, et celui des parents : on joue dès 6 ans. Même un numéro tiré au hasard suit un téléphone d'une partie à l'autre.
