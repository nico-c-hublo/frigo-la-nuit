# Maquette des animations

Les trois façons d'animer les personnages, côte à côte, et le mode contamination. « Chacun sa démarche » a été choisi pour le jeu le 26 décembre 2026 ; les deux autres restent là pour des variantes.

La maquette se sert des fichiers du jeu, dans `public/characters/` : ce qu'on y change se voit aux deux endroits. Rien d'ici n'est servi par le jeu.

- `./build.sh` assemble la maquette dans `dist/`. Puis : `python3 -m http.server 4173 --directory dist`.
- `contamination.js` : contaminer, l'apprendre, changer de camp, passer la nuit au congélateur, dans les trois styles, d'après les règles à l'essai de `docs/ameliorations.md`. `props.js` dessine le congélateur, la glace, le petit moisi, le poisson.
- `styles.js` réunit les styles du jeu et la contamination, avec l'ancienne animation pour comparer.
- `planches.html` : les animations image par image, pour les contrôler (`walk('demarche')`, `falls('demarche')`, `bins('papier')` dans la console).
