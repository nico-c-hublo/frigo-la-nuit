// At a meeting: saying what one remembers, with the same sentences as everybody, answering the others,
// then voting against whoever one suspects. A mould lies as little as it can, and accuses whoever looks guilty.
import { ROOMS, atRoom } from '../shared/map.js';
import { ANSWER_GAP_MS, BLANK, SAY_GAP_MS } from '../shared/rules.js';

const SOMEWHERE = 'etagere'; // everyone starts from there
const HEAR_MS = 8000; // the time to get an answer
const LAST_CHANCE = 0.3; // how sure to be when one more loss is the end

export function createMeeting({ self, now, dice, temper, doubts, send, think }) {
  const { memory } = self;
  let lines = []; // left to say
  let claim = SOMEWHERE; // where we pretend to have been
  let nextAt = 0;
  let saidAt = 0;
  let heard = 0; // number of sentences listened to
  let answers = []; // {at, line, yes}
  let askAt = 0; // when to ask the one we suspect where they were
  let accuseAt = 0; // when to say who we suspect
  let voteAt = 0;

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

  function open() {
    const { mould, meeting } = self.status;
    const t = now();
    lines = [];
    claim = alibi();
    nextAt = t + dice.between(3000, 10_000);
    saidAt = 0;
    heard = 0;
    answers = [];
    askAt = dice.chance(0.5) ? t + dice.between(12_000, 18_000) : Infinity;
    voteAt = t + dice.between(20_000, 35_000); // the time to talk
    accuseAt = voteAt - dice.between(3000, 6000);
    if (!meeting.speak) return;

    const bodyRoom = meeting.speak.body && memory.bodyRoom(meeting.body.character);
    if (bodyRoom) lines.push({ kind: 'body', room: bodyRoom });
    if (!mould && self.culprit()) lines.push({ kind: 'attack', player: self.culprit() });
    if (dice.chance(0.15)) {
      lines.push({ kind: 'nothing' });
      return;
    }
    lines.push({ kind: 'here', room: claim });
    const met = memory.met.filter((id) => id !== self.struck?.victim && !isMate(id));
    for (const player of met.slice(0, 2)) lines.push({ kind: 'saw', player, room: memory.roomOf(player) });
  }

  function listen() {
    const said = self.status.meeting.lines;
    for (; heard < said.length; heard++) {
      const line = said[heard];
      if (line.from === self.id) continue;
      if (line.player === self.id) answerFor(line);
      else confirm(line);
    }
  }

  /** What is said of us, or asked. */
  function answerFor({ kind, room }) {
    if (kind === 'ask') {
      lines = [{ kind: 'here', room: claim }, ...lines.filter((line) => line.kind !== 'here')];
      nextAt = Math.max(saidAt + SAY_GAP_MS + 200, now() + dice.between(1500, 4000));
    } else if (kind === 'saw' && room === self.struck?.room) {
      // Seen where we attacked: denying it would only draw attention to it.
    } else if (kind !== 'trust') reply(kind === 'saw' && memory.rooms.includes(room));
  }

  /** What is said of the others, when we know better. The moulds do not get in each other's way. */
  function confirm(line) {
    if (isMate(line.from) || isMate(line.player)) return;
    const isTrue = doubts.check(line);
    if (isTrue !== null && dice.chance(isTrue ? 0.4 : 0.9)) reply(isTrue);
  }

  function reply(yes) {
    const last = answers.at(-1)?.at ?? 0;
    answers.push({ at: Math.max(last + 2 * ANSWER_GAP_MS, now() + dice.between(1500, 5000)), line: heard, yes });
  }

  /** The most suspicious of all: `chance` is what the clues say, `share` how it feels. Nobody weighs things up exactly. */
  function suspicion() {
    const chances = doubts.weigh();
    const ranked = suspects().map((id) => {
      const chance = chances.get(id) ?? 0;
      return { id, chance, share: chance * Math.exp(0.18 * dice.wobble()) };
    });
    return ranked.sort((a, b) => b.share - a.share)[0] ?? { id: BLANK, chance: 0, share: 0 };
  }

  /** How sure to be before speaking up. The mould is not that particular. */
  function bar() {
    const alive = self.everyone.filter((id) => !self.dead.has(id)).length;
    const lost = alive - 2 * doubts.mouldsLeft() <= 1;
    return (lost ? LAST_CHANCE : temper.sure) * (self.status.mould ? 0.8 : 1);
  }

  /** Once the others have spoken: a question, then an opinion. */
  function react() {
    const t = now();
    if (lines.length || !self.status.meeting.speak.left) return;
    if (t >= askAt) {
      askAt = Infinity;
      const { id } = suspicion();
      const told = self.status.meeting.lines.some(({ from, kind, player }) => (kind === 'here' && from === id) || (kind === 'ask' && player === id));
      if (id === BLANK || told) return;
      lines.push({ kind: 'ask', player: id });
      voteAt = Math.max(voteAt, t + HEAR_MS);
      accuseAt = Math.max(accuseAt, voteAt - 3000);
    } else if (t >= accuseAt) {
      accuseAt = Infinity;
      const { id, share } = suspicion();
      const told = self.status.meeting.lines.some(({ from, player }) => from === self.id && player === id);
      if (share >= bar() && !told) lines.push({ kind: 'suspect', player: id });
    }
  }

  function talk() {
    if (!self.status.meeting.speak) return;
    listen();
    react();
    const t = now();
    if (answers.length && t >= answers[0].at) {
      const { line, yes } = answers.shift();
      send({ t: 'answer', id: { line, yes } });
    }
    if (!lines.length || t < nextAt) return;
    const line = lines.shift();
    if (line.kind === 'here' && self.struck && line.room !== lastRoom()) {
      think('lie', { target: line.room, why: `a attaqué ${atRoom(self.struck.room)}, et dira qu’il était ${atRoom(line.room)}` });
    }
    send({ t: 'say', id: line });
    saidAt = t;
    nextAt = t + dice.between(3000, 7000);
  }

  function vote() {
    const { ghost, mould, meeting } = self.status;
    if (ghost || meeting.mine !== null || now() < voteAt || lines.length) return;
    voteAt = now() + 1000;
    const { id, chance, share } = suspicion();
    const percent = `${Math.round(100 * chance)} %`;
    const choice = share >= bar() ? id : BLANK;
    let why = `personne d’assez suspect à ses yeux : ${percent} pour le premier`;
    if (choice !== BLANK) why = `${mould ? 'moisi, il accuse le plus suspect' : 'soupçon'} à ${percent} : ${doubts.reason(id)}`;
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
