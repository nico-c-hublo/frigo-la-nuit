// How the film of a round unrolls: fast, slower around each attack, and with a halt at each meeting. No drawing
// here, and nothing of the page.
const LASTS_MS = 35_000; // slow motion and halts aside
const SLOWEST = 3; // times faster than the round
const FASTEST = 16;
export const NEAR_KILL = { before: 1600, after: 1100, speed: 1.3 }; // in the time of the round
const HALT_MS = 3200;
const JUMP = 60; // farther than this between two pictures, someone was moved, not walking

/** `film` comes from the server, see film.js. */
export function createReel({ step, frames, events }) {
  const end = Math.max(0, frames.length - 1) * step;
  const cruise = Math.min(FASTEST, Math.max(SLOWEST, end / LASTS_MS));
  const timeOf = ({ n }) => Math.min(end, n * step);
  const kills = events.filter((event) => event.kind === 'kill');
  let at = 0;
  let next = 0; // index of the first event not told yet
  let halt = 0; // ms left before going on

  const killNear = () => kills.find((kill) => at >= timeOf(kill) - NEAR_KILL.before && at < timeOf(kill) + NEAR_KILL.after) ?? null;

  /** The bodies lying there: a meeting clears them. */
  function bodies() {
    let lying = [];
    for (const event of events) {
      if (timeOf(event) > at) break;
      if (event.kind === 'kill') lying.push(event);
      else if (event.kind === 'report' || event.kind === 'bell') lying = [];
    }
    return lying.map(({ target, x, y }) => ({ id: target, x, y }));
  }

  return {
    /** Lets `ms` of the room's time go by. Returns the events reached, in order: at most one meeting at a time. */
    advance(ms) {
      if (halt > 0) {
        halt -= ms;
        return [];
      }
      at = Math.min(end, at + ms * (killNear() ? NEAR_KILL.speed : cruise));
      const told = [];
      while (next < events.length && timeOf(events[next]) <= at) {
        const event = events[next++];
        told.push(event);
        if (event.kind !== 'report' && event.kind !== 'bell') continue;
        // What was decided belongs to it.
        while (events[next]?.kind === 'verdict') told.push(events[next++]);
        at = timeOf(event);
        halt = HALT_MS;
        break;
      }
      return told;
    },
    get isOver() {
      return halt <= 0 && at >= end && next >= events.length;
    },
    get isHalted() {
      return halt > 0;
    },
    get share() {
      return end ? at / end : 1;
    },
    killNear,
    bodies,
    /** {sabotage, players}: between two pictures, everyone walks straight. */
    state() {
      const i = Math.min(frames.length - 1, Math.floor(at / step));
      if (i < 0) return { sabotage: null, players: [] };
      const [sabotage, now] = frames[i];
      const then = new Map((frames[i + 1]?.[1] ?? []).map((p) => [p[0], p]));
      const part = at / step - i;
      const players = now.map(([id, x, y, facing, moving, look, ice]) => {
        const later = then.get(id);
        const walks = later && Math.hypot(later[1] - x, later[2] - y) < JUMP;
        return {
          id,
          x: walks ? x + (later[1] - x) * part : x,
          y: walks ? y + (later[2] - y) * part : y,
          facing,
          moving: Boolean(moving),
          look,
          ice: Boolean(ice),
        };
      });
      return { sabotage, players };
    },
  };
}
