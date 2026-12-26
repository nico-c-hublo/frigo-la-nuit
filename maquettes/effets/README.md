# Page des effets visuels

Le vrai écran de télé et le vrai téléphone, côte à côte, avec un bouton par effet. « Voir une partie en 100 secondes » enchaîne tout. En bas, un formulaire pour dire quoi garder.

La page se sert des fichiers du jeu : ce qu'on change dans `public/effects/` ou `public/sounds/` s'y voit après un nouvel assemblage. Seul le réseau est remplacé, par `net.js`.

- `node build.js` assemble la page dans `dist/`. Puis : `python3 -m http.server 4173 --directory dist`.
- **Changer la force, ou couper un effet** : `public/effects/chosen.js`, puis relancer le serveur du jeu.
- **Ajouter un bouton** : `effets.js` pour la page, `scenes.js` pour ce qu'il déclenche.
