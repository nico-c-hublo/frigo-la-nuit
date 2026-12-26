// What is within reach of a player, and what their two buttons do about it: one for people, one for things.
// The buttons are the same for everybody; the server checks everything again.
import { BELL, TILE } from './map.js';
import { BELL_RANGE, LOOK, REPORT_RANGE, VISION, WAVE_RANGE, WORK_RANGE } from './rules.js';
import { PLACES, SABOTAGES } from './sabotage.js';
import { ICE, stopOf } from './tasks.js';
import { canSee, canSeeCharacter } from './vision.js';

// The others are drawn slightly in the past: a mould is told a little too often that someone sees it, never too seldom.
const MARGIN = TILE / 2;

const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const closest = (from, things) => things.toSorted((a, b) => gap(a, from) - gap(b, from))[0];

/** What is left to do, with where to go now. The mould has the same list, for show. */
export const tasksLeft = ({ tasks, iceUntil }) =>
  tasks.filter(([, done]) => !done).map(([id]) => ({ ...stopOf(id, id === ICE && iceUntil > 0), id }));

/** Where to go to put an end to the sabotage. `held`: someone is already there. */
export const repairsLeft = ({ sabotage, ghost }) =>
  sabotage && !ghost ? SABOTAGES[sabotage.kind].places.map((id) => ({ ...PLACES[id], id, held: sabotage.held.includes(id) })) : [];

/**
 * The button for things: a repair comes first, then the nearest task or the egg timer.
 * `me` is a position. {kind: 'fix' | 'task' | 'bell', id, at: the object}, or null.
 */
export function findThing(me, status) {
  if (status.phase !== 'play') return null;
  const inReach = (places, range) => places.filter((p) => gap(p, me) <= range && (status.ghost || canSee(me, p)));
  const [repair] = [closest(me, inReach(repairsLeft(status), WORK_RANGE))].filter(Boolean);
  if (repair) return { kind: 'fix', ...repair };
  const places = inReach(tasksLeft(status), WORK_RANGE).map((stop) => ({ kind: 'task', ...stop }));
  if (!status.ghost) places.push(...inReach([BELL], BELL_RANGE).map((bell) => ({ kind: 'bell', id: 'minuteur', at: 'minuteur', ...bell })));
  return closest(me, places) ?? null;
}

/**
 * The button for people. `players` are the others in sight: {id, x, y, look}, `bodies` {id, x, y}.
 * {does: 'bite' | 'alarm' | 'wave', id: of a player or of a body, watchers: ids of those who would see the attack}, or null.
 */
export function findPerson({ me, status, players, bodies, now }) {
  const { phase, ghost, mould, mates, unseen, sabotage, readyAt } = status;
  if (phase !== 'play' && phase !== 'lobby') return null;
  const inReach = players.filter((p) => (p.look === LOOK.ghost) === ghost && gap(p, me) <= WAVE_RANGE && (ghost || canSee(me, p)));
  const hunts = mould && !ghost;
  // A mould next to its accomplice has the other one in mind.
  const target = (hunts && closest(me, inReach.filter((p) => !mates.includes(p.id)))) || closest(me, inReach);

  let watchers = [];
  if (hunts && target && !mates.includes(target.id) && now >= readyAt) {
    const sight = (sabotage?.kind === 'light' ? VISION.dark : VISION.healthy) + MARGIN;
    const sees = (p) => p.id !== target.id && !mates.includes(p.id) && p.look !== LOOK.ghost && canSeeCharacter(p, me, sight);
    watchers = players.filter(sees).map((p) => p.id);
    if (!unseen || !watchers.length) return { does: 'bite', id: target.id, watchers };
  }
  const body = !ghost && closest(me, bodies.filter((b) => gap(b, me) <= REPORT_RANGE && canSee(me, b)));
  if (body) return { does: 'alarm', id: body.id, watchers: [] };
  return target ? { does: 'wave', id: target.id, watchers } : null;
}
