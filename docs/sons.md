# Les sons

La télé joue des sons depuis le 26 décembre 2026. Les téléphones restent muets. **Rien n'a encore été entendu pendant une partie entre humains** : les choix sont faits pour être ajustés.

## Pourquoi

Pendant la partie, chacun regarde son téléphone. Le son est ce qui fait lever les yeux vers la télé.

## Le piège : un son trahit

Dans un salon, tout le monde entend tout. Un téléphone qui fait un bruit d'attaque désigne le moisi, et celui qui reste muet pendant une mission désigne celui qui fait semblant.

- **La télé** ne joue que ce que tout le monde sait déjà. `public/tv/ears.js` ne connaît que les messages envoyés à la télé, et un test vérifie qu'une élimination ne s'entend pas. Les bruits de la cuisine sont tirés au sort par la télé : ils ne répondent à rien de ce qui se passe dans la partie.
- **Les téléphones** se taisent. À distance, sans télé, ils pourraient jouer des sons privés : c'est un autre sujet, à garder pour après.

## Ce qu'on entend

| Moment | Son | Quand |
|---|---|---|
| Porte ouverte | Kenney | l'alarme apparaît |
| Lumière coupée | Kenney | l'alarme apparaît, et le ronron s'arrête |
| Corps signalé, minuteur | Kenney | la réunion s'ouvre |
| Un vote tombe | calculé | à chaque vote révélé, un ton plus haut |
| La poubelle | calculé | le choc tombe quand l'aliment touche le fond, 2,25 s après l'annonce |
| Moisi, aliment sain | calculé | une seconde après la poubelle |
| Personne ne sort | calculé | à l'annonce |
| Frigo sauvé, moisi gagnant | calculé | à la fin de la partie |
| Réparation finie | calculé | l'alarme disparaît, sauf si une réunion commence |
| Une mission va être perdue | calculé | 3,4 s avant ; coupé si la porte est refermée |
| Fin du vote | calculé | 5 s avant ; coupé si tout le monde a voté |
| La partie commence | calculé | en quittant le salon |
| Le film : une élimination, une contamination | calculé | à chacune, dans le film |
| Un joueur arrive | calculé | quand un nouveau nom apparaît |
| Le ronron du frigo | Kenney | en boucle pendant la partie, hors réunions |
| La cuisine vit : moteur, chocs, robinet, bouilloire, porte qui grince | calculé | de temps en temps pendant la partie, au hasard |

Le mode Contamination n'a pas de son à lui. La porte du congélateur reprend le choc de la poubelle, 1,95 s après l'annonce, et la fin d'une nuit le tic-tac de la fin du vote. **Une contamination ne s'entend pas** : elle dirait à toute la pièce que la souche vient d'agir. Ces reprises n'ont pas été choisies à l'oreille.

Les neuf bruits de la cuisine n'existent qu'en version calculée, choisie le 26 décembre 2026. Ils ont chacun leur image, dans `public/effects/idles.js`, et ne se répètent pas : dans chaque famille, tout passe une fois avant de recommencer, et la hauteur change un peu à chaque fois. Ils se coupent dès qu'il se passe quelque chose. On les écoute sur la page des effets, `maquettes/effets/`, pas sur la page d'écoute.

Une télé branchée en cours de partie ne rejoue pas ce qu'elle a manqué. Elle reprend seulement le ronron.

## Changer un son

1. **Choisir à l'oreille** sur la page d'écoute, `maquettes/sons/` : `node maquettes/sons/build.js`, puis `python3 -m http.server 4173 --directory maquettes/sons/dist`.
2. **Reporter le choix** dans `public/sounds/chosen.js`, une ligne par moment : `calcule` ou `kenney`.
3. **Relancer le serveur.**

| Quoi | Où |
|---|---|
| Le son joué à chaque moment | `public/sounds/chosen.js` |
| Les fichiers de Kenney derrière chaque moment, leur vitesse et leur volume | `public/sounds/cues.js` |
| Les sons calculés | `public/sounds/synth.js` |
| Les bruits de la cuisine | `public/sounds/kitchen.js`, durées dans `public/effects/timing.js` |
| Le volume des sons calculés, la boucle du ronron | `public/sounds/player.js` |
| Quand un son part, et quand il s'arrête | `public/tv/ears.js` |

## Contraintes techniques

- **Un navigateur refuse de jouer un son tant que personne n'a touché la page.** Un bouton jaune « Activer le son » reste affiché jusque-là ; n'importe quel clic ou touche suffit. La page se recharge seule quand le serveur est mis à jour : le bouton peut alors revenir.
- **Couper le son** : le bouton, ou la touche M. L'ordinateur s'en souvient.
- **La vibration ne marche pas sur iPhone** : Safari ne la propose pas, d'après [Can I Use](https://caniuse.com/mdn-api_navigator_vibrate). Elle ne peut être qu'un bonus.
- **Sur iPhone, l'interrupteur silencieux couperait aussi les sons du jeu**, d'après un [commentaire sur le suivi de WebKit](https://bugs.webkit.org/show_bug.cgi?id=237322). Piste : `navigator.audioSession.type = "playback"`, que seul Safari propose. À vérifier sur un vrai téléphone, si un jour ils jouent des sons.

## Où trouver des sons

Le dépôt est public : y ranger un son, c'est le redistribuer. Il faut donc une licence qui le permette, et « gratuit » ne suffit pas. Vérifié le 26 décembre 2026.

| Banque | Licence | Pour ce jeu |
|---|---|---|
| [LaSonothèque](https://lasonotheque.org/licences.html) | CC0 pour les sons marqués « Gratuit et Libre de droits » | **Les vrais bruits de cuisine** : porte de frigo, ampoule qui éclate, poubelle à pied, carotte croquée. |
| [Kenney](https://kenney.nl/support) | CC0 | **Les airs courts** : 17 mélodies sur 5 instruments. Bruits d'interface et chocs. Les voix sont en anglais. |
| [Freesound](https://freesound.org/help/faq/) | Au choix de chaque auteur : filtrer sur « Creative Commons 0 » | En dépannage. Il faut un compte. |
| Pixabay, Mixkit, Sonniss | Usage gratuit, mais pas de fichier redistribué tel quel. Lu dans des résumés, pas dans les licences elles-mêmes. | À éviter dans un dépôt public. |

- **Ces sites refusent les robots.** LaSonothèque demande aux assistants IA de ne pas télécharger ses sons ([ai.txt](https://lasonotheque.org/ai.txt)), Freesound leur ferme sa recherche, Kenney son site. Les télécharger à la main. Sur LaSonothèque, un compte gratuit donne tous ses favoris en un seul zip.
- **Les sons de Kenney du jeu** viennent de copies sur GitHub ([1](https://github.com/zuujis-cc0/opengameart-kenney-sound-effect), [2](https://github.com/mge372585-png/kenney-audio-packs)), avec leurs fichiers de licence CC0. Ils ont été mis au même volume et convertis en MP3.

Enregistrements repérés sur LaSonothèque, tous CC0 d'après leur fiche. Aucun n'est dans le jeu. L'adresse est `https://lasonotheque.org/s1158.html`, avec le numéro voulu.

| Moment | Numéros |
|---|---|
| Porte ouverte, début de partie | 1158 |
| Lumière coupée | 2039, 2143 |
| Corps signalé | 1483, 2452 |
| Minuteur | 0056, 1631 |
| Votes | 2123 |
| Poubelle | 1266, 2401 |
| Verdict | 0019, 0433 |
| Frigo sauvé | 2079 |
| Réparation finie | 0446 |
| Dernières secondes | 0082, 2816 |
| Film | 1594, 1598 |
| Arrivée d'un joueur | 1074 |
| Ambiance | 1157 |

## À écouter pendant une partie

- Sait-on, sans lever les yeux, si c'est la porte ou la lumière ? Un corps ou le minuteur ?
- Le ronron lasse-t-il ? Remarque-t-on quand il s'arrête ?
- Peut-on encore se parler pendant une réunion ?
- **Une voix** manque-t-elle, pour dire « Réunion ! » à ceux qui ne lisent pas encore ? Elle pourrait être enregistrée en famille.
