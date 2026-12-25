// What someone remembers since the last meeting, from what they saw themselves, to say it quickly at
// the next one. It stays with them: the server never hears of it.
import { nearestRoom } from './map.js';

export function createMemory() {
  let rooms = []; // where I have been, the latest first
  const met = new Map(); // player id -> room where I last saw them, the latest one last
  const bodies = new Map(); // character -> room
  const attackers = new Set(); // seen with my own eyes: not forgotten until the next round

  return {
    forget({ everything = false } = {}) {
      rooms = [];
      met.clear();
      bodies.clear();
      if (everything) attackers.clear();
    },
    /** `me` is {x, y}, `others` {id, x, y, attacking}, `lying` the bodies in sight {character, x, y}. */
    look({ me, others, lying }) {
      const here = nearestRoom(me);
      if (rooms[0] !== here) rooms = [here, ...rooms.filter((room) => room !== here)];
      for (const other of others) {
        met.delete(other.id);
        met.set(other.id, nearestRoom(other));
        if (other.attacking) attackers.add(other.id);
      }
      for (const body of lying) bodies.set(body.character, nearestRoom(body));
    },
    get rooms() {
      return rooms;
    },
    /** Ids, the latest one first. */
    get met() {
      return [...met.keys()].reverse();
    },
    get attackers() {
      return [...attackers];
    },
    roomOf: (id) => met.get(id),
    bodyRoom: (character) => bodies.get(character),
  };
}
