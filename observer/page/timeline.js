// The whole round at a glance: one lane per player, what they were doing, and the turning points.
import { TITLE_FONT } from '/floor.js';
import { COLD, WARM } from '/shared/rules.js';
import { TASKS } from '/shared/tasks.js';
import { ACTIVITY, Recording, lastBefore } from './recording.js';
import { clock, planText } from './words.js';

const GUTTER = 128; // faces and names
const RIGHT = 14;
const AXIS = 20;
const COOLING = 26; // height of the temperature lane
const LANE = 21;
const SHORTEST = 60_000; // a round that has just begun does not fill the width

const TEXT = '#EDF6FA';
const MUTED = '#A3BCC8';
const HAIRLINE = 'rgb(255 255 255 / 0.09)';
const YOLK = '#FFB703';
const DANGER = '#EB6263';
const PANEL = '#132A36';
const BLUE = '#338CED';
const MOULD = '#1F9D62';
const ICE = '#A9D8EA';
const BARS = {
  [ACTIVITY.still]: { colour: '#6F93A3', thick: 1 },
  [ACTIVITY.walk]: { colour: '#6F93A3', thick: 4 },
  [ACTIVITY.work]: { colour: BLUE, thick: 12 },
  [ACTIVITY.hunt]: { colour: DANGER, thick: 12 },
};
const NAMES = {
  [ACTIVITY.still]: 'Immobile',
  [ACTIVITY.walk]: 'En déplacement',
  [ACTIVITY.work]: 'En mission',
  [ACTIVITY.hunt]: 'En chasse',
};

/** `onSeek` receives a time, `onSelect` the id of a player. */
export function createTimeline(canvas, tip, stamp, { onSeek, onSelect }) {
  const ctx = canvas.getContext('2d');
  let recording = new Recording();
  let lanes = []; // the players, from top to bottom
  let hover = null; // {x, y}
  let width = 0;
  let height = 0;

  const from = () => recording.start;
  const span = () => Math.max(SHORTEST, recording.end - from());
  const plot = () => width - GUTTER - RIGHT;
  const xOf = (at) => GUTTER + ((at - from()) / span()) * plot();
  const timeAt = (x) => Math.max(from(), Math.min(recording.end, from() + ((x - GUTTER) / plot()) * span()));
  const laneTop = (i) => AXIS + COOLING + i * LANE;
  const laneAt = (y) => lanes[Math.floor((y - AXIS - COOLING) / LANE)];

  function fit() {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const wanted = AXIS + COOLING + Math.max(4, lanes.length) * LANE + 6;
    if (canvas.style.height !== `${wanted}px`) canvas.style.height = `${wanted}px`;
    width = canvas.clientWidth;
    height = wanted;
    const [w, h] = [Math.round(width * ratio), Math.round(height * ratio)];
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function drawAxis(cursor) {
    const step = [5, 10, 15, 30, 60, 120, 300, 600].find((s) => (span() / 1000 / s) * 64 < plot()) ?? 1200;
    ctx.font = '500 11px Nunito, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let t = 0; t * 1000 <= span(); t += step) {
      const x = Math.round(xOf(from() + t * 1000)) + 0.5;
      ctx.fillStyle = HAIRLINE;
      ctx.fillRect(x, AXIS - 3, 1, height - AXIS);
      ctx.fillStyle = MUTED;
      if (Math.abs(x - xOf(cursor)) > 36) ctx.fillText(clock(t * 1000), x, AXIS / 2 + 1);
    }
  }

  function drawMeetings() {
    recording.phases.forEach(({ at, phase }, i) => {
      if (phase !== 'meeting' && phase !== 'verdict') return;
      const to = recording.phases[i + 1]?.at ?? recording.end;
      ctx.fillStyle = `rgb(255 183 3 / ${phase === 'meeting' ? 0.17 : 0.09})`;
      ctx.fillRect(xOf(at), AXIS, xOf(to) - xOf(at), height - AXIS - 4);
    });
  }

  function drawSabotages() {
    ctx.fillStyle = 'rgb(235 98 99 / 0.22)';
    for (const { at, to } of recording.sabotages) {
      const x = xOf(at);
      ctx.fillRect(x, AXIS, Math.max(2, xOf(Math.min(to, recording.end)) - x), height - AXIS - 4);
    }
  }

  /** The colder, the higher: the healthy win when it reaches the top. */
  function drawCooling() {
    const bottom = AXIS + COOLING - 4;
    const y = (temperature) => bottom - ((WARM - temperature) / (WARM - COLD)) * (COOLING - 7);
    ctx.fillStyle = MUTED;
    ctx.font = '500 12px Nunito, system-ui, sans-serif';
    ctx.textAlign = 'left';
    stamp(ctx, 'decor/thermostat', 13, AXIS + 3, 17, 19);
    ctx.fillText('Froid', 36, AXIS + COOLING / 2);
    ctx.beginPath();
    ctx.moveTo(xOf(from()), bottom);
    let previous = null;
    let last = y(WARM);
    for (const { at, temperature } of recording.frames) {
      if (temperature === previous) continue;
      const x = xOf(at);
      ctx.lineTo(x, last);
      last = y(temperature);
      ctx.lineTo(x, last);
      previous = temperature;
    }
    ctx.lineTo(xOf(recording.end), last);
    ctx.strokeStyle = BLUE;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.lineTo(xOf(recording.end), bottom);
    ctx.lineTo(xOf(from()), bottom);
    ctx.fillStyle = 'rgb(51 140 237 / 0.18)';
    ctx.fill();
  }

  function drawLane(player, i, selected, cursor) {
    const own = recording.trackOf(player.id);
    const top = laneTop(i);
    const middle = top + LANE / 2;
    if (player.id === selected) {
      ctx.fillStyle = 'rgb(255 255 255 / 0.08)';
      ctx.fillRect(4, top, width - 8, LANE);
    }
    const dead = own.diedAt <= cursor;
    stamp(ctx, `${player.character}-${recording.isMould(player.id, cursor) ? 'mould' : dead ? 'ghost' : 'idle'}`, 12, top + 0.5, 19, 20);
    ctx.font = `600 13px ${TITLE_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = dead ? MUTED : TEXT;
    ctx.fillText(player.name, 36, middle + 1, GUTTER - 44);
    for (const { at, to, activity } of own.spans) {
      const { colour, thick } = BARS[activity];
      const [x1, x2] = [xOf(at), xOf(to)];
      ctx.fillStyle = colour;
      ctx.globalAlpha = at >= own.diedAt ? 0.4 : 1;
      if (thick > 4 && x2 - x1 > 5) {
        ctx.beginPath();
        ctx.roundRect(x1 + 0.5, middle - thick / 2, x2 - x1 - 1, thick, 3);
        ctx.fill();
      } else ctx.fillRect(x1, middle - thick / 2, Math.max(1, x2 - x1), thick);
    }
    ctx.globalAlpha = 1;
  }

  function drawEvents() {
    const row = (id) => laneTop(lanes.findIndex((p) => p.id === id)) + LANE / 2;
    for (const entry of recording.events) {
      const x = xOf(entry.at);
      if (entry.kind === 'kill') {
        const [y1, y2] = [row(entry.who), row(entry.target)];
        ctx.fillStyle = DANGER;
        ctx.fillRect(x - 1, Math.min(y1, y2), 2, Math.abs(y2 - y1));
        dot(x, y1, 5, DANGER);
        face(x, y2, recording.players.get(entry.target), 'dead');
      } else if (entry.kind === 'report' || entry.kind === 'bell') {
        ctx.fillStyle = YOLK;
        ctx.fillRect(x - 1, AXIS, 2, height - AXIS - 4);
        dot(x, row(entry.who), 5, YOLK);
      } else if (entry.kind === 'infect') {
        const [y1, y2] = [row(entry.who), row(entry.target)];
        ctx.fillStyle = MOULD;
        ctx.fillRect(x - 1, Math.min(y1, y2), 2, Math.abs(y2 - y1));
        dot(x, y1, 4, MOULD);
        dot(x, y2, 6, MOULD);
      } else if (entry.kind === 'turn') {
        face(x, row(entry.who), recording.players.get(entry.who), 'mould');
      } else if (entry.kind === 'ring') {
        ctx.fillStyle = YOLK;
        ctx.fillRect(x - 1, AXIS, 2, height - AXIS - 4);
      } else if (entry.kind === 'verdict' && entry.ejected !== null) {
        face(x, row(entry.ejected), recording.players.get(entry.ejected), entry.wasMould ? 'mould' : entry.isFrozen ? 'idle' : 'dead', entry.isFrozen ? ICE : undefined);
      }
    }
  }
  function dot(x, y, radius, colour) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.fillStyle = colour;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = PANEL;
    ctx.stroke();
  }
  function face(x, y, player, pose, colour = '#fff') {
    dot(x, y, 10, colour);
    stamp(ctx, `${player.character}-${pose}`, x - 8, y - 8.5, 16, 16.7);
  }

  function drawCursor(at) {
    const x = xOf(at);
    ctx.fillStyle = '#fff';
    ctx.fillRect(x - 1, AXIS - 2, 2, height - AXIS - 2);
    ctx.font = `600 12px ${TITLE_FONT}`;
    const label = clock(at - from());
    const w = ctx.measureText(label).width + 14;
    const left = Math.min(width - w - 2, x - w / 2);
    ctx.beginPath();
    ctx.roundRect(left, 1, w, 18, 9);
    ctx.fill();
    ctx.fillStyle = PANEL;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, left + w / 2, 11);
  }

  function showTip() {
    const player = hover && hover.x >= GUTTER && hover.x <= xOf(recording.end) ? laneAt(hover.y) : null;
    tip.hidden = !player;
    if (!player) return;
    const at = timeAt(hover.x);
    const own = recording.trackOf(player.id);
    const spanNow = own.spans[lastBefore(own.spans, at)];
    const plan = own.plans[lastBefore(own.plans, at)];
    const work = own.work[lastBefore(own.work, at)];
    const lines = [
      ['b', `${player.name}, ${clock(at - from())}`],
      ['span', NAMES[spanNow?.activity ?? 0] + (work?.to > at ? ` : ${TASKS[work.task].title.toLowerCase()}` : '')],
      ...(plan ? [['span', `${planText(plan, recording.players)} (${plan.why})`]] : []),
    ];
    tip.replaceChildren(...lines.map(([tag, text]) => Object.assign(document.createElement(tag), { textContent: text })));
    const box = canvas.offsetLeft;
    tip.style.left = `${Math.min(box + hover.x + 14, box + width - 310)}px`;
    tip.style.bottom = `${canvas.parentElement.clientHeight - canvas.offsetTop - hover.y + 12}px`;
    ctx.fillStyle = 'rgb(255 255 255 / 0.45)';
    ctx.fillRect(hover.x, AXIS, 1, height - AXIS - 4);
  }

  let dragging = false;
  canvas.addEventListener('pointerdown', (event) => {
    if (event.offsetX < GUTTER) return onSelect(laneAt(event.offsetY)?.id ?? null);
    dragging = true;
    canvas.setPointerCapture(event.pointerId);
    onSeek(timeAt(event.offsetX));
  });
  canvas.addEventListener('pointermove', (event) => {
    hover = { x: event.offsetX, y: event.offsetY };
    if (dragging) onSeek(timeAt(event.offsetX));
  });
  for (const kind of ['pointerup', 'pointercancel']) canvas.addEventListener(kind, () => (dragging = false));
  canvas.addEventListener('pointerleave', () => (hover = null));

  return {
    draw(current, at, selected) {
      recording = current;
      lanes = [...recording.players.values()];
      fit();
      ctx.clearRect(0, 0, width, height);
      if (!recording.frames.length) return;
      drawMeetings();
      drawSabotages();
      drawAxis(at);
      drawCooling();
      lanes.forEach((player, i) => drawLane(player, i, selected, at));
      drawEvents();
      drawCursor(at);
      showTip();
      canvas.setAttribute('aria-valuemin', 0);
      canvas.setAttribute('aria-valuemax', Math.round((recording.end - from()) / 1000));
      canvas.setAttribute('aria-valuenow', Math.round((at - from()) / 1000));
      canvas.setAttribute('aria-valuetext', clock(at - from()));
    },
  };
}
