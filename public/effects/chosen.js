// Which effects the game plays, and how strong. Each one can be turned off alone: the game then does without, as before.
export const CHOSEN = {
  // On the TV
  life: true, // while a round is on, the kitchen lives by itself, now and then: see idles.js
  peeps: true, // someone looks out of the fridge
  motor: true, // it coughs, has the hiccups, stalls
  knocks: true, // something falls against the door, someone knocks, everything comes down
  around: true, // the tap drips, the kettle whistles, a star falls
  cat: true, // asleep on the fridge, and startled like everybody else
  marks: true, // snow for the cold, mould for the losses, as told at the last meeting
  puffs: true, // a flake for each finished task, real or pretended, some time after: see `breathe` in server.js
  // On both
  light: true, // the bulb flickers, then bursts
  door: true, // thrown open, slammed shut
  meeting: true, // a splash before each meeting
  verdict: true, // the answer comes after the bin, not before
  ending: true, // the day breaks, or everything turns mouldy
  // On the phones
  task: true,
  bitten: true, // the screen of the victim is eaten
  witness: true,
  buzz: true, // where the phone can: not on an iPhone
};

export const LEVELS = { soft: 0.55, normal: 1, strong: 1.5 };
export const strength = { of: LEVELS.soft }; // shakes, flashes and the number of bits
