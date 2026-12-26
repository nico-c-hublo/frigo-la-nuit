// The modes one can choose in the lobby. Their rules are in modes/, on the server's side; here is what the pages and
// the bots need to know of them. `isSilent`: nobody can see an attack. `isTimed`: the egg timer calls the meetings by
// itself, and nobody else can.
export const MODES = {
  classic: { title: 'Classique', told: 'Les moisis éliminent, le vote met à la poubelle.' },
  contamination: { title: 'Contamination', told: 'Une souche contamine de près, le vote met au congélateur pour une nuit.', isSilent: true, isTimed: true },
};
