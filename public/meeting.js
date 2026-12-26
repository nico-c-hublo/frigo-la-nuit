import { BLANK, COLD, WARM } from '/shared/rules.js';
import { icon } from './icons.js';
import { object, spoken, strip } from './pictograms.js';
import { createTalk } from './talk.js';
import { degrees, picture, tellMeeting, tellRepairs } from './tell.js';

const $ = (id) => document.getElementById(id);
function label(element, text) {
  element.title = text;
  element.setAttribute('aria-label', text);
}

/** Who called, and why. */
const reasonOf = ({ caller, body }) =>
  !caller ? [icon('moon'), icon('go'), object('minuteur')] : body ? [picture(`${caller.character}-idle`), icon('alarm'), picture(`${body.character}-dead`)] : [picture(`${caller.character}-idle`), object('minuteur')];

/** Who repaired what: a clue, and an alibi. */
const repairOf = ({ kind, by }) =>
  strip(...by.map((p) => Object.assign(picture(`${p.character}-idle`), { title: p.name })), icon('go'), object(kind === 'door' ? 'haute' : 'ampoule'), icon('check'));

/** Where the vote sends. */
const exit = (mode) => (mode === 'contamination' ? icon('freezer') : picture('poubelle'));

/** What is said, and the vote. `onVote` receives the id of a player, or BLANK; the rest is for talk.js. */
export function createMeeting({ onVote, ...talking }) {
  const talk = createTalk(talking);
  const cards = new Map(); // id -> {button, image, name, marks, votes, character}
  let picked = null;
  let status = null;

  function addCard({ id, name, character }) {
    const button = document.createElement('button');
    const who = document.createElement('span');
    const votes = document.createElement('span');
    const marks = document.createElement('span');
    const image = picture(`${character}-idle`);
    button.type = 'button';
    button.className = 'candidate';
    who.className = 'who';
    votes.className = 'votes';
    marks.className = 'marks';
    who.textContent = name;
    button.append(image, who, marks, votes);
    button.addEventListener('click', () => {
      picked = id;
      refresh();
    });
    cards.set(id, { button, image, name, marks, votes, character });
    return button;
  }

  function refresh() {
    const { meeting, mode, ghost, mates, source, marked, myId, here, tv } = status;
    const { dead, voted, mine, verdict } = meeting;
    const canVote = !ghost && mine === null && !verdict;
    if (picked !== null && (dead.includes(picked) || !here.has(picked))) picked = null;

    for (const [id, card] of cards) {
      const isDead = dead.includes(id);
      const gone = !here.has(id);
      card.button.toggleAttribute('data-dead', isDead || gone);
      card.button.toggleAttribute('data-me', id === myId);
      card.button.toggleAttribute('data-mate', mates.includes(id));
      card.button.disabled = !canVote || isDead || gone;
      card.button.setAttribute('aria-pressed', id === (verdict && !tv ? verdict.ejected : (mine ?? picked)));
      const sprite = `/sprites/${card.character}-${isDead ? 'dead' : 'idle'}.svg`;
      if (!card.image.src.endsWith(sprite)) card.image.src = sprite;
      const isMate = mates.includes(id);
      const hasVoted = !gone && !isDead && voted.includes(id) && !verdict;
      const isSource = id === source && isMate;
      const isSick = isSource || marked.includes(id);
      const key = `${isMate} ${isSick} ${hasVoted}`;
      if (card.key !== key) {
        card.key = key;
        card.marks.replaceChildren(...(isSick ? [icon('sick')] : isMate ? [icon('mould')] : []), ...(hasVoted ? [icon('check')] : []));
      }
      const state = [id === myId && 'toi', isSource ? 'la souche' : isMate && 'complice', marked.includes(id) && 'contaminé', gone ? 'parti' : isDead ? 'éliminé' : hasVoted && 'a voté'].filter(Boolean);
      card.button.title = [card.name, ...state].join(', ');
    }

    $('vote').hidden = $('vote-blank').hidden = !canVote;
    const chosen = cards.get(picked);
    $('vote').disabled = !chosen;
    if ($('vote').dataset.for !== String(picked)) {
      $('vote').dataset.for = picked;
      $('vote').replaceChildren(exit(mode), chosen ? picture(`${chosen.character}-idle`) : icon('ask'));
      label($('vote'), chosen ? `Voter contre ${chosen.name}. Le vote est définitif.` : 'Choisis d’abord quelqu’un');
    }
    const waiting = [...here].filter((id) => !dead.includes(id) && !voted.includes(id));
    showNote({ verdict, ghost, mine, tv, waiting, mode });
  }

  /** Once there is nothing left to press: whom we voted against, and who is still thinking. */
  function showNote({ verdict, ghost, mine, tv, waiting, mode }) {
    let [text, drawings] = ['', []];
    if (verdict) {
      if (tv) [text, drawings] = ['Les votes s’affichent sur la télé', [icon('tv')]];
    } else if (ghost) {
      [text, drawings] = ['Les fantômes assistent à la réunion, sans parler ni voter', [picture(`${cards.get(status.myId)?.character}-ghost`), icon('eye')]];
    } else if (mine !== null) {
      const against = mine === BLANK ? icon('never') : picture(`${cards.get(mine)?.character}-idle`);
      const faces = waiting.map((id) => picture(`${cards.get(id)?.character}-idle`, 'waiting'));
      [text, drawings] = ['Ton vote est enregistré', [exit(mode), against, icon('check'), ...faces]];
    }
    const key = `${text} ${mine} ${waiting}`;
    if ($('meeting-note').dataset.key === key) return;
    $('meeting-note').dataset.key = key;
    $('meeting-note').replaceChildren(...drawings, spoken(text));
  }

  function showVotes({ votes }) {
    const pile = (target) =>
      votes
        .filter(([voter, against]) => against === target && cards.has(voter))
        .map(([voter]) => Object.assign(picture(`${cards.get(voter).character}-idle`), { alt: cards.get(voter).name }));
    for (const [id, card] of cards) card.votes.replaceChildren(...pile(id));
    const blanks = pile(BLANK);
    $('blank-votes').replaceChildren(...(blanks.length ? [icon('never'), ...blanks] : []));
  }

  label($('vote-blank'), 'Voter blanc');
  $('vote').addEventListener('click', () => picked !== null && onVote(picked));
  $('vote-blank').addEventListener('click', () => onVote(BLANK));

  return {
    /**
     * `now` is {mode, night, meeting, temperature, ghost, mates, source, marked, myId, readyAt: when we may speak again, tv: is there one?}, `roster`
     * everyone still connected. The TV keeps the pleasure of revealing the votes.
     */
    show(now, roster) {
      status = { ...now, here: new Set(roster.keys()) };
      const { body, repairs, verdict } = now.meeting;
      if ($('meeting').hidden) {
        picked = null;
        delete $('vote').dataset.for;
        delete $('meeting-note').dataset.key;
        cards.clear();
        $('ballot').replaceChildren(...[...roster.values()].map(addCard));
        talk.open();
        $('blank-votes').replaceChildren();
        $('vote-blank').replaceChildren(exit(now.mode), icon('never'));
        const { title, reason } = tellMeeting(now.meeting, now.night);
        $('meeting-title').replaceChildren(...reasonOf(now.meeting), spoken(`${title}. ${reason}`));
        $('meeting-title').title = reason;
        $('meeting-cold').style.setProperty('--cold', (WARM - now.temperature) / (WARM - COLD));
        label($('meeting-cold'), `Le frigo est à ${degrees(now.temperature)}. Objectif : ${COLD} °C.`);
        $('meeting-repairs').replaceChildren(...repairs.map(repairOf));
        $('meeting-repairs').title = tellRepairs(repairs);
        $('meeting').hidden = false;
        $('meeting').scrollTop = 0;
      }
      refresh();
      const { lines, speak, dead } = now.meeting;
      const { myId, readyAt } = now;
      talk.show({ mode: now.mode, lines, speak, readyAt, body, dead, myId, people: cards, here: status.here });
      if (verdict && !now.tv) showVotes(verdict);
    },
    hide() {
      $('meeting').hidden = true;
    },
    /** The time left, from 1 to 0. */
    clock: (share) => $('meeting-clock').style.setProperty('--left', Math.max(0, share)),
  };
}
