// A meeting for the whole room: who is there, who has voted, what is said, then the votes one by one.
import { BLANK, COLD, VERDICT_MS, VOTES_SHOWN_MS } from '/shared/rules.js';
import { tell } from '/shared/speech.js';
import { degrees, picture, tellMeeting, tellRepairs } from '/tell.js';

const $ = (id) => document.getElementById(id);
const VOTE_MS = 550; // between two votes, or less when they are many
const LAST_VOTE_MS = 700; // the time to take in the last one

export function createMeeting() {
  const seats = new Map(); // id -> {card, image, note, votes, name, character}
  let rows = []; // one per sentence: {yes, no}, the faces of those who answered
  let timers = [];
  let isRevealed = false;

  const nameOf = (id) => seats.get(id)?.name ?? 'quelqu’un';
  const face = (id) => picture(`${seats.get(id)?.character ?? 'carotte'}-idle`);

  function addSeat({ id, name, character }) {
    const card = document.createElement('div');
    const image = picture(`${character}-idle`);
    const who = Object.assign(document.createElement('strong'), { textContent: name });
    const note = document.createElement('span');
    const votes = Object.assign(document.createElement('div'), { className: 'pile' });
    card.append(image, who, note, votes);
    seats.set(id, { card, image, note, votes, name, character });
    return card;
  }

  function addLine(line) {
    const item = document.createElement('li');
    const words = document.createElement('p');
    words.append(Object.assign(document.createElement('b'), { textContent: `${nameOf(line.from)} :` }), ` ${tell(line, nameOf)}`);
    const answers = Object.assign(document.createElement('div'), { className: 'said' });
    const row = {};
    for (const [side, text] of [['yes', 'Vrai'], ['no', 'Faux']]) {
      const pile = Object.assign(document.createElement('span'), { hidden: true });
      pile.dataset.side = side;
      row[side] = { pile, text, key: '' };
      answers.append(pile);
    }
    item.append(face(line.from), words, answers);
    $('tv-lines').append(item);
    return row;
  }

  function showLines(lines) {
    for (let i = rows.length; i < lines.length; i++) rows.push(addLine(lines[i]));
    lines.forEach((line, i) => {
      for (const side of ['yes', 'no']) {
        const answer = rows[i][side];
        const key = line[side].join();
        if (answer.key === key) continue;
        answer.key = key;
        answer.pile.hidden = !key;
        answer.pile.replaceChildren(answer.text, ...line[side].map(face));
      }
    });
    $('tv-lines').scrollTop = $('tv-lines').scrollHeight;
  }

  function showVote([voter, target]) {
    const pile = target === BLANK ? $('tv-blank').querySelector('span') : seats.get(target)?.votes;
    if (target === BLANK) $('tv-blank').hidden = false;
    pile?.append(face(voter));
  }

  /** `left` ms remain before the end of the verdict: someone who opens the page late sees all the votes at once,
   * without a sound. */
  function reveal({ votes, ejected }, left, { onVote, onVerdict }) {
    if (isRevealed) return;
    isRevealed = true;
    const time = Math.max(0, left - (VERDICT_MS - VOTES_SHOWN_MS));
    const every = Math.min(VOTE_MS, Math.max(0, time - LAST_VOTE_MS) / Math.max(1, votes.length));
    const isLate = time === 0;
    votes.forEach((vote, i) =>
      timers.push(
        setTimeout(() => {
          showVote(vote);
          if (!isLate) onVote(i);
        }, every * (i + 0.5)),
      ),
    );
    timers.push(setTimeout(() => seats.get(ejected)?.card.toggleAttribute('data-out', true), every * votes.length));
    timers.push(setTimeout(onVerdict, time, isLate));
  }

  return {
    /** `now` is {phase, left, temperature, meeting, night}, `roster` everyone still connected. `onVote` gets the rank of each
     * vote shown, `onVerdict` whether the page was opened too late to see them fall. */
    show(now, roster, { onVote, onVerdict }) {
      const { meeting, temperature } = now;
      const { repairs, lines, dead, voted, verdict } = meeting;
      if ($('tv-meeting').hidden) {
        this.hide();
        const { title, reason } = tellMeeting(meeting, now.night);
        $('tv-meeting-title').textContent = title;
        $('tv-meeting-reason').textContent = reason;
        $('tv-meeting-more').textContent = [`Le frigo est à ${degrees(temperature)}. Objectif : ${COLD} °C.`, tellRepairs(repairs)].filter(Boolean).join(' ');
        $('tv-seats').replaceChildren(...roster.map(addSeat));
        $('tv-meeting').hidden = false;
      }
      const here = new Set(roster.map((p) => p.id));
      let waiting = 0;
      for (const [id, seat] of seats) {
        const isDead = dead.includes(id);
        const gone = !here.has(id);
        const hasVoted = voted.includes(id);
        if (!isDead && !gone && !hasVoted) waiting += 1;
        seat.card.toggleAttribute('data-dead', isDead || gone);
        seat.card.toggleAttribute('data-voted', hasVoted && !verdict);
        const src = `/sprites/${seat.character}-${isDead ? 'dead' : 'idle'}.svg`;
        if (!seat.image.src.endsWith(src)) seat.image.src = src;
        seat.note.textContent = gone ? 'parti' : isDead ? 'éliminé' : hasVoted && !verdict ? 'a voté' : '';
      }
      showLines(lines);
      let note = `Parlez, puis votez sur vos téléphones. On attend encore ${waiting} vote${waiting > 1 ? 's' : ''}.`;
      if (verdict) note = 'Les votes…';
      $('tv-note').textContent = note;
      if (verdict) reveal(verdict, now.left, { onVote, onVerdict });
    },
    hide() {
      timers.forEach(clearTimeout);
      timers = [];
      rows = [];
      isRevealed = false;
      seats.clear();
      $('tv-lines').replaceChildren();
      $('tv-blank').hidden = true;
      $('tv-blank').querySelector('span').replaceChildren();
      $('tv-meeting').hidden = true;
    },
  };
}
