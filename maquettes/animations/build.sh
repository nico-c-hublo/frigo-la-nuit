#!/bin/sh
# Assemble la maquette dans dist/ : la page, plus la carte, le décor et les dessins du jeu.
cd "$(dirname "$0")" || exit 1
root=../..
mkdir -p dist && rm -rf dist/* && mkdir -p dist/shared dist/scenery dist/sprites dist/characters
cp *.html *.css *.js dist/
cp $root/shared/map.js $root/shared/movement.js $root/shared/vision.js $root/shared/rules.js dist/shared/
cp $root/public/scenery/*.js dist/scenery/
cp $root/public/scenery.js dist/
cp -R $root/public/characters/ dist/characters/
cp $root/public/sprites/*.svg dist/sprites/
sed -i '' "s#'/shared/#'./shared/#" dist/scenery.js
sed -i '' "s#'/shared/#'../shared/#" dist/scenery/*.js dist/characters/*.js
sed -i '' "s#'/shared/#'../../shared/#" dist/characters/contamination/*.js
