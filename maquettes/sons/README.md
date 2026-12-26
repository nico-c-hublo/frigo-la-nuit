# Page d'écoute des sons

Pour chaque moment du jeu, un son calculé et un son de Kenney, à écouter et à comparer, et des liens vers de vrais enregistrements. « Écouter une partie » enchaîne tout.

La page se sert des fichiers du jeu, dans `public/sounds/` : ce qu'on y change s'entend aux deux endroits. Elle marque « en jeu » les sons de `public/sounds/chosen.js`.

- `node build.js` assemble la page dans `dist/`. Puis : `python3 -m http.server 4173 --directory dist`.
- **Changer un choix** : une ligne dans `public/sounds/chosen.js`, puis relancer le serveur.
- **Garder un enregistrement** (« Enregistré ») : le télécharger à la main, l'ajouter à `public/sounds/`, et une ligne dans `public/sounds/cues.js`. Licences et numéros : `docs/sons.md`.
