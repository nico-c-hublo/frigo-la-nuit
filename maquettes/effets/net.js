// In place of the network of the game: the page around this one runs the rules, and speaks to it by messages.
import { CHOSEN, strength } from './effects/chosen.js';

const page = document.body.classList.contains('tv') ? 'tv' : 'phone';
const up = (message) => parent.postMessage({ page, ...message }, '*');
const $ = (id) => document.getElementById(id);
const pressed = new Set();

const ORDERS = {
  choose: ({ key, value }) => (CHOSEN[key] = value),
  level: ({ value }) => (strength.of = value),
  /** Comes in with this character. */
  join({ name, number }) {
    $('name').value = name;
    $('characters').children[number].click();
    $('enter').click();
  },
  alone: ({ value }) => (globalThis.isAlone = value),
  tap: () => $('thing').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })),
  /** Walks: the keys that must be down. */
  keys({ codes }) {
    for (const code of [...pressed]) if (!codes.includes(code)) press('keyup', code);
    for (const code of codes) if (!pressed.has(code)) press('keydown', code);
  },
  skipNotice: () => $('notice').dispatchEvent(new PointerEvent('pointerdown')),
  idle: ({ name, how }) => globalThis.effects.idle(name, how),
  cat: ({ name, how }) => globalThis.effects.cat[name](how),
  sound({ value }) {
    if (value === (document.body.dataset.sound === 'on')) return;
    if (document.body.dataset.sound === 'locked') document.body.click();
    else $('tv-sound').click();
  },
};
function press(type, code) {
  pressed[type === 'keydown' ? 'add' : 'delete'](code);
  dispatchEvent(new KeyboardEvent(type, { code, key: code }));
}

if (page === 'phone') {
  // An iPhone or a computer does not vibrate: the page around shows it instead.
  const real = navigator.vibrate?.bind(navigator);
  Object.defineProperty(navigator, 'vibrate', {
    configurable: true,
    value(pattern) {
      up({ t: 'buzz', pattern });
      return real?.(pattern) ?? false;
    },
  });
  for (const type of ['pointerdown', 'keydown']) addEventListener(type, (event) => event.isTrusted && up({ t: 'human' }), true);
}

export function connect(handlers) {
  addEventListener('message', ({ source, data }) => {
    if (source !== parent) return;
    if (data.order) ORDERS[data.order](data);
    else handlers[data.t]?.(data);
  });
  setTimeout(() => up({ t: 'ready' }));
  return (message) => up({ t: 'says', message });
}
