// What only the TV of the computer that runs the game can do: prepare the round and start it, with a controller,
// the arrows of a keyboard or a mouse. The server decides which TV that is, with its message 'lead'.
import { MODES } from '/shared/modes.js';
import { icon } from '../icons.js';
import { MODE_SIGNS } from '../pictograms.js';

const $ = (id) => document.getElementById(id);
const setText = (node, text) => node.textContent !== text && (node.textContent = text);
const NUDGE = [{ translate: '-0.5vw' }, { translate: '0.4vw' }, { translate: '0' }]; // « no », without a word

export function createLead({ send, onFilm }) {
  let powers = null; // {bots, most, canQuit}; null: this TV only watches
  let table = { mode: 'classic', unseen: false, missing: 0, hasFilm: false };

  const invite = (count) => {
    if (count < 0 || count > powers.most) return refuse($('lead-bots'));
    send({ t: 'bots', id: count });
  };
  const choose = (unseen) => send({ t: 'unseen', id: unseen });
  const change = (step) => {
    const modes = Object.keys(MODES);
    send({ t: 'mode', id: modes[(modes.indexOf(table.mode) + step + modes.length) % modes.length] });
  };
  const start = () => (table.missing > 0 ? refuse($('lead-start')) : send({ t: 'start' }));

  // From top to bottom.
  const LINES = [
    { node: $('lead-bots'), left: () => invite(powers.bots - 1), right: () => invite(powers.bots + 1), ok: () => invite(powers.bots + 1) },
    { node: $('lead-mode'), left: () => change(-1), right: () => change(1), ok: () => change(1) },
    { node: $('lead-rule'), left: () => choose(false), right: () => choose(true), ok: () => choose(!table.unseen) },
    { node: $('lead-start'), ok: start },
    { node: $('lead-film'), ok: onFilm },
  ];
  let current = LINES[0];

  function refuse(node) {
    node.animate(NUDGE, 220);
  }

  function select(line) {
    current = line;
    for (const { node } of LINES) node.toggleAttribute('data-current', node === line.node);
  }

  function move(step) {
    const shown = LINES.filter(({ node }) => !node.hidden);
    const next = shown[shown.indexOf(current) + step];
    if (next) select(next);
  }

  function draw() {
    $('lead').hidden = !powers;
    document.body.toggleAttribute('data-lead', Boolean(powers));
    if (!powers) return;
    const { bots, most } = powers;
    setText($('lead-bots').querySelector('output'), String(bots));
    $('lead-bots').setAttribute('aria-valuenow', bots);
    $('lead-bots').setAttribute('aria-valuemax', most);
    $('lead-bots').querySelector('[data-step="-1"]').toggleAttribute('data-off', bots === 0);
    $('lead-bots').querySelector('[data-step="1"]').toggleAttribute('data-off', bots >= most);
    if ($('lead-mode').dataset.mode !== table.mode) {
      $('lead-mode').dataset.mode = table.mode;
      $('lead-mode').replaceChildren('Mode', icon(MODE_SIGNS[table.mode]), MODES[table.mode].title);
    }
    $('lead-rule').hidden = Boolean(MODES[table.mode].isSilent); // no witness can see anything there
    if ($('lead-rule').getAttribute('aria-checked') !== String(table.unseen)) {
      $('lead-rule').setAttribute('aria-checked', table.unseen);
      const jaws = icon('bite');
      if (table.unseen) jaws.append(icon('never', 'over'));
      $('lead-rule').replaceChildren(icon('eye'), icon('go'), jaws, table.unseen ? 'Sans témoin' : 'Devant témoin');
    }
    $('lead-start').setAttribute('aria-disabled', table.missing > 0);
    $('lead-film').hidden = !table.hasFilm;
    $('lead-quit').hidden = !powers.canQuit;
    if (current.node.hidden) select(LINES[0]);
  }

  $('lead-bots').prepend(icon('bot'));
  $('lead-start').prepend(icon('play'));
  $('lead-film').prepend(icon('tv'));
  select(current);
  for (const line of LINES) {
    line.node.addEventListener('focus', () => select(line));
    line.node.addEventListener('click', ({ target }) => {
      select(line);
      if (line.node !== $('lead-bots')) return line.ok();
      const step = Number(target.closest('[data-step]')?.dataset.step ?? 0);
      if (step) invite(powers.bots + step);
    });
  }

  return {
    /** Does this TV lead? */
    get isOn() {
      return powers !== null;
    },
    get canQuit() {
      return Boolean(powers?.canQuit);
    },
    /** What the server allows; null when the connection is lost. */
    allow(message) {
      powers = message;
      draw();
    },
    refresh(news) {
      table = news;
      draw();
    },
    /** One of the words of tv/pad.js. */
    act(word) {
      if (word === 'up' || word === 'down') move(word === 'up' ? -1 : 1);
      else if (word === 'start') start();
      else current[word]?.();
      current.node.focus({ preventScroll: true }); // Enter was perhaps still for a button that was clicked
    },
  };
}
