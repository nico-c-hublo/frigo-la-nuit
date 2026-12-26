# Les sons

Le jeu est muet : aucun son, aucune vibration, ni sur les téléphones ni sur la télé. Ce document prépare une session consacrée au sujet. **Rien n'est décidé ni codé.**

## Pourquoi

Sur la télé, l'alarme et le début d'une réunion ne se voient que si l'on regarde l'écran. Or, pendant la partie, chacun regarde son téléphone. Le son est ce qui ferait lever les yeux.

## Le piège : un son trahit

Dans un salon, tout le monde entend tout. Un téléphone qui fait un bruit d'attaque désigne le moisi, et celui qui reste muet pendant une mission désigne celui qui fait semblant.

- **La télé** ne joue que ce que tout le monde sait déjà : ce qui est dans `overview()`, comme pour l'image. Jamais une élimination, une mission finie ou une réparation en cours.
- **Les téléphones** se taisent quand une télé est branchée. Ils le savent déjà : c'est `tv`, dans le message `roster`.
- **À distance**, sans télé, un téléphone pourrait jouer des sons privés. C'est un autre sujet, à garder pour après.

## Ce qui manque, par ordre d'utilité

| Moment | Où | Ce que le son doit faire | Branchement |
|---|---|---|---|
| Porte ouverte, lumière coupée | télé | Faire lever les yeux. Deux alarmes qu'on distingue sans regarder. | `overview.sabotage` apparaît, dans `refresh` de `public/tv.js` |
| Corps signalé, minuteur | télé | Arrêter tout le monde. Deux sons différents : la mauvaise nouvelle et la convocation. | la phase devient `meeting`, dans `changePhase` ; `meeting.body` dit lequel |
| Votes révélés un par un | télé | Le suspense : un petit son par vote. | `showVote` dans `public/tv/meeting.js` |
| Verdict | télé | La poubelle, puis moisi ou aliment sain. Un troisième si personne ne sort. | `showVerdict` dans `public/tv.js` |
| Fin de partie | télé | Deux airs courts : frigo sauvé, moisi gagnant. | la phase devient `over`, dans `changePhase` |
| Réparation finie | télé | Rassurer. | `overview.sabotage` disparaît, sauf si une réunion commence |
| Porte ouverte, dernières secondes | télé | Presser : une mission va être perdue. | `warmsAt`, dans `tick` |
| Dernières secondes du vote | télé | Presser ceux qui n'ont pas voté. | `endsAt`, dans `tick` |
| Début de partie | télé | « Regardez vos téléphones, sans les montrer. » | la phase passe de `lobby` à `play` |
| Film | télé | Souligner les éliminations. Plus rien n'est secret. | `onTell` et `onHalt` dans `public/tv.js` |
| Arrivée d'un joueur | télé | Confirmer que le QR code a marché. | `roster` |
| Ambiance | télé | Le ronron du frigo, qui s'arrête quand la lumière est coupée. À essayer : il peut vite lasser. | en continu pendant `play` |

Les quatre premières lignes suffiraient pour une première soirée.

## Contraintes techniques

- **Un navigateur refuse de jouer un son tant que personne n'a touché la page.** Essayé dans Chrome sur `/tv` : bloqué au chargement, débloqué par un clic sur « Plein écran ». Il faut donc demander ce clic, et montrer que le son est coupé tant qu'il n'a pas eu lieu. Attention : la page se recharge seule quand le serveur est mis à jour, et le blocage peut revenir.
- **La vibration ne marche pas sur iPhone** : Safari ne la propose pas, d'après [Can I Use](https://caniuse.com/mdn-api_navigator_vibrate). Elle ne peut être qu'un bonus.
- **Sur iPhone, l'interrupteur silencieux couperait aussi les sons du jeu**, d'après un [commentaire sur le suivi de WebKit](https://bugs.webkit.org/show_bug.cgi?id=237322). À vérifier sur un vrai téléphone.
- **Le serveur ne sert pas encore de fichiers audio** : il faudrait ajouter leur extension à `TYPES`, dans `server.js`.
- **La télé peut se brancher en cours de partie.** Elle ne doit pas rejouer d'un coup ce qui s'est passé avant.

## À décider

1. **Fabriqués ou enregistrés ?** Des sons calculés par le navigateur (Web Audio) ne pèsent rien, ne posent aucune question de droits et se règlent dans le code, mais sonnent vite « électronique ». Des enregistrements sont plus savoureux : claquement de porte, ronron, bocal. Il faut alors noter leur licence.
2. **Le ton** : comique, comme les dessins, ou inquiétant, comme la nuit ?
3. **Une voix** pour annoncer les réunions, ou seulement des bruits ?
4. **Le réglage** : un bouton muet sur la page de la télé, ou seulement le volume de la télé ?

## Comment vérifier

- Une page d'essai qui joue chaque son d'un clic, pour choisir à l'oreille avant de brancher quoi que ce soit.
- Un test qui vérifie qu'aucun son de la télé ne dépend d'autre chose que de `overview()` et du film.
- Une partie de bots (`npm run bots -- 7 --auto`) en tournant le dos à l'écran : doit-on deviner ce qui se passe ?
