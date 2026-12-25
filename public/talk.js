import { ROOMS, shortName } from '/shared/map.js';
import { PHRASES, canAnswer, tell } from '/shared/speech.js';

const $ = (id) => document.getElementById(id);
const chip = (text, onClick) => {
  const button = Object.assign(document.createElement('button'), { type: 'button', className: 'chip', textContent: text });
  button.addEventListener('click', onClick);
  return button;
};

/**
 * What is said at a meeting, and the ready-made sentences to answer with. `memory` (shared/memory.js)
 * brings to the front what we saw ourselves; everything else can be said too.
 * `onSay` receives {kind, player, room}, `onAnswer` {line, yes}.
 */
export function createTalk({ memory, onSay, onAnswer }) {
  let context = null;
  let draft = null; // the sentence being completed: {kind, player}
  let shown = ''; // what the buttons were made for
  let rows = []; // one per line said: {answers: {yes, no}}
  let timer;
  let following = true; // unless we scrolled up to read again
  $('lines').addEventListener('scroll', () => (following = $('lines').scrollHeight - $('lines').scrollTop - $('lines').clientHeight < 40));
  const follow = () => following && ($('lines').scrollTop = $('lines').scrollHeight);
  new ResizeObserver(follow).observe($('lines')); // the buttons take more or less room, the phone turns

  const nameOf = (id) => context.people.get(id)?.name ?? 'quelqu’un';
  const face = (id) => {
    const person = context.people.get(id);
    return Object.assign(new Image(), { src: `/sprites/${person?.character ?? 'carotte'}-idle.svg`, alt: person?.name ?? '' });
  };

  // --- What has been said

  function addRow(line, index) {
    const { myId } = context;
    const item = document.createElement('li');
    const words = document.createElement('p');
    const who = Object.assign(document.createElement('b'), { textContent: `${line.from === myId ? 'Toi' : nameOf(line.from)} :` });
    words.append(who, ` ${tell(line, nameOf)}`);
    item.toggleAttribute('data-me', line.player === myId);
    const image = face(line.from);
    image.alt = '';
    const answers = {};
    const buttons = document.createElement('div');
    buttons.className = 'answers';
    for (const [side, text] of [['yes', 'Vrai'], ['no', 'Faux']]) {
      const button = Object.assign(document.createElement('button'), { type: 'button', title: `C’est ${text.toLowerCase()}` });
      const heads = document.createElement('span');
      button.append(text, heads);
      button.addEventListener('click', () => onAnswer({ line: index, yes: side === 'yes' }));
      buttons.append(button);
      answers[side] = { button, heads, count: 0 };
    }
    item.append(image, words, buttons);
    $('lines').append(item);
    return { answers };
  }

  function showLines() {
    const { lines, myId, speak } = context;
    for (let i = rows.length; i < lines.length; i++) rows.push(addRow(lines[i], i));
    lines.forEach((line, i) => {
      const open = speak !== null && line.from !== myId && canAnswer(line.kind);
      for (const [side, answer] of Object.entries(rows[i].answers)) {
        const ids = line[side];
        if (answer.count !== ids.length || answer.last !== ids.at(-1)) answer.heads.replaceChildren(...ids.map(face));
        Object.assign(answer, { count: ids.length, last: ids.at(-1) });
        answer.button.disabled = !open;
        answer.button.hidden = !open && !ids.length;
        answer.button.setAttribute('aria-pressed', ids.includes(myId));
      }
    });
  }

  // --- What we can say

  /** Those we saw first, then the others. */
  const sorted = (all, known) => [...known.filter((id) => all.includes(id)), ...all.filter((id) => !known.includes(id))];

  function playerChips() {
    const { people, myId, here, dead } = context;
    const all = [...people.keys()].filter((id) => id !== myId && here.has(id) && (draft.kind === 'saw' || !dead.includes(id)));
    const known = draft.kind === 'attack' ? memory.attackers : draft.kind === 'saw' ? memory.met : [];
    return sorted(all, known).map((id) => {
      const button = chip(nameOf(id), () => complete({ player: id }));
      button.prepend(Object.assign(face(id), { alt: '' }));
      button.toggleAttribute('data-known', known.includes(id));
      return button;
    });
  }

  function roomChips() {
    const known = {
      here: memory.rooms.slice(0, 3),
      saw: [memory.roomOf(draft.player)],
      body: [memory.bodyRoom(context.body?.character)],
    }[draft.kind].filter(Boolean);
    return sorted(Object.keys(ROOMS), known).map((id) => {
      const button = chip(shortName(id), () => complete({ room: id }));
      button.toggleAttribute('data-known', known.includes(id));
      return button;
    });
  }

  function complete(part) {
    draft = { ...draft, ...part };
    if (PHRASES[draft.kind].needs.every((need) => draft[need] !== undefined)) {
      onSay(draft);
      draft = null;
    }
    showChips();
  }

  function phraseChips() {
    const { speak, lines } = context;
    return Object.entries(PHRASES)
      .filter(([kind]) => kind !== 'body' || (speak.body && !lines.some((line) => line.kind === 'body')))
      .map(([kind, { label }]) => {
        const button = chip(label, () => complete({ kind }));
        const free = kind === 'here' && speak.asked;
        button.disabled = performance.now() < context.readyAt || (!speak.left && !free);
        button.toggleAttribute('data-known', kind === 'body' || free);
        return button;
      });
  }

  function showChips() {
    const { speak, readyAt } = context;
    clearTimeout(timer);
    if (!speak || (draft && !speak.left && !(draft.kind === 'here' && speak.asked))) draft = null;
    const wait = speak ? readyAt - performance.now() : 0;
    if (wait > 0) timer = setTimeout(showChips, wait + 20);
    const key = JSON.stringify([draft, speak && { ...speak, wait: wait > 0 }, [...context.here], context.dead, context.lines.some((line) => line.kind === 'body')]);
    if (key === shown) return; // do not take a button away from under a finger
    shown = key;

    $('phrases').hidden = !speak;
    let note = '';
    if (speak && draft) note = PHRASES[draft.kind].label.replace('…', draft.player === undefined ? '…' : ` ${nameOf(draft.player)}…`);
    else if (speak?.asked) note = 'On te demande où tu étais. Répondre ne compte pas.';
    else if (speak) note = speak.left ? `Encore ${speak.left} phrase${speak.left > 1 ? 's' : ''}.` : 'Tu as tout dit. Tu peux encore répondre vrai ou faux.';
    $('talk-note').textContent = note;
    if (!speak) return $('phrases').replaceChildren();
    if (!draft) return $('phrases').replaceChildren(...phraseChips());
    const back = chip('Retour', () => {
      draft = null;
      showChips();
    });
    back.dataset.back = '';
    const asks = PHRASES[draft.kind].needs.find((need) => draft[need] === undefined);
    $('phrases').replaceChildren(...(asks === 'player' ? playerChips() : roomChips()), back);
  }

  return {
    /** A new meeting. */
    open() {
      rows = [];
      draft = null;
      shown = '';
      following = true;
      $('lines').replaceChildren();
    },
    /** The conversation so far. `now` is {lines, speak, readyAt, body, dead, myId, people: id -> {name, character}, here: ids still connected}. */
    show(now) {
      context = now;
      showLines();
      showChips();
      follow();
    },
  };
}
