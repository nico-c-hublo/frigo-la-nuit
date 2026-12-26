// The Kenney files behind each moment (kenney.nl, CC0): [file, when in seconds, speed, volume].
const quickening = [0, 0.42, 0.81, 1.18, 1.53, 1.84, 2.13, 2.4, 2.64, 2.85, 3.04, 3.2];

export const KENNEY = {
  porte: [['twoTone1', 0], ['twoTone1', 1.1]],
  lumiere: [['lowDown', 0]],
  corps: [['jingles_HIT15', 0]],
  minuteur: [['impactBell_heavy_001', 0, 1.6], ['impactBell_heavy_001', 0.25, 1.6], ['impactBell_heavy_001', 0.5, 1.6]],
  vote: [['pluck_001', 0]],
  poubelle: [['doorClose_3', 0.7], ['metalPot1', 0.7]],
  moisi: [['jingles_STEEL10', 0]],
  sain: [['jingles_PIZZA07', 0]],
  personne: [['question_003', 0]],
  sauve: [['jingles_STEEL02', 0]],
  perdu: [['jingles_SAX01', 0]],
  repare: [['doorClose_3', 0], ['confirmation_002', 0.3]],
  presse: quickening.map((at, i) => ['tick_004', at, i % 2 ? 0.8 : 1]),
  tictac: Array.from({ length: 10 }, (_, i) => ['tick_001', i / 2, i % 2 ? 0.75 : 1, 1.2]),
  debut: [['doorOpen_2', 0, 1, 0.6], ['jingles_PIZZA15', 0.7]],
  film: [['chop', 0.27], ['chop', 0.42, 0.9], ['chop', 0.57, 0.8]],
  arrivee: [['maximize_006', 0]],
  ambiance: [['spaceEngineLow_000', 0, 0.7, 0.35]],
};
