// At a meeting: saying what one remembers, with the same sentences as everybody, answering the others,
// then voting against whoever one suspects. A mould lies as little as it can, and accuses whoever looks guilty.
// One sentence at a time, whoever says it: people have to read them all, from a sofa at times.
import { ROOMS, atRoom } from '../shared/map.js';
import { ANSWER_GAP_MS, BLANK, SAY_GAP_MS } from '../shared/rules.js';
import { canAnswer } from '../shared/speech.js';

const SOMEWHERE = 'etagere'; // everyone starts from there
const READ_MS = 2500; // nobody speaks sooner after a sentence: the time to read it
const URGENT = ['body', 'attack']; // said before anything else
const OWN = ['here', 'near']; // about oneself: that someone else says the same of them changes nothing
const TALK_MS = 14_000; // how long to talk before voting…
const TALK_EACH_MS = 4000; // … and for each one still there
const OPINION_MS = 12_000; // of which, at the end: who one suspects, and the time for them to reply
const HEAR_MS = 8000; // the time to get an answer
const PATIENCE_MS = 8000; // others keep talking: vote all the same
const LAST_CHANCE = 0.3; // how sure to be when one more loss is the end
// The contamination mode. Guesses, not measures on people: the balance of the mode depends on them.
const FROST = 0.4; // how sure to be: a night in the freezer is no great loss
const TELLS = 0.6; // how often the contaminated say who was there…
const LIES = 0.8; // … and the moulds make it up
const NOTHING = 0.3;

/** `mind` gives what it thinks of the others, doubts.js or traces.js according to the mode. */
export function createMeeting({ self, now, dice, temper, mind, traces, send, think }) {
  const { memory } = self;
  let lines = []; // left to say
  let claim = SOMEWHERE; // where we pretend to have been
  let nextAt = 0;
  let saidAt = 0;
  let spoken = 0; // sentences of ours
  let heard = 0; // number of sentences listened to
  let answers = []; // {at, line, yes}
  let askAt = 0; // when to ask the one we suspect where they were
  let accuseAt = 0; // when to say who we suspect
  let voteAt = 0;
  let told = null; // the last contamination we spoke of

  const isMate = (id) => self.status.mates?.includes(id);
  const suspects = () => self.everyone.filter((id) => id !== self.id && !self.dead.has(id) && !isMate(id));
  const lastRoom = () => memory.rooms[0] ?? SOMEWHERE;

  /** Where to say we were: the truth, unless that is where we attacked. Then a room where nobody we saw can say otherwise. */
  function alibi() {
    const { struck } = self;
    if (lastRoom() !== struck?.room) return lastRoom();
    const elsewhere = [...struck.before, ...Object.keys(ROOMS)].filter((room) => room !== struck.room);
    const crowded = memory.met.map(memory.roomOf);
    return elsewhere.find((room) => !crowded.includes(room)) ?? elsewhere[0];
  }

  /** When to speak next, if nobody does before. The most useful goes first, then whoever has said the least. */
  function takeTurn(from) {
    const isUrgent = URGENT.includes(lines[0]?.kind) || self.status.meeting.speak.asked;
    nextAt = from + (isUrgent ? dice.between(0, 500) : dice.between(400, 3400) + 1200 * spoken);
  }

  function open() {
    const { mould, meeting } = self.status;
    const t = now();
    const alive = self.everyone.filter((id) => !self.dead.has(id)).length;
    const talk = TALK_MS + TALK_EACH_MS * alive;
    lines = [];
    claim = alibi();
    saidAt = 0;
    spoken = 0;
    heard = 0;
    answers = [];
    askAt = dice.chance(0.5) ? t + talk * dice.between(0.4, 0.6) : Infinity;
    voteAt = t + talk + dice.between(-4000, 4000);
    accuseAt = voteAt - OPINION_MS + dice.between(-2000, 4000);
    if (!meeting.speak) return;
    if (self.isSpreading) return tellTraces();

    const bodyRoom = meeting.speak.body && memory.bodyRoom(meeting.body.character);
    if (bodyRoom) lines.push({ kind: 'body', room: bodyRoom });
    if (!mould && self.culprit()) lines.push({ kind: 'attack', player: self.culprit() });
    if (dice.chance(0.15)) lines.push({ kind: 'nothing' });
    else {
      lines.push({ kind: 'here', room: claim });
      const met = memory.met.filter((id) => id !== self.struck?.victim && !isMate(id));
      for (const player of met.slice(0, 2)) lines.push({ kind: 'saw', player, room: memory.roomOf(player) });
    }
    takeTurn(t + READ_MS); // the time to see who has called, and why
  }

  /** Who was close when we were contaminated. A mould accuses someone it has just met. */
  function tellTraces() {
    if (self.status.mould) {
      const [scapegoat] = memory.met.filter((id) => suspects().includes(id));
      if (scapegoat !== undefined && dice.chance(LIES)) lines.push({ kind: 'near', player: scapegoat });
    } else if (traces.latest && told !== traces.latest && dice.chance(TELLS)) {
      told = traces.latest;
      for (const player of [...told].slice(0, 3)) lines.push({ kind: 'near', player });
    }
    if (!lines.length && dice.chance(NOTHING)) lines.push({ kind: 'nothing' });
    takeTurn(now() + READ_MS);
  }

  function listen() {
    const said = self.status.meeting.lines;
    for (; heard < said.length; heard++) {
      const line = said[heard];
      takeTurn(now() + READ_MS);
      if (line.from === self.id) continue;
      if (line.player === self.id) answerFor(line);
      else if (!agree(line)) confirm(line);
    }
  }

  /** Someone has just said what we were about to: « C’est vrai » is enough. */
  function agree({ from, kind, player, room }) {
    const same = lines.findIndex((line) => !OWN.includes(line.kind) && line.kind === kind && line.player === player && line.room === room);
    if (same < 0 || !canAnswer(kind)) return false;
    lines.splice(same, 1);
    if (!isMate(from)) reply(true);
    return true;
  }

  /** What is said of us, or asked. */
  function answerFor({ kind, room }) {
    if (kind === 'ask') lines = [{ kind: 'here', room: claim }, ...lines.filter((line) => line.kind !== 'here')];
    else if (kind === 'saw' && room === self.struck?.room) return; // denying it would only draw attention to it
    else if (kind !== 'trust') reply(kind === 'saw' && memory.rooms.includes(room));
  }

  /** What is said of the others, when we know better. The moulds do not get in each other's way. */
  function confirm(line) {
    if (isMate(line.from) || isMate(line.player)) return;
    const isTrue = mind().check(line);
    // One voice is enough to back someone up, but each one counts against a liar.
    if (isTrue !== null && dice.chance(isTrue ? 0.4 : 0.9)) reply(isTrue, { isNeeded: ({ yes }) => !isTrue || !yes.length });
  }

  /** To the sentence just heard, unless it is not needed any more when the time comes. */
  function reply(yes, { line = heard, isNeeded = () => true } = {}) {
    const last = answers.at(-1)?.at ?? 0;
    answers.push({ at: Math.max(last + 2 * ANSWER_GAP_MS, now() + dice.between(1000, 3500)), line, yes, isNeeded });
  }

  /** The most suspicious of all: `chance` is what the clues say, `share` how it feels. Nobody weighs things up exactly. */
  function suspicion() {
    const chances = mind().weigh();
    const ranked = suspects().map((id) => {
      const chance = chances.get(id) ?? 0;
      return { id, chance, share: chance * Math.exp(0.18 * dice.wobble()) };
    });
    return ranked.sort((a, b) => b.share - a.share)[0] ?? { id: BLANK, chance: 0, share: 0 };
  }

  /** How sure to be before speaking up. The mould is not that particular. */
  function bar() {
    if (self.isSpreading) return FROST;
    const alive = self.everyone.filter((id) => !self.dead.has(id)).length;
    const lost = alive - 2 * mind().mouldsLeft() <= 1;
    return (lost ? LAST_CHANCE : temper.sure) * (self.status.mould ? 0.8 : 1);
  }

  /** Once the others have spoken: a question, then an opinion. */
  function react() {
    const t = now();
    const { lines: said, speak } = self.status.meeting;
    if (t >= accuseAt) lines = lines.filter(({ kind }) => URGENT.includes(kind) || (kind === 'here' && speak.asked)); // too late for the rest
    if (lines.length || !speak.left) return;
    if (t >= askAt) {
      askAt = Infinity;
      const { id } = suspicion();
      const told = said.some(({ from, kind, player }) => (kind === 'here' && from === id) || (kind === 'ask' && player === id));
      if (id === BLANK || told) return;
      lines.push({ kind: 'ask', player: id });
      accuseAt = Math.max(accuseAt, t + HEAR_MS);
      voteAt = Math.max(voteAt, accuseAt + HEAR_MS);
    } else if (t >= accuseAt) {
      accuseAt = askAt = Infinity; // no question after that: there would be no time to reply
      const { id, share } = suspicion();
      if (share < bar() || said.some(({ from, kind, player }) => from === self.id && kind !== 'ask' && player === id)) return;
      const line = said.findIndex(({ kind, player }) => kind === 'suspect' && player === id);
      if (line < 0) lines.push({ kind: 'suspect', player: id });
      else if (!isMate(said[line].from)) reply(true, { line });
    }
  }

  function talk() {
    if (!self.status.meeting.speak) return;
    listen();
    react();
    const t = now();
    if (answers.length && t >= answers[0].at) {
      const { line, yes, isNeeded } = answers.shift();
      if (isNeeded(self.status.meeting.lines[line])) send({ t: 'answer', id: { line, yes } });
    }
    if (!lines.length || t < Math.max(nextAt, saidAt + SAY_GAP_MS + 200)) return;
    const line = lines.shift();
    if (line.kind === 'here' && self.struck && line.room !== lastRoom()) {
      think('lie', { target: line.room, why: `a attaqué ${atRoom(self.struck.room)}, et dira qu’il était ${atRoom(line.room)}` });
    }
    send({ t: 'say', id: line });
    saidAt = t;
    spoken += 1;
    takeTurn(t + READ_MS);
  }

  function vote() {
    const { ghost, mould, meeting } = self.status;
    if (ghost || meeting.mine !== null || now() < voteAt || (lines.length && now() < voteAt + PATIENCE_MS)) return;
    voteAt = now() + 1000;
    const { id, chance, share } = suspicion();
    const percent = `${Math.round(100 * chance)} %`;
    const choice = share >= bar() ? id : BLANK;
    let why = `personne d’assez suspect à ses yeux : ${percent} pour le premier`;
    if (choice !== BLANK) why = `${mould ? 'moisi, il accuse le plus suspect' : 'soupçon'} à ${percent} : ${mind().reason(id)}`;
    think('vote', { target: choice, why, options: [BLANK, ...suspects()] });
    send({ t: 'vote', id: choice });
  }

  return {
    open,
    tick() {
      talk();
      vote();
    },
  };
}
