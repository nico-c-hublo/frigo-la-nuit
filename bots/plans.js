// What a bot is up to, outside meetings. It has one plan at a time, and everything about a plan, its
// delays included, stays in the plan: dropping it for something else leaves nothing behind.
import { BELL, ROOMS, TILE, nearestRoom } from '../shared/map.js';
import { SPEED } from '../shared/movement.js';
import { KILL_RANGE, REPORT_RANGE, VISION, WORK_RANGE } from '../shared/rules.js';
import { BULB, PLACES, SABOTAGES } from '../shared/sabotage.js';
import { ICE, TASKS, stopOf } from '../shared/tasks.js';
import { canSee } from '../shared/vision.js';
import { walkingDistance } from './paths.js';

// Measured on people, see docs/bots.md: how long each mini-game takes, in seconds. `npm run stats` tells it again.
export const WORK_S = { thermostat: 2, givre: 4.1, bocaux: 4.5, ventilateur: 3.5, perimes: 8.3, joint: 3.5, ecoulement: 4.9 };
const PRAISE_MS = 800; // a task that is done stays on the screen for that long…
const NEXT_MS = 700; // … then one looks for the next
const MOST_STRETCH = 2.2; // times the shortest way: beyond that, one is lost
const TAKEN = 8; // seconds one would walk rather than do a task where someone is already
const INSIST = 0.5; // how often one goes there all the same
const BULB_MS = 6500;
const LEAST_WORK_MS = 1700;
const GIVE_UP_MS = 30_000; // no walk takes that long: something is wrong with this plan
const TRAIL_MS = 25_000; // how long a mould remembers where it saw someone
const AVOID_MS = 6000; // how long a mould keeps away from the body it left…
const AVOID = 13 * TILE; // … and how far
const GROUP = 3.2 * TILE; // two people that close: the one who is contaminated will not know which of us it was
const PATIENCE_MS = 15_000; // after which they settle for someone on their own
const CLOSE_REACH = 35; // units: objects cannot be approached much closer

const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const tiles = (distance) => `${Math.round(distance / TILE)} case${distance >= 1.5 * TILE ? 's' : ''}`;

/** `self` is what the bot knows (see bot.js), `think` tells the dashboard. */
export function createPlans({ self, now, dice, temper, hands, send, think }) {
  let plan = null; // {kind, target, goal, reach, since, actAt, workUntil…}: go within `reach` of `goal`, then act
  let restUntil = 0;
  let reactAt = 0; // when to make up our mind about the sabotage under way
  let plot = null; // what a mould is about to break: {kind, at}
  let weighAt = 0; // when a mould next wonders whether to attack
  let coverAt = 0; // … or to report a body itself

  const isMould = () => self.status.mould && !self.status.ghost;
  const isMate = (id) => self.status.mates?.includes(id);
  const isDark = () => self.status.sabotage?.kind === 'light';
  /** Everybody in sight but the other mould. */
  const strangers = () => self.around.filter((p) => !isMate(p.id));
  /** Those who would see us attack: in the dark, whoever stands a little farther sees nothing. */
  const onlookers = () => strangers().filter((p) => !isDark() || gap(p, self.me) < VISION.dark + 1.25 * TILE);
  /** One more loss and the moulds win: it no longer matters who sees it, unless the rules forbid it. */
  function isLastBlow() {
    if (self.status.unseen) return false;
    const alive = self.everyone.filter((id) => !self.dead.has(id) && !self.fallen.has(id));
    const moulds = alive.filter((id) => id === self.id || isMate(id)).length;
    return alive.length - moulds - 1 <= moulds;
  }
  const hasJustStruck = () => isMould() && self.struck && now() - self.struck.at < AVOID_MS;
  /** Too close to the body we have just left. */
  const isHot = (place) => hasJustStruck() && walkingDistance(place, self.struck) < AVOID;
  /** Seconds to get there. */
  const walk = (to) => (self.status.ghost ? gap(self.me, to) : walkingDistance(self.me, to)) / SPEED;
  /** Someone is already at this task, or will be there before us. */
  const isTaken = (id) => {
    const stop = stopOf(id, false);
    return self.around.some((p) => gap(p, stop) < Math.min(WORK_RANGE, gap(self.me, stop)));
  };
  const isNear = ({ goal, reach }) => gap(goal, self.me) <= reach && (self.status.ghost || canSee(self.me, goal));

  function drop(rest = 0) {
    plan = null;
    hands.stop();
    restUntil = now() + rest;
  }

  function take(next) {
    const { kind, target, why, options } = next;
    drop();
    plan = { ...next, since: now() };
    const isCalm = kind === 'task' || kind === 'fix';
    const way = hands.aim(plan.goal, { stretch: isCalm ? Math.min(MOST_STRETCH, 1 + dice.about(temper.strays, 0.7)) : 1 });
    think(kind, { target, why, options, way: way.filter((_, i) => i % 5 === 0 || i === way.length - 1) });
  }

  // --- What cannot wait

  function planReport(body, why) {
    return { kind: 'report', target: body.id, why, goal: body, reach: dice.between(CLOSE_REACH, REPORT_RANGE - 4) };
  }

  function findUrgent() {
    if (self.status.ghost) return null;
    return (!isMould() ? alarm() : self.isSpreading ? closeness() : temptation()) ?? repair();
  }

  /** The healthy: a body, or an attack they saw. */
  function alarm() {
    if (plan?.kind === 'report') return null;
    const [body] = self.bodies;
    if (body) return planReport(body, `corps en vue à ${tiles(gap(body, self.me))}`);
    if (plan?.kind === 'bell' || !self.culprit() || self.status.sabotage || !self.status.bell?.left) return null;
    return { kind: 'bell', target: self.culprit(), why: 'pour dire qui il a vu attaquer', goal: BELL, reach: dice.between(CLOSE_REACH, 3 * TILE) };
  }

  /** The mould: someone on their own, or a body it had better report itself. Seldom its own victim: that is asking for trouble. */
  function temptation() {
    const t = now();
    const [body] = self.bodies;
    if (body && plan?.kind !== 'report' && t >= coverAt) {
      coverAt = t + 1500;
      const share = strangers().length ? 0.4 : 0.12;
      if (dice.chance(self.struck ? share / 8 : share)) return planReport(body, 'moisi, il signale pour se couvrir');
    }
    if (plan?.kind === 'hunt' || t < self.readyAt || t < weighAt) return null;
    const seen = onlookers().sort((a, b) => gap(a, self.me) - gap(b, self.me));
    if (!seen.length) return null;
    weighAt = t + 350;
    const [prey] = seen;
    if (isLastBlow()) {
      if (!dice.chance(0.6 * temper.bold)) return null;
      return { kind: 'hunt', target: prey.id, why: 'une perte de plus et c’est gagné : tant pis pour les témoins', goal: prey, isLast: true };
    }
    if (seen.length > 1) {
      think('hold', { why: `attaque prête, mais ${seen.length} personnages en vue`, options: seen.map((p) => p.id) });
      return null;
    }
    // Someone who was there a moment ago is not far.
    const hidden = [...self.lastSeen].filter(
      ([id, s]) => !seen.some((p) => p.id === id) && !isMate(id) && t - s.at < 3000 && gap(s, prey) < 10 * TILE,
    );
    if (!dice.chance(temper.bold * 0.5 * 0.45 ** hidden.length)) return null;
    const why = `${isDark() ? 'isolé dans le noir' : 'seul en vue'}, à ${tiles(gap(prey, self.me))}, et l’attaque est prête`;
    return { kind: 'hunt', target: prey.id, why, goal: prey };
  }

  /** The moulds, in the contamination mode: someone in company, because a crowd hides them. */
  function closeness() {
    const { marked } = self.status;
    const t = now();
    if (plan?.kind === 'hunt' || t < self.readyAt || t < weighAt) return null;
    const seen = strangers().filter((p) => !marked.includes(p.id)).sort((a, b) => gap(a, self.me) - gap(b, self.me));
    if (!seen.length) return null;
    weighAt = t + 350;
    const crowded = seen.filter((p) => self.around.some((other) => other.id !== p.id && gap(other, p) < GROUP));
    const [prey] = crowded.length || t - self.readyAt < PATIENCE_MS ? crowded : seen;
    if (!prey || !dice.chance(0.5 * temper.bold)) return null;
    return { kind: 'hunt', target: prey.id, why: crowded.length ? 'dans un groupe, personne ne saura que c’est lui' : 'il n’a trouvé aucun groupe', goal: prey };
  }

  /** Some go, the others carry on: nobody knows who else is going, but the closer, the likelier. */
  function repair() {
    const { sabotage, mould } = self.status;
    const t = now();
    if (!sabotage || t < reactAt || ['fix', 'report', 'bell', 'hunt'].includes(plan?.kind)) return null;
    if (plan?.workUntil) return null; // people finish what they are doing first
    const { kind, held } = sabotage;
    const effort = (place) => walk(PLACES[place]) + (held.includes(place) ? 6 : 0) + 1.5 * dice.wobble();
    const place = dice.cheapest(SABOTAGES[kind].places, effort, 0.1);
    const seconds = walk(PLACES[place]);
    if (isHot(PLACES[place])) return null;
    const share = mould ? 0.3 : kind === 'door' ? 0.85 : seconds < 3 ? 0.8 : seconds < 6 ? 0.5 : 0.3;
    if (!dice.chance(share)) {
      reactAt = t + dice.about(5000);
      return null;
    }
    return planFix(place, mould ? 'moisi, il répare pour se couvrir' : kind === 'light' ? 'on n’y voit plus rien' : 'personne n’y est encore');
  }

  function planFix(place, why) {
    return { kind: 'fix', target: place, why, goal: PLACES[place], reach: dice.between(CLOSE_REACH, WORK_RANGE - 15) };
  }

  /** The light just before being able to attack, the door as soon as possible. */
  function plotSabotage() {
    const t = now();
    if (!isMould() || self.status.sabotage || t < self.sabotageAt) {
      plot = null;
      return;
    }
    plot ??= { kind: dice.pick(Object.keys(SABOTAGES)), at: t + dice.between(1000, 9000) };
    const isWaiting = self.readyAt !== Infinity && self.readyAt - t > 4000;
    if (t < plot.at || (plot.kind === 'light' && isWaiting)) return;
    think('sabotage', { target: plot.kind, why: plot.kind === 'light' ? 'il va pouvoir attaquer dans le noir' : 'pour séparer les autres' });
    send({ t: 'sabotage', id: plot.kind });
    plot = null;
  }

  // --- The rest of the time

  function choose() {
    const { status } = self;
    const carrying = status.ice > 0;
    const left = (status.tasks ?? []).filter(([id, done]) => !done && !isHot(stopOf(id, carrying))).map(([id]) => id);
    const stalks = isMould() && self.readyAt - now() < 5000 && dice.chance(0.45);
    if (!carrying && (!left.length || stalks)) return isMould() ? prowl() : stroll();
    // The closest first, but not the same for everyone.
    const cost = (id) => walk(stopOf(id, carrying)) + temper.tastes[id] + (id === ICE ? 4 : 0) + (isTaken(id) ? TAKEN : 0);
    const id = carrying ? ICE : dice.cheapest(left, cost, 2.2);
    let why = left.length > 1 ? `selon le trajet et ses goûts, parmi les ${left.length} qui restent` : 'c’est la dernière qui reste';
    if (left.some(isTaken)) why += ', plutôt là où il ne voit personne';
    if (carrying) why = 'a les glaçons en main : droit au moteur avant qu’ils fondent';
    else if (status.mould) why += ', pour faire semblant';
    return { kind: 'task', target: id, why, options: left, carrying, goal: stopOf(id, carrying), reach: dice.between(CLOSE_REACH, WORK_RANGE - 8) };
  }

  /** The mould goes where it saw someone. */
  function prowl() {
    const trails = [...self.lastSeen].filter(([id, s]) => !isMate(id) && now() - s.at < TRAIL_MS && !isHot(s));
    if (!trails.length || dice.chance(0.25)) return stroll();
    const [, goal] = dice.pick(trails);
    return { kind: 'wander', target: nearestRoom(goal), why: 'moisi, il va où il a vu quelqu’un', goal, reach: 2 * TILE };
  }

  function stroll() {
    const { status, around } = self;
    const playing = status.phase === 'play';
    if (playing && !status.ghost && !status.mould && around.length && dice.chance(0.5)) {
      const goal = dice.pick(around);
      const reach = dice.between(CLOSE_REACH, 3.5 * TILE);
      return { kind: 'wander', target: nearestRoom(goal), why: 'plus de mission à faire, il suit quelqu’un', goal, reach };
    }
    const middle = ({ x, y, w, h }) => ({ x: x + w / 2, y: y + h / 2 });
    const cost = (room) => gap(self.me, middle(ROOMS[room])) / SPEED + (isHot(middle(ROOMS[room])) ? 60 : 0);
    const id = dice.cheapest(Object.keys(ROOMS), cost, 5);
    const { x, y, w, h } = ROOMS[id];
    const goal = { x: dice.between(x + 40, x + w - 40), y: dice.between(y + 40, y + h - 50) };
    let why = 'attend la partie, pièce au hasard';
    if (playing) why = isMould() ? 'moisi, il cherche quelqu’un' : 'plus de mission à faire, pièce au hasard';
    return { kind: 'wander', target: id, why, goal, reach: 1.5 * TILE };
  }

  // --- Once there

  const ACTS = {
    task() {
      const { target, carrying } = plan;
      if (target === ICE) {
        send({ t: carrying ? 'done' : 'work', id: ICE });
        return drop(dice.about(260));
      }
      send({ t: 'work', id: target });
      plan.workUntil = now() + Math.max(LEAST_WORK_MS, dice.about(WORK_S[target] * 1000 * temper.pace, 0.3));
    },
    fix() {
      const t = now();
      const { target } = plan;
      if (!plan.patience) {
        send({ t: 'fix', id: target });
        plan.patience = t + (target === BULB ? dice.about(BULB_MS, 0.25) : dice.about(6000));
      } else if (t < plan.patience) return;
      else if (target === BULB) {
        send({ t: 'fixed' });
        Object.assign(plan, { patience: 0, actAt: t + 1000 }); // starts again if it did not work
      } else changeHandle();
    },
    report() {
      if (!self.bodies.some((body) => body.id === plan.target)) return drop();
      send({ t: 'report', id: plan.target });
      plan.actAt = now() + 600;
    },
    bell() {
      if (now() >= self.bellAt) send({ t: 'bell' });
      plan.actAt = now() + 500;
    },
    wander: () => drop(dice.about(isMould() ? 700 : 1500, 0.7)),
  };

  /** Two at the same handle, or nobody at the other one: someone has to go round. */
  function changeHandle() {
    const other = SABOTAGES.door.places.find((place) => place !== plan.target);
    const company = self.around.some((p) => gap(p, plan.goal) < 5 * TILE);
    if (!self.status.sabotage.held.includes(other) && dice.chance(company ? 0.5 : 0.12)) take(planFix(other, 'personne à l’autre poignée'));
    else plan.patience = now() + dice.about(3000);
  }

  function hunt() {
    const t = now();
    const prey = self.around.find((p) => p.id === plan.target);
    const watched = !plan.isLast && onlookers().some((p) => p.id !== plan.target);
    if (!prey || watched || t - plan.since > 7000) return drop(dice.about(250));
    if (gap(prey, self.me) <= KILL_RANGE - 3 && canSee(self.me, prey)) {
      plan.strikeAt ??= t + dice.about(150 * temper.pace);
      if (t >= plan.strikeAt) {
        self.prey = prey.id;
        send({ t: 'kill', id: prey.id });
        return drop(dice.about(280, 0.4));
      }
    }
    hands.walkTo(prey);
  }

  /** In the contamination mode: catches up with them, then does not let go until it is done. */
  function stayClose() {
    const t = now();
    const prey = self.around.find((p) => p.id === plan.target);
    if (prey) plan.seenAt = t;
    const isLost = !prey && t - (plan.seenAt ?? plan.since) > 1500;
    const isDone = plan.askedAt && t - plan.askedAt > 400 && !self.status.contact;
    if (isLost || isDone || t - plan.since > 12_000) return drop(300);
    if (!prey) return;
    if (gap(prey, self.me) > KILL_RANGE - 6 || !canSee(self.me, prey)) return hands.walkTo(prey);
    hands.stop();
    if (plan.askedAt) return;
    plan.askedAt = t;
    send({ t: 'kill', id: prey.id });
  }

  /** The reason for the plan is gone. */
  function isOutdated() {
    const { sabotage, ice } = self.status;
    if (plan.kind === 'fix') return !sabotage;
    if (plan.kind === 'bell') return Boolean(sabotage);
    return plan.kind === 'task' && plan.target === ICE && plan.carrying !== ice > 0; // melted, or just picked up
  }

  return {
    drop,
    /** In the middle of a mini-game, one pays less attention. */
    get busy() {
      return Boolean(plan?.workUntil);
    },
    /** Something has just been sabotaged: the time to notice. */
    alert() {
      reactAt = now() + dice.about(1100 * temper.pace);
    },
    tick() {
      const t = now();
      const playing = self.status.phase === 'play';
      if (plan && isOutdated()) drop(dice.about(400));
      if (playing) {
        plotSabotage();
        const urgent = findUrgent();
        if (urgent) take(urgent);
      }
      if (t < restUntil) return hands.stop();
      if (!plan) {
        take(playing ? choose() : stroll());
        if (!hasJustStruck() && dice.chance(0.18)) restUntil = t + dice.about(700, 0.5); // hesitates
        return;
      }
      if (plan.kind === 'hunt') return self.isSpreading ? stayClose() : hunt();
      if (plan.workUntil) {
        if (t < plan.workUntil) return;
        send({ t: 'done', id: plan.target });
        return drop(PRAISE_MS + dice.about(NEXT_MS * temper.pace));
      }
      if (plan.kind === 'task' && !plan.carrying && !plan.insists && isTaken(plan.target)) {
        plan.insists = plan.options.length === 1 || dice.chance(INSIST);
        if (!plan.insists) return drop(dice.about(300 * temper.pace));
      }
      if (!isNear(plan)) return t - plan.since > GIVE_UP_MS ? drop() : hands.walkTo(plan.goal);
      hands.stop();
      plan.actAt ??= t + dice.about(230 * temper.pace);
      if (t >= plan.actAt) ACTS[plan.kind]();
    },
  };
}
