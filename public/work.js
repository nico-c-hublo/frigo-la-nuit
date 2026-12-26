// The panel in which a task is done. The game goes on behind it.
import { MIN_WORK_MS } from '/shared/rules.js';
import { PLACES } from '/shared/sabotage.js';
import { TASKS } from '/shared/tasks.js';
import { createDemo } from './demo.js';
import { GAMES } from './games.js';
import { icon } from './icons.js';
import { object, spoken } from './pictograms.js';

const $ = (id) => document.getElementById(id);
const PRAISE_MS = 800;

/** `onStart` and `onDone` receive the id of the task, or of the bulb to change; `onPraise` too, as soon as the gesture is right, with where it was made. */
export function createWork({ onStart, onDone, onPraise }) {
  const svg = $('task-game');
  let current = null; // {id, game, demo, openedAt, finished}
  let pointer = null;
  let closing = null;
  $('task-done').append(icon('check'), spoken('Mission accomplie'));

  const point = (event) => {
    const box = svg.getBoundingClientRect();
    return { x: ((event.clientX - box.left) / box.width) * 320, y: ((event.clientY - box.top) / box.height) * 320 };
  };
  const tell = (what, event) => {
    if (!current || current.finished) return;
    current.demo.touch();
    current.game[what]?.(point(event));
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
    current.demo.touch();
    $('task-done').hidden = false;
    $('task').dataset.done = true;
    const { left, top, width, height } = svg.getBoundingClientRect();
    onPraise(id, { x: left + width / 2, y: top + height / 2, w: width, h: height });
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
    start(id) {
      close();
      const { play, hint } = GAMES[id];
      const { title } = TASKS[id] ?? PLACES[id];
      $('task-title').replaceChildren(object(TASKS[id]?.stops[0].at ?? id), spoken(`${title}. ${hint}`));
      $('task-title').title = title;
      $('task-done').hidden = true;
      delete $('task').dataset.done;
      $('task').hidden = false;
      current = { id, openedAt: performance.now(), finished: false };
      current.game = play(svg, finish);
      current.demo = createDemo(svg, current.game.demo);
      onStart(id);
    },
    close,
    frame(seconds) {
      if (!current || current.finished) return;
      current.game.frame?.(seconds);
      if (pointer === null) current?.demo.frame(seconds);
    },
  };
}
