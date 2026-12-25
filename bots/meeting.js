// At a meeting: saying what one remembers, with the same sentences as everybody, then voting.
// A mould that has just attacked lies about where it was. The others are heard, but not reasoned about.
import { ROOMS, atRoom } from '../shared/map.js';
import { BLANK, SAY_GAP_MS } from '../shared/rules.js';

const FRESH_MS = 12_000; // an attack this recent is worth an alibi
const SOMEWHERE = 'etagere'; // everyone starts from there

export function createMeeting({ self, now, dice, send, think }) {
  const { memory } = self;
  let lines = []; // left to say
  let claim = SOMEWHERE; // where we pretend to have been
  let nextAt = 0;
  let saidAt = 0;
  let heard = 0; // number of sentences listened to
  let answers = []; // to what is said of us: {at, line, yes}
  let voteAt = 0;

  const isMate = (id) => self.status.mates?.includes(id);
  const suspects = () => self.everyone.filter((id) => id !== self.id && !self.dead.has(id) && !isMate(id));
  const lastRoom = () => memory.rooms[0] ?? SOMEWHERE;

  /** Where to say we were: the truth, unless we have just attacked. */
  function alibi() {
    const { struck } = self;
    if (!struck || now() - struck.at > FRESH_MS) return lastRoom();
    return struck.before.find((room) => room !== struck.room) ?? dice.pick(Object.keys(ROOMS).filter((room) => room !== struck.room));
  }

  function open() {
    const { mould, meeting } = self.status;
    const t = now();
    const others = suspects();
    lines = [];
    claim = alibi();
    nextAt = t + dice.between(3000, 10_000);
    saidAt = 0;
    heard = 0;
    answers = [];
    voteAt = t + dice.between(20_000, 35_000); // the time to talk
    if (!meeting.speak) return;

    const bodyRoom = meeting.speak.body && memory.bodyRoom(meeting.body.character);
    if (bodyRoom) lines.push({ kind: 'body', room: bodyRoom });
    if (!mould && self.culprit()) lines.push({ kind: 'attack', player: self.culprit() });
    if (dice.chance(0.3)) lines.push(dice.chance(0.5) || !others.length ? { kind: 'nothing' } : { kind: 'ask', player: dice.pick(others) });
    else {
      lines.push({ kind: 'here', room: claim });
      const met = memory.met.filter((id) => id !== self.struck?.victim && !isMate(id));
      for (const player of met.slice(0, 2)) lines.push({ kind: 'saw', player, room: memory.roomOf(player) });
    }
    if (mould && others.length && dice.chance(0.3)) lines.push({ kind: dice.chance(0.3) ? 'attack' : 'suspect', player: dice.pick(others) });
  }

  /** Reacts to what is said of us. The rest is heard, and forgotten. */
  function listen() {
    const said = self.status.meeting.lines;
    for (; heard < said.length; heard++) {
      const { from, kind, player, room } = said[heard];
      if (from === self.id || player !== self.id) continue;
      if (kind === 'ask') {
        lines = [{ kind: 'here', room: claim }, ...lines.filter((line) => line.kind !== 'here')];
        nextAt = Math.max(saidAt + SAY_GAP_MS + 200, now() + dice.between(1500, 4000));
      } else if (kind !== 'trust') {
        const lying = claim !== lastRoom();
        const yes = kind === 'saw' && (lying ? room !== self.struck.room : memory.rooms.includes(room));
        answers.push({ at: now() + dice.between(1500, 5000), line: heard, yes });
      }
    }
  }

  function talk() {
    if (!self.status.meeting.speak) return;
    listen();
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

  /** Against whoever we saw attacking; otherwise at random, or blank. */
  function vote() {
    const { ghost, mould, meeting } = self.status;
    if (ghost || meeting.mine !== null || now() < voteAt || lines.length) return;
    voteAt = now() + 1000;
    const others = suspects();
    const culprit = mould ? undefined : self.culprit();
    const choice = culprit ?? (dice.chance(0.5) || !others.length ? BLANK : dice.pick(others));
    let why = 'n’a rien vu : pile ou face entre blanc et un nom au hasard, c’est blanc';
    if (culprit) why = 'l’a vu attaquer';
    else if (choice !== BLANK) why = `${mould ? 'moisi, il accuse' : 'n’a rien vu, il accuse'} au hasard`;
    think('vote', { target: choice, why, options: [BLANK, ...others] });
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
