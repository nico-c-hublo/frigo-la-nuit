// Who could be mouldy? Each possible team is weighed by how well it explains what the bot saw with its
// own eyes, what was said at the meetings, and the votes. Those of the team may lie, the others do not.
import { ROOMS, SPAWNS, TILE, nearestRoom, roomCentre } from '../shared/map.js';
import { SPEED } from '../shared/movement.js';
import { COOLDOWN_MS, FIRST_COOLDOWN_MS } from '../shared/rules.js';
import { walkingDistance } from './paths.js';

// How much less likely a team becomes, as logarithms: -3 is twenty times less.
const WEIGHTS = {
  attackSeen: -9, // I saw someone attack who is not in the team
  attackTold: -5, // someone healthy would have made up an attack
  lie: -3.2, // two healthy players would contradict each other
  caught: -0.9, // a mould would have been caught lying: it happens, but it is careful
  ballot: -1.5, // a mould would have accused the other one, or voted against it
  opinion: -0.4, // someone healthy would be wrong to suspect, or to trust
  spared: -0.45, // a mould would have left me alive, while we were alone
};
const SPARED_MOST = 4;

const SIGHT_MS = 700; // how often to note where someone is
const TOLD_MS = 55_000; // « J’ai vu… » is most often about the last minute
const LATEST_MS = 60_000; // nobody looks for an attack farther back
const FADES_MS = 7000; // the older the clue, the less it says
const PACE = SPEED / 1000;
const SLACK = 2.5 * TILE; // how wrong one may be about a place…
const ROOM_SLACK = 5 * TILE; // … when only the room is known…
const GUESS_SLACK = 12.5 * TILE; // … or only where the victim was last seen
const HASTE_MS = 3500; // benefit of the doubt, before calling someone a liar
const ALONE_MS = 3000;
const ALONE_RANGE = 4 * TILE;

const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const START = { x: SPAWNS.reduce((sum, p) => sum + p.x, 0) / SPAWNS.length, y: SPAWNS.reduce((sum, p) => sum + p.y, 0) / SPAWNS.length };

/** `self` is what the bot knows, see bot.js. */
export function createDoubts({ self, now }) {
  let chapters = []; // from one meeting to the next: {start, end, seen, bodies, deaths, lines, gone}
  let chapter = null;
  let known = new Map(); // those thrown out -> were they mouldy?
  let ballots = []; // [voter, target]
  let spared = new Map(); // id -> how many times
  let company = null; // who we are alone with: {id, since, counted}

  // --- What we see

  function resume(isNew) {
    if (isNew) {
      chapters = [];
      known = new Map();
      ballots = [];
      spared = new Map();
    }
    company = null;
    // `seen`: id -> places, the first one being the centre, where everyone starts from.
    chapter = { start: now(), end: Infinity, seen: new Map(), bodies: new Map(), deaths: [], lines: [], gone: new Set(self.dead) };
    for (const id of self.everyone) chapter.seen.set(id, [{ at: now(), ...START, spread: 0, slack: 0 }]);
    chapters.push(chapter);
  }

  function look() {
    if (!chapter) return;
    const t = now();
    for (const { id, x, y } of self.around) {
      const places = chapter.seen.get(id);
      if (places && t - places.at(-1).at >= SIGHT_MS) places.push({ at: t, x, y, spread: 0, slack: 0 });
    }
    for (const { id, x, y } of self.bodies) if (!chapter.bodies.has(id)) chapter.bodies.set(id, { at: t, x, y, slack: 0 });
    keepCompany(t);
  }

  /** A mould who can attack seldom lets go of someone on their own. */
  function keepCompany(t) {
    const [other] = self.around;
    if (self.around.length !== 1 || gap(other, self.me) > ALONE_RANGE || t - chapter.start < FIRST_COOLDOWN_MS + ALONE_MS) {
      company = null;
      return;
    }
    if (company?.id !== other.id) company = { id: other.id, since: t };
    if (t - company.since < ALONE_MS) return;
    spared.set(other.id, (spared.get(other.id) ?? 0) + 1);
    company.since = t + COOLDOWN_MS - ALONE_MS;
  }

  // --- What we hear

  /** A meeting starts. `deaths`: the ids we had not heard of; `reported`: the body it is about, if any. */
  function gather(deaths, reported) {
    if (!chapter) return;
    Object.assign(chapter, { end: now(), deaths, reported });
  }

  function listen(lines) {
    if (chapter) chapter.lines = lines;
  }

  function judge({ votes, ejected, wasMould }) {
    ballots.push(...votes);
    if (ejected !== null) known.set(ejected, wasMould);
  }

  /** What the sentences come down to. Saying « C’est vrai » is saying it too. */
  function claimsOf({ lines, end }) {
    const claims = { places: [], attacks: [], bodies: [], opinions: [], denials: [] };
    for (const { from, kind, player, room, yes, no } of lines) {
      const spot = room && { ...roomCentre(room), slack: ROOM_SLACK };
      for (const by of [from, ...yes]) {
        if (kind === 'here') claims.places.push({ by, who: from, at: end, spread: 0, ...spot });
        else if (kind === 'saw') claims.places.push({ by, who: player, at: end - TOLD_MS / 2, spread: TOLD_MS / 2, ...spot });
        else if (kind === 'attack') claims.attacks.push({ by, who: player });
        else if (kind === 'body') claims.bodies.push({ by, ...spot });
        else if (kind === 'suspect' || kind === 'trust') claims.opinions.push({ by, who: player, bad: kind === 'suspect' });
      }
      if (['here', 'saw', 'body'].includes(kind)) for (const by of no) claims.denials.push({ by, of: from });
    }
    return claims;
  }

  /** Could they not have been where they say when the bell rang, from where I last saw them? */
  function isImpossible(who, { end, seen }, room) {
    const last = seen.get(who)?.at(-1);
    if (!last || end - last.at > 6000) return false;
    return gap(last, roomCentre(room)) > (end - last.at + HASTE_MS) * PACE + Math.max(ROOMS[room].w, ROOMS[room].h) / 2;
  }

  // --- What it means

  /** How plausible it is that someone stood at `spot` at some moment between `from` and `to`. */
  function couldBe(places, spot, from, to) {
    const start = Math.max(from, to - LATEST_MS);
    const every = Math.max(700, (to - start) / 12);
    let best = 0;
    let sum = 0;
    let count = 0;
    for (let t = start; t <= to; t += every) {
      count += 1;
      let closest = Infinity;
      const possible = places.every((place) => {
        const away = Math.abs(t - place.at);
        closest = Math.min(closest, away + place.spread / 2);
        return place.far <= (away + place.spread) * PACE + place.slack + spot.slack;
      });
      if (!possible) continue;
      const share = 0.12 + 0.88 / (1 + (closest / FADES_MS) ** 1.5);
      sum += share;
      best = Math.max(best, share);
    }
    return count ? 0.6 * best + 0.4 * (sum / count) : 0.1;
  }

  function explainDeaths(team, { start, end, seen, bodies, deaths, reported, gone }, claims) {
    const isTrusted = ({ by }) => !team.has(by);
    const placesOf = (id) => [...(seen.get(id) ?? []), ...claims.places.filter((p) => p.who === id && isTrusted(p))];
    const culprits = [...team].filter((id) => !gone.has(id));
    let weight = 0;
    for (const victim of deaths) {
      const alive = placesOf(victim).filter((p) => p.at < end);
      const last = alive.reduce((a, b) => (b.at - b.spread > a.at - a.spread ? b : a), alive[0]);
      const body = bodies.get(victim);
      const told = victim === reported ? claims.bodies.find(isTrusted) : undefined;
      const spot = body ? { ...body, slack: SLACK } : (told ?? (last && { ...last, slack: GUESS_SLACK }));
      if (!spot || !culprits.length) continue;
      const from = Math.max(start, last ? last.at - last.spread : start);
      const shares = culprits.map((id) => {
        const places = placesOf(id).map((p) => ({ ...p, far: walkingDistance(p, spot) }));
        return couldBe(places, spot, from, body?.at ?? end);
      });
      weight += Math.log(0.02 + shares.reduce((sum, share) => sum + share, 0) / shares.length);
    }
    return weight;
  }

  function explainWords(team, part, claims) {
    let weight = 0;
    const lied = (isTeam) => (weight += isTeam ? WEIGHTS.caught : WEIGHTS.lie);
    for (const { by, who } of claims.attacks) if (!team.has(by) && !team.has(who)) weight += WEIGHTS.attackTold;
    for (const { by, who, bad } of claims.opinions) {
      if (team.has(by)) weight += bad && team.has(who) ? WEIGHTS.ballot : 0;
      else if (team.has(who) !== bad) weight += WEIGHTS.opinion;
    }
    for (const { by, of } of claims.denials) if (by !== of) lied(team.has(by) || team.has(of));
    for (const { from, kind, room, no } of part.lines) {
      // When I have already said so myself, it has been counted.
      if (kind === 'here' && from !== self.id && !no.includes(self.id) && isImpossible(from, part, room)) lied(team.has(from));
    }
    return weight;
  }

  function explain(team, told) {
    let weight = 0;
    for (const id of self.memory.attackers) if (!team.has(id)) weight += WEIGHTS.attackSeen;
    for (const [id, times] of spared) if (team.has(id)) weight += WEIGHTS.spared * Math.min(SPARED_MOST, times);
    for (const [voter, target] of ballots) if (team.has(voter) && team.has(target)) weight += WEIGHTS.ballot;
    chapters.forEach((part, i) => (weight += explainDeaths(team, part, told[i]) + explainWords(team, part, told[i])));
    return weight;
  }

  const mouldsLeft = () => self.status.moulds - [...known.values()].filter(Boolean).length;

  /** For each player still there, the chances that they are mouldy: id -> 0 to 1. Oneself is not on the list. */
  function weigh() {
    const found = [...known].filter(([, wasMould]) => wasMould).map(([id]) => id);
    const suspects = self.everyone.filter((id) => id !== self.id && !self.dead.has(id));
    const teams = mouldsLeft() > 1 ? suspects.flatMap((a, i) => suspects.slice(i + 1).map((b) => [a, b])) : suspects.map((a) => [a]);
    const told = chapters.map(claimsOf);
    const weights = teams.map((team) => explain(new Set([...team, ...found]), told));
    const most = Math.max(...weights);
    const shares = weights.map((weight) => Math.exp(weight - most));
    const total = shares.reduce((sum, share) => sum + share, 0);
    const chances = new Map(suspects.map((id) => [id, 0]));
    teams.forEach((team, i) => team.forEach((id) => chances.set(id, chances.get(id) + shares[i] / total)));
    return chances;
  }

  /** Is this sentence of the current meeting true? Null when we have no idea. */
  function check({ from, kind, player, room }) {
    if (kind === 'here') {
      if (isImpossible(from, chapter, room)) return false;
      const last = chapter.seen.get(from)?.at(-1);
      return last && chapter.end - last.at < HASTE_MS && nearestRoom(last) === room ? true : null;
    }
    if (kind === 'saw') return chapter.seen.get(player)?.slice(1).some((place) => nearestRoom(place) === room) || null;
    if (kind === 'attack') return self.memory.attackers.includes(player) || null;
    if (kind === 'body' && chapter.bodies.has(chapter.reported)) return nearestRoom(chapter.bodies.get(chapter.reported)) === room;
    return null;
  }

  /** The plainest thing against someone, in a few words. */
  function reason(id) {
    if (self.memory.attackers.includes(id)) return 'l’a vu attaquer';
    const told = chapters.map(claimsOf);
    if (told.some(({ attacks }) => attacks.some((a) => a.who === id && a.by !== id))) return 'on dit l’avoir vu attaquer';
    const lied = chapters.some((part) => part.lines.some(({ from, kind, room }) => from === id && kind === 'here' && isImpossible(id, part, room)));
    if (lied) return 'il était ailleurs que là où il le dit';
    if (told.some(({ denials }) => denials.some((d) => d.of === id || d.by === id))) return 'on le contredit';
    return 'c’est lui qui a le mieux pu attaquer';
  }

  return { resume, look, gather, listen, judge, mouldsLeft, weigh, check, reason };
}
