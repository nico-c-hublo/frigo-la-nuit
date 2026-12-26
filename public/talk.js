import { ROOMS, shortName } from '/shared/map.js';
import { SAY_EACH } from '/shared/rules.js';
import { PHRASES, canAnswer, phrasesOf, tell } from '/shared/speech.js';
import { icon } from './icons.js';
import { SIGNS, roomTile, sign, spell, spoken } from './pictograms.js';

const $ = (id) => document.getElementById(id);
/** A drawing, and one or two words under it for those who read. `title` says it in full. */
const chip = (drawing, word, onClick, title = word) => {
  const button = Object.assign(document.createElement('button'), { type: 'button', className: 'chip', title });
  button.append(drawing, word);
  button.addEventListener('click', onClick);
  return button;
};

/**
 * What is said at a meeting, in drawings, and the ready-made sentences to answer with. `memory` (shared/memory.js)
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
  const characterOf = (id) => context.people.get(id)?.character ?? 'carotte';
  const face = (id) => {
    const person = context.people.get(id);
    return Object.assign(new Image(), { src: `/sprites/${characterOf(id)}-idle.svg`, alt: person?.name ?? '' });
  };

  // --- What has been said

  function addRow(line, index) {
    const { myId } = context;
    const item = document.createElement('li');
    const words = document.createElement('p');
    const who = Object.assign(document.createElement('b'), { textContent: `${line.from === myId ? 'Toi' : nameOf(line.from)} :` });
    words.append(who, ...spell(line, characterOf, context.body?.character), spoken(tell(line, nameOf)));
    words.title = tell(line, nameOf);
    item.toggleAttribute('data-me', line.player === myId);
    const image = face(line.from);
    image.alt = '';
    const answers = {};
    const buttons = document.createElement('div');
    buttons.className = 'answers';
    for (const [side, text] of [['yes', 'Vrai'], ['no', 'Faux']]) {
      const button = Object.assign(document.createElement('button'), { type: 'button', title: `C’est ${text.toLowerCase()}` });
      const heads = document.createElement('span');
      button.setAttribute('aria-label', button.title);
      button.append(icon(side), heads);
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
      const button = chip(Object.assign(face(id), { alt: '' }), nameOf(id), () => complete({ player: id }));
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
      const button = chip(roomTile(id), shortName(id), () => complete({ room: id }));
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
    const { speak, lines, mode } = context;
    return phrasesOf(mode)
      .filter((kind) => kind !== 'body' || (speak.body && !lines.some((line) => line.kind === 'body')))
      .map((kind) => {
        const button = chip(sign(kind, context.body?.character), SIGNS[kind].word, () => complete({ kind }), PHRASES[kind].label);
        const free = kind === 'here' && speak.asked;
        button.disabled = performance.now() < context.readyAt || (!speak.left && !free);
        button.toggleAttribute('data-known', kind === 'body' || free);
        return button;
      });
  }

  /** The sentence being made, with what it still needs; or how many are left. */
  function showNote() {
    const { speak, body } = context;
    const node = $('talk-note');
    node.toggleAttribute('data-asked', Boolean(speak?.asked && !draft));
    if (!speak) return node.replaceChildren();
    if (draft) return node.replaceChildren(...spell(draft, characterOf, body?.character), icon('ask'), spoken(PHRASES[draft.kind].label));
    const dots = Array.from({ length: SAY_EACH }, (_, i) => {
      const dot = document.createElement('i');
      dot.toggleAttribute('data-spent', i >= speak.left);
      return dot;
    });
    const words = speak.asked ? 'On te demande où tu étais. Répondre ne compte pas.' : `Encore ${speak.left} phrase${speak.left > 1 ? 's' : ''}.`;
    node.replaceChildren(...(speak.asked ? [icon('ask'), icon('go'), icon('pin')] : dots), spoken(words));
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
    showNote();
    if (!speak) return $('phrases').replaceChildren();
    delete $('phrases').dataset.asks;
    if (!draft) return $('phrases').replaceChildren(...phraseChips());
    const back = chip(icon('back'), 'Retour', () => {
      draft = null;
      showChips();
    });
    back.dataset.back = '';
    const asks = PHRASES[draft.kind].needs.find((need) => draft[need] === undefined);
    $('phrases').dataset.asks = asks;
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
    /** The conversation so far. `now` is {mode, lines, speak, readyAt, body, dead, myId, people: id -> {name, character}, here: ids still connected}. */
    show(now) {
      context = now;
      showLines();
      showChips();
      follow();
    },
  };
}
