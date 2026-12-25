// What the healthy have to do to bring the fridge back to 4 °C, and where.
import { DECOR } from './map.js';

// `stops` are the objects to go to, in order. Most tasks have one; the ice is carried to a second.
export const TASKS = {
  thermostat: { title: 'Régler le thermostat', stops: [{ at: 'thermostat', room: 'plafonnier', verb: 'Régler' }] },
  givre: { title: 'Dégivrer la grille', stops: [{ at: 'grille', room: 'congelateur', verb: 'Dégivrer' }] },
  bocaux: { title: 'Refermer les bocaux', stops: [{ at: 'bocaux', room: 'condiments', verb: 'Refermer' }] },
  ventilateur: { title: 'Relancer le ventilateur', stops: [{ at: 'ventilateur', room: 'ventilateur', verb: 'Relancer' }] },
  perimes: { title: 'Trier les périmés', stops: [{ at: 'perimes', room: 'etagere', verb: 'Trier' }] },
  joint: { title: 'Recoller le joint', stops: [{ at: 'joint', room: 'bouteilles', verb: 'Recoller' }] },
  ecoulement: { title: 'Déboucher l’écoulement', stops: [{ at: 'ecoulement', room: 'bac', verb: 'Déboucher' }] },
  glacons: {
    title: 'Livrer des glaçons',
    stops: [
      { at: 'glacons', room: 'congelateur', verb: 'Prendre' },
      { at: 'moteur', room: 'moteur', verb: 'Déposer' },
    ],
  },
};
export const ICE = 'glacons';

for (const { stops } of Object.values(TASKS)) {
  for (const stop of stops) {
    const d = DECOR.find((item) => item.sprite === stop.at);
    stop.x = d.x + d.w / 2; // the middle of its base, where it touches the floor
    stop.y = d.y + d.h - (d.flat ? d.h : d.solid) / 2;
    stop.top = d.y;
  }
}

/** Where to go now for this task. `carrying`: the ice is already in our hands. */
export const stopOf = (id, carrying) => TASKS[id].stops[id === ICE && carrying ? 1 : 0];
