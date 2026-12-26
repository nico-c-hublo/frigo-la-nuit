// What the page knows of a round: it takes in the recorder's lines one by one, live or from a file,
// and can tell what the game looked like at any moment.
import { LOOK } from '/shared/rules.js';

const LOBBY_FRAMES = 900; // same idea as on the server: the lobby may last for hours
const JUMP = 60; // farther than this between two frames, someone was moved, not walking
const SETTLE_MS = 300; // someone who has just stopped still counts as moving for a moment
const REMARKS = new Set(['hold', 'suspect', 'sabotage', 'lie', 'near']); // what a bot notices or does, without changing its plan
export const CELL = 20; // of the map of footsteps

export const ACTIVITY = { still: 0, walk: 1, work: 2, hunt: 3 };

/** Index of the last item whose `at` is not after the given time, or -1. */
export function lastBefore(list, at) {
  let low = 0;
  let high = list.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (list[middle].at <= at) low = middle + 1;
    else high = middle;
  }
  return low - 1;
}
const latest = (list, at) => list[lastBefore(list, at)] ?? null;

const track = () => ({ plans: [], suspicions: [], work: [], votes: [], done: new Map(), diedAt: Infinity, turnedAt: Infinity, germs: [], spans: [] });

export class Recording {
  id = '';
  kind = 'lobby';
  mode = 'classic';
  started = 0;
  players = new Map(); // id -> {id, name, character, bot, mould: from the start, tasks}
  frames = [];
  entries = [];
  tracks = new Map(); // id -> what one player did, see track()
  events = []; // the entries that did happen in the game, as opposed to intentions and logs
  phases = []; // {at, phase}, one per change
  sabotages = []; // {at, to, kind}
  steps = new Map(); // cell -> number of frames someone alive spent moving there

  static from(lines) {
    const recording = new Recording();
    for (const line of lines.split('\n')) {
      try {
        recording.apply(JSON.parse(line));
      } catch (error) {
        if (!(error instanceof SyntaxError)) throw error; // else the last line was cut short
      }
    }
    return recording;
  }

  apply(message) {
    if (message.t === 'begin') Object.assign(this, { id: message.id, kind: message.kind, started: message.started });
    else if (message.t === 'players') for (const player of message.players) this.players.set(player.id, player);
    else if (message.t === 'entry') this.#addEntry(message);
    else if (message.t === 'frame') this.#addFrame(message);
  }

  get start() {
    return this.kind === 'lobby' ? (this.frames[0]?.at ?? 0) : 0;
  }

  get end() {
    return this.frames.at(-1)?.at ?? 0;
  }

  trackOf(id) {
    if (!this.tracks.has(id)) this.tracks.set(id, track());
    return this.tracks.get(id);
  }

  /** In the contamination mode, some turn mouldy on the way. */
  isMould(id, at) {
    return Boolean(this.players.get(id)?.mould) || this.trackOf(id).turnedAt <= at;
  }

  /** `germs`: when each player was contaminated without being mouldy yet, {at, to}. */
  #followGerms({ kind, at, who, target, ejected }) {
    if (kind === 'infect') this.trackOf(target).germs.push({ at, to: Infinity });
    if (kind === 'turn') this.trackOf(who).turnedAt = at;
    const [cured] = kind === 'turn' ? [who] : kind === 'verdict' ? [ejected] : [];
    const last = cured && this.trackOf(cured).germs.at(-1);
    if (last) last.to = Math.min(last.to, at);
  }

  #addEntry(entry) {
    this.entries.push(entry);
    if (entry.source === 'game') {
      this.events.push(entry);
      if (entry.kind === 'start') this.mode = entry.mode ?? 'classic';
      this.#followGerms(entry);
      this.#followSabotage(entry);
    }
    if (entry.who === undefined) return;
    const own = this.trackOf(entry.who);
    if (entry.source === 'bot') {
      if (entry.kind === 'suspect') own.suspicions.push(entry);
      if (!REMARKS.has(entry.kind)) own.plans.push(entry);
    } else if (entry.kind === 'work') own.work.push({ at: entry.at, to: Infinity, task: entry.task });
    else if (entry.kind === 'done') {
      this.#setDone(entry.who, entry.task, entry.at, true);
      this.#stopWork(own, entry.at);
    } else if (entry.kind === 'vote') own.votes.push(entry);
    else if (entry.kind === 'kill') this.trackOf(entry.target).diedAt = entry.at;
  }

  /** An open door undoes tasks: keep every change, or going back in time would lie. */
  #setDone(id, task, at, done) {
    const own = this.trackOf(id);
    if (!own.done.has(task)) own.done.set(task, []);
    own.done.get(task).push({ at, done });
  }

  #followSabotage({ kind, at, what, undone }) {
    if (kind === 'sabotage') this.sabotages.push({ at, to: Infinity, kind: what });
    else if (['repaired', 'shut', 'report', 'bell', 'ring', 'end'].includes(kind)) {
      const last = this.sabotages.at(-1);
      if (last) last.to = Math.min(last.to, at);
    } else if (kind === 'warm') for (const [id, task] of undone) this.#setDone(id, task, at, false);
  }

  #stopWork(own, at) {
    const work = own.work.at(-1);
    if (work) work.to = Math.min(work.to, at);
  }

  /** The hunt is over once the prey is dead, or contaminated, even if the bot has nothing else in mind yet. */
  #isOver(plan, at) {
    if (plan?.kind !== 'hunt') return false;
    const { diedAt, germs } = this.trackOf(plan.target);
    return diedAt <= at || germs.some((g) => g.at > plan.at && g.at <= at);
  }

  #addFrame(frame) {
    this.frames.push(frame);
    if (this.phases.at(-1)?.phase !== frame.phase) this.phases.push({ at: frame.at, phase: frame.phase });
    for (const [id, x, y, , moving, look, , work] of frame.players) {
      const own = this.trackOf(id);
      if (look === LOOK.ghost) own.diedAt = Math.min(own.diedAt, frame.at); // thrown out by a vote
      // The game only remembers the last task begun: whoever walks away has given it up.
      if (!work || (moving && frame.at > own.work.at(-1)?.at + SETTLE_MS)) this.#stopWork(own, frame.at);
      const plan = own.plans.at(-1);
      let activity = moving ? ACTIVITY.walk : ACTIVITY.still;
      if (frame.phase === 'play') {
        if (plan?.kind === 'hunt' && !this.#isOver(plan, frame.at)) activity = ACTIVITY.hunt;
        else if (own.work.at(-1)?.to > frame.at) activity = ACTIVITY.work;
      }
      const span = own.spans.at(-1);
      if (span?.activity === activity) span.to = frame.at;
      else own.spans.push({ at: span ? span.to : frame.at, to: frame.at, activity });
      if (moving && look !== LOOK.ghost) {
        const cell = `${Math.floor(x / CELL)} ${Math.floor(y / CELL)}`;
        this.steps.set(cell, (this.steps.get(cell) ?? 0) + 1);
      }
    }
    if (this.kind === 'lobby' && this.frames.length > LOBBY_FRAMES * 1.5) this.#forget();
  }

  #forget() {
    this.frames = this.frames.slice(-LOBBY_FRAMES);
    const { at } = this.frames[0];
    this.entries = this.entries.filter((e) => e.at >= at);
    this.events = this.events.filter((e) => e.at >= at);
    for (const own of this.tracks.values()) {
      own.plans = own.plans.filter((p, i) => p.at >= at || i === own.plans.length - 1);
      own.spans = own.spans.filter((s) => s.to >= at);
    }
  }

  /** Everything there is to show at that moment, or null when nothing was recorded yet. */
  stateAt(at) {
    const index = Math.max(0, lastBefore(this.frames, at));
    const frame = this.frames[index];
    if (!frame) return null;
    const next = this.frames[index + 1];
    const meetingAt = this.phases[lastBefore(this.phases, at)]?.at ?? 0;
    const voting = frame.phase === 'meeting' || frame.phase === 'verdict';
    // The votes were cast during the meeting that the verdict closes.
    const votesFrom = frame.phase === 'verdict' ? (this.phases[lastBefore(this.phases, at) - 1]?.at ?? 0) : meetingAt;
    const players = frame.players.map(([id, x, y, facing, moving, look, ice, , cooldown, away, ping]) => {
      const who = this.players.get(id) ?? { id, name: '?', character: 'carotte', bot: false, mould: false, tasks: [] };
      const own = this.trackOf(id);
      const then = next?.players.find((p) => p[0] === id);
      if (then && next.at > frame.at && Math.abs(then[1] - x) + Math.abs(then[2] - y) < JUMP) {
        const share = Math.max(0, Math.min(1, (at - frame.at) / (next.at - frame.at)));
        x += (then[1] - x) * share;
        y += (then[2] - y) * share;
      }
      const plan = latest(own.plans, at);
      const task = latest(own.work, at);
      const vote = voting ? latest(own.votes, at) : null;
      return {
        ...who,
        mould: this.isMould(id, at),
        spreads: who.mould, // or attacks: those who have turned do not
        sick: own.germs.some((g) => g.at <= at && at < g.to),
        frozen: look === LOOK.frozen,
        x,
        y,
        facing,
        moving: Boolean(moving),
        look,
        ghost: look === LOOK.ghost,
        ice: Boolean(ice),
        work: task && at < task.to ? task.task : null,
        cooldown,
        away: Boolean(away),
        ping,
        // A plan made before the meeting, or in the lobby, no longer holds.
        plan: plan && plan.at >= meetingAt - 50 && !this.#isOver(plan, at) ? plan : null,
        suspect: latest(own.suspicions, at)?.target ?? null,
        vote: vote && vote.at >= votesFrom ? vote.target : null,
        tasks: who.tasks.map((task) => ({ id: task, done: latest(own.done.get(task) ?? [], at)?.done ?? false })),
      };
    });
    const verdict = frame.phase === 'verdict' ? this.events.findLast((e) => e.kind === 'verdict' && e.at <= at) : null;
    const alive = players.filter((p) => !p.ghost);
    return {
      ...frame,
      at,
      mode: this.mode,
      players,
      moulds: alive.filter((p) => p.mould).length,
      healthy: alive.filter((p) => !p.mould).length,
      bodies: frame.bodies.map(([id, character, x, y]) => ({ id, character, x, y })),
      ejected: verdict?.ejected ?? null,
      kills: this.events.filter((e) => e.kind === 'kill' && e.at <= at),
    };
  }

  /** Where someone walked during the last `duration` ms. */
  trail(id, at, duration) {
    const points = [];
    for (let i = lastBefore(this.frames, at); i >= 0 && this.frames[i].at > at - duration; i--) {
      const player = this.frames[i].players.find((p) => p[0] === id);
      if (!player) break;
      const [, x, y] = player;
      const last = points.at(-1);
      if (last && Math.abs(last.x - x) + Math.abs(last.y - y) > JUMP) break;
      if (!last || last.x !== x || last.y !== y) points.push({ x, y });
    }
    return points;
  }
}
