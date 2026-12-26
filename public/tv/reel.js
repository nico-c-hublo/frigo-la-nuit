// How the film of a round unrolls: fast, slower around each attack or contamination, and with a halt at each meeting. No drawing
// here, and nothing of the page.
import { CONTACT_MS } from '../../shared/rules.js'; // the same address for the page, and the tests can follow it too

const LASTS_MS = 35_000; // slow motion and halts aside
const SLOWEST = 3; // times faster than the round
const FASTEST = 16;
export const NEAR_KILL = { before: 1600, after: 1100, speed: 1.3 }; // in the time of the round
const LANDS_MS = 700; // the end of the animation, once they are contaminated
const HALT_MS = 3200;
const JUMP = 60; // farther than this between two pictures, someone was moved, not walking

export const isMeeting = ({ kind }) => kind === 'report' || kind === 'bell' || kind === 'ring';

/** `film` comes from the server, see film.js. */
export function createReel({ step, frames, events }) {
  const end = Math.max(0, frames.length - 1) * step;
  const cruise = Math.min(FASTEST, Math.max(SLOWEST, end / LASTS_MS));
  const timeOf = ({ n }) => Math.min(end, n * step);
  const kills = events.filter(({ kind }) => kind === 'kill' || kind === 'infect');
  let at = 0;
  let next = 0; // index of the first event not told yet
  let halt = 0; // ms left before going on

  const before = ({ kind }) => (kind === 'infect' ? CONTACT_MS : NEAR_KILL.before);
  const killNear = () => kills.find((kill) => at >= timeOf(kill) - before(kill) && at < timeOf(kill) + NEAR_KILL.after) ?? null;

  /** In the contamination mode, who has what: {marked: id -> ms since then, turned: Set of ids}. The cold cures the first. */
  function germs() {
    const [marked, turned] = [new Map(), new Set()];
    for (const event of events) {
      if (timeOf(event) > at) break;
      if (event.kind === 'infect') marked.set(event.target, at - timeOf(event));
      else if (event.kind === 'turn') turned.add(event.who);
      if (event.kind === 'turn') marked.delete(event.who);
      else if (event.kind === 'verdict') marked.delete(event.ejected);
    }
    return { marked, turned };
  }

  /** The contaminations under way, one for each mould at most: [{who, target, u, after}], see characters/moments.js. */
  function spreads() {
    return kills
      .filter((kill) => kill.kind === 'infect' && at >= timeOf(kill) - CONTACT_MS && at < timeOf(kill) + LANDS_MS)
      .map((kill) => ({ ...kill, u: Math.min(1, 1 + (at - timeOf(kill)) / CONTACT_MS), after: Math.max(0, (at - timeOf(kill)) / 1000) }));
  }

  /** The bodies lying there: a meeting clears them. */
  function bodies() {
    let lying = [];
    for (const event of events) {
      if (timeOf(event) > at) break;
      if (event.kind === 'kill') lying.push(event);
      else if (isMeeting(event)) lying = [];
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
        if (!isMeeting(event)) continue;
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
    germs,
    spreads,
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
