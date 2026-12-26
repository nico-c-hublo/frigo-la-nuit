// What the page says of each moment, in order. `son`: recordings to go and listen to on LaSonothèque.
export const MOMENTS = [
  { id: 'porte', title: 'Porte ouverte', aim: 'Faire lever les yeux.', son: [[1158, 'Porte de réfrigérateur']] },
  { id: 'lumiere', title: 'Lumière coupée', aim: 'Une alarme qu’on distingue de la porte sans regarder.', son: [[2039, 'Ampoule qui éclate'], [2143, 'Ampoule qui clignote']] },
  { id: 'corps', title: 'Corps signalé', aim: 'La mauvaise nouvelle.', son: [[1483, 'Gong, fort'], [2452, 'Chute de corps']] },
  { id: 'minuteur', title: 'Minuteur', aim: 'La convocation.', son: [[56, 'Minuteur mécanique de four'], [1631, 'Clochette de micro-onde']] },
  { id: 'vote', title: 'Un vote tombe', aim: 'Le suspense : la note monte à chaque vote.', times: 5, every: 0.6, son: [[2123, 'Glaçons dans un verre']] },
  { id: 'poubelle', title: 'La poubelle', aim: 'Quelqu’un sort.', son: [[1266, 'Poubelle à pied métallique'], [2401, 'Roulement de tambour']] },
  { id: 'moisi', title: 'C’était un moisi', aim: 'Bien joué.', son: [[19, 'Applaudissements']] },
  { id: 'sain', title: 'C’était un aliment sain', aim: 'Raté.', son: [[433, 'Batterie de blague']] },
  { id: 'personne', title: 'Personne ne sort', aim: 'Un petit vide.', son: [] },
  { id: 'sauve', title: 'Frigo sauvé', aim: 'L’air de victoire.', son: [[2079, 'Chimes « rêve »']] },
  { id: 'perdu', title: 'Le moisi gagne', aim: 'L’air de défaite.', son: [] },
  { id: 'repare', title: 'Réparation finie', aim: 'Rassurer.', son: [[446, 'Fermeture de congélateur']] },
  { id: 'presse', title: 'Une mission va être perdue', aim: 'Presser, de plus en plus vite.', son: [[82, 'Tic-tac de minuteur']] },
  { id: 'tictac', title: 'Fin du vote', aim: 'Les cinq dernières secondes.', son: [[2816, 'Tic-tac mécanique']] },
  { id: 'debut', title: 'La partie commence', aim: '« Regardez vos téléphones, sans les montrer. »', son: [[1158, 'Porte de réfrigérateur']] },
  { id: 'film', title: 'Le film : une élimination', aim: 'Trois bouchées, comme dans l’animation.', son: [[1594, 'Carotte crue croquée'], [1598, 'Carotte crue coupée']] },
  { id: 'arrivee', title: 'Un joueur arrive', aim: 'Le QR code a marché.', son: [[1074, 'Bulles qui éclatent']] },
  { id: 'ambiance', title: 'Le ronron du frigo', aim: 'En fond, et il se tait quand la lumière est coupée.', lasts: 5, son: [[1157, 'Réfrigérateur']] },
];
export const FAMILIES = { calcule: 'Calculé', kenney: 'Kenney', son: 'Enregistré' };
