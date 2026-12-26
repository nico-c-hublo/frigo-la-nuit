import { BLANK } from '/shared/rules.js';
import { createTalk } from './talk.js';
import { picture, tellMeeting, tellRepairs } from './tell.js';

const $ = (id) => document.getElementById(id);
const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;

/** What is said, and the vote. `onVote` receives the id of a player, or BLANK; the rest is for talk.js. */
export function createMeeting({ onVote, ...talking }) {
  const talk = createTalk(talking);
  const cards = new Map(); // id -> {button, image, name, note, votes, character}
  let picked = null;
  let status = null;

  function addCard({ id, name, character }) {
    const button = document.createElement('button');
    const text = document.createElement('span');
    const who = document.createElement('span');
    const note = document.createElement('span');
    const votes = document.createElement('span');
    const image = picture(`${character}-idle`);
    button.type = 'button';
    button.className = 'candidate';
    who.className = 'who';
    note.className = 'note';
    votes.className = 'votes';
    who.textContent = name;
    text.append(who, note);
    text.style.minWidth = 0;
    button.append(image, text, votes);
    button.addEventListener('click', () => {
      picked = id;
      refresh();
    });
    cards.set(id, { button, image, name, note, votes, character });
    return button;
  }

  function refresh() {
    const { meeting, ghost, mates, myId, here, tv } = status;
    const { dead, voted, mine, verdict } = meeting;
    const canVote = !ghost && mine === null && !verdict;
    if (picked !== null && (dead.includes(picked) || !here.has(picked))) picked = null;

    for (const [id, card] of cards) {
      const isDead = dead.includes(id);
      const gone = !here.has(id);
      card.button.toggleAttribute('data-dead', isDead || gone);
      card.button.toggleAttribute('data-mate', mates.includes(id));
      card.button.disabled = !canVote || isDead || gone;
      card.button.setAttribute('aria-pressed', id === (verdict && !tv ? verdict.ejected : (mine ?? picked)));
      const sprite = `/sprites/${card.character}-${isDead ? 'dead' : 'idle'}.svg`;
      if (!card.image.src.endsWith(sprite)) card.image.src = sprite;
      const tags = [];
      if (id === myId) tags.push('toi');
      if (mates.includes(id)) tags.push('complice');
      if (gone) tags.push('parti');
      else if (isDead) tags.push('éliminé');
      else if (voted.includes(id) && !verdict) tags.push('a voté');
      card.note.textContent = tags.join(', ');
    }

    $('vote').hidden = $('vote-blank').hidden = !canVote;
    $('vote').disabled = picked === null;
    $('vote').textContent = picked === null ? 'Voter' : `Voter contre ${cards.get(picked).name}`;
    const waiting = [...here].filter((id) => !dead.includes(id) && !voted.includes(id)).length;
    let note = 'Parlez, puis choisis quelqu’un. Le vote est définitif.';
    if (verdict) note = tv ? 'Les votes s’affichent sur la télé.' : 'Résultat du vote';
    else if (ghost) note = 'Les fantômes assistent à la réunion, sans parler ni voter.';
    else if (mine !== null) note = `Vote enregistré. On attend encore ${plural(waiting, 'joueur', 'joueurs')}.`;
    if ($('meeting-note').textContent !== note) $('meeting-note').textContent = note;
  }

  function showVotes({ votes }) {
    const pile = (target) =>
      votes
        .filter(([voter, against]) => against === target && cards.has(voter))
        .map(([voter]) => Object.assign(picture(`${cards.get(voter).character}-idle`), { alt: cards.get(voter).name }));
    for (const [id, card] of cards) card.votes.replaceChildren(...pile(id));
    const blanks = pile(BLANK);
    $('blank-votes').replaceChildren(...(blanks.length ? ['Blanc', ...blanks] : []));
  }

  $('vote').addEventListener('click', () => picked !== null && onVote(picked));
  $('vote-blank').addEventListener('click', () => onVote(BLANK));

  return {
    /**
     * `now` is {meeting, ghost, mates, myId, readyAt: when we may speak again, tv: is there one?}, `roster` everyone
     * still connected. The TV keeps the pleasure of revealing the votes.
     */
    show(now, roster) {
      status = { ...now, here: new Set(roster.keys()) };
      const { body, repairs, verdict } = now.meeting;
      if ($('meeting').hidden) {
        picked = null;
        cards.clear();
        $('ballot').replaceChildren(...[...roster.values()].map(addCard));
        talk.open();
        $('blank-votes').replaceChildren();
        const { title, reason } = tellMeeting(now.meeting);
        $('meeting-title').textContent = title;
        $('meeting-reason').textContent = reason;
        $('meeting-repairs').textContent = tellRepairs(repairs);
        $('meeting').hidden = false;
        $('meeting').scrollTop = 0;
      }
      refresh();
      const { lines, speak, dead } = now.meeting;
      const { myId, readyAt } = now;
      talk.show({ lines, speak, readyAt, body, dead, myId, people: cards, here: status.here });
      if (verdict && !now.tv) showVotes(verdict);
    },
    hide() {
      $('meeting').hidden = true;
    },
    temperature(text) {
      if ($('meeting-temperature').textContent !== text) $('meeting-temperature').textContent = text;
    },
    clock(text) {
      if ($('meeting-clock').textContent !== text) $('meeting-clock').textContent = text;
    },
  };
}
