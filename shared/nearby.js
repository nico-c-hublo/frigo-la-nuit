// What is within reach of a player, and what their two buttons do about it: one for people, one for things.
// The buttons are the same for everybody; the server checks everything again.
import { BELL, TILE } from './map.js';
import { MODES } from './modes.js';
import { BELL_RANGE, LOOK, REPORT_RANGE, VISION, WAVE_RANGE, WORK_RANGE } from './rules.js';
import { PLACES, SABOTAGES } from './sabotage.js';
import { ICE, stopOf } from './tasks.js';
import { canSee, canSeeCharacter } from './vision.js';

// The others are drawn slightly in the past: a mould is told a little too often that someone sees it, never too seldom.
const MARGIN = TILE / 2;

const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const closest = (from, things) => things.toSorted((a, b) => gap(a, from) - gap(b, from))[0];

/** What is left to do, with where to go now. The mould has the same list, for show. */
export const tasksLeft = ({ tasks, iceUntil, frozen }) =>
  (frozen ? [] : tasks).filter(([, done]) => !done).map(([id]) => ({ ...stopOf(id, id === ICE && iceUntil > 0), id }));

/** Where to go to put an end to the sabotage. `held`: someone is already there. */
export const repairsLeft = ({ sabotage, ghost, frozen }) =>
  sabotage && !ghost && !frozen ? SABOTAGES[sabotage.kind].places.map((id) => ({ ...PLACES[id], id, held: sabotage.held.includes(id) })) : [];

/**
 * The button for things: a repair comes first, then the nearest task or the egg timer.
 * `me` is a position. {kind: 'fix' | 'task' | 'bell', id, at: the object}, or null.
 */
export function findThing(me, status) {
  if (status.phase !== 'play' || status.frozen) return null;
  const inReach = (places, range) => places.filter((p) => gap(p, me) <= range && (status.ghost || canSee(me, p)));
  const [repair] = [closest(me, inReach(repairsLeft(status), WORK_RANGE))].filter(Boolean);
  if (repair) return { kind: 'fix', ...repair };
  const places = inReach(tasksLeft(status), WORK_RANGE).map((stop) => ({ kind: 'task', ...stop }));
  if (!status.ghost && !MODES[status.mode].isTimed) places.push(...inReach([BELL], BELL_RANGE).map((bell) => ({ kind: 'bell', id: 'minuteur', at: 'minuteur', ...bell })));
  return closest(me, places) ?? null;
}

/**
 * The button for people. `players` are the others in sight: {id, x, y, look}, `bodies` {id, x, y}.
 * {does: 'bite' | 'stay' | 'alarm' | 'wave', id: of a player or of a body, watchers: ids of those who would see the
 * attack}, or null. 'stay': close to them, until they are contaminated.
 */
export function findPerson({ me, status, players, bodies, now }) {
  const { phase, mode, ghost, frozen, mould, mates, marked, contact, unseen, sabotage, readyAt, restUntil } = status;
  if ((phase !== 'play' && phase !== 'lobby') || frozen || now < restUntil) return null;
  if (contact) return { does: 'stay', id: contact.id, watchers: [] };
  const inReach = players.filter((p) => p.look !== LOOK.frozen && (p.look === LOOK.ghost) === ghost && gap(p, me) <= WAVE_RANGE && (ghost || canSee(me, p)));
  const hunts = mould && !ghost;
  // A mould next to its accomplice has the other one in mind.
  const isPrey = ({ id }) => !mates.includes(id) && !marked.includes(id);
  const target = (hunts && closest(me, inReach.filter(isPrey))) || closest(me, inReach);

  let watchers = [];
  if (hunts && target && isPrey(target) && now >= readyAt) {
    if (MODES[mode].isSilent) return { does: 'bite', id: target.id, watchers };
    const sight = (sabotage?.kind === 'light' ? VISION.dark : VISION.healthy) + MARGIN;
    const sees = (p) => p.id !== target.id && !mates.includes(p.id) && p.look !== LOOK.ghost && canSeeCharacter(p, me, sight);
    watchers = players.filter(sees).map((p) => p.id);
    if (!unseen || !watchers.length) return { does: 'bite', id: target.id, watchers };
  }
  const body = !ghost && closest(me, bodies.filter((b) => gap(b, me) <= REPORT_RANGE && canSee(me, b)));
  if (body) return { does: 'alarm', id: body.id, watchers: [] };
  return target ? { does: 'wave', id: target.id, watchers } : null;
}
