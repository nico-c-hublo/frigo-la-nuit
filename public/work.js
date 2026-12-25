// The panel in which a task is done. The game goes on behind it.
import { MIN_WORK_MS } from '/shared/rules.js';
import { GAMES } from './games.js';

const $ = (id) => document.getElementById(id);
const PRAISE_MS = 800;

/** `onStart` and `onDone` receive the id of the task, or of the bulb to change. */
export function createWork({ onStart, onDone }) {
  const svg = $('task-game');
  let current = null; // {id, game, openedAt, finished}
  let pointer = null;
  let closing = null;

  const point = (event) => {
    const box = svg.getBoundingClientRect();
    return { x: ((event.clientX - box.left) / box.width) * 320, y: ((event.clientY - box.top) / box.height) * 320 };
  };
  const tell = (what, event) => {
    if (current && !current.finished) current.game[what]?.(point(event));
  };
  svg.addEventListener('pointerdown', (event) => {
    if (pointer !== null) return;
    event.preventDefault();
    pointer = event.pointerId;
    svg.setPointerCapture(pointer);
    tell('down', event);
  });
  svg.addEventListener('pointermove', (event) => event.pointerId === pointer && tell('move', event));
  for (const type of ['pointerup', 'pointercancel']) {
    svg.addEventListener(type, (event) => {
      if (event.pointerId !== pointer) return;
      pointer = null;
      tell('up', event);
    });
  }

  function finish() {
    const { id, openedAt } = current;
    if (current.finished) return;
    current.finished = true;
    $('task-hint').textContent = 'Mission accomplie !';
    $('task').dataset.done = true;
    // The server refuses what was done too fast to be true.
    const early = Math.max(0, openedAt + MIN_WORK_MS + 150 - performance.now());
    setTimeout(onDone, early, id);
    closing = setTimeout(close, Math.max(PRAISE_MS, early));
  }

  function close() {
    clearTimeout(closing);
    current = null;
    pointer = null;
    $('task').hidden = true;
    svg.replaceChildren();
  }
  $('task-close').addEventListener('click', close);
  $('task').addEventListener('pointerdown', (event) => event.target === $('task') && close());

  return {
    get open() {
      return current !== null;
    },
    /** What is being done, until it is finished. */
    get id() {
      return current && !current.finished ? current.id : null;
    },
    start(id, title) {
      close();
      const { play, hint } = GAMES[id];
      $('task-title').textContent = title;
      $('task-hint').textContent = hint;
      delete $('task').dataset.done;
      $('task').hidden = false;
      current = { id, openedAt: performance.now(), finished: false };
      current.game = play(svg, finish);
      onStart(id);
    },
    close,
    frame(seconds) {
      if (current && !current.finished) current.game.frame?.(seconds);
    },
  };
}
