// What happened, what the bots decided and what the server says, latest first.
import { lastBefore } from './recording.js';
import { clock, describe } from './words.js';

const MOST = 250; // lines on the page
const ECHO_MS = 1000;

export function picture(name) {
  if (name === 'blank') return Object.assign(document.createElement('span'), { className: 'blank', title: 'Blanc' });
  return Object.assign(new Image(), { src: `/sprites/${name}.svg`, alt: '' });
}
const element = (tag, className, text = '') => Object.assign(document.createElement(tag), { className, textContent: text });

/** `onSeek` receives the time of the line that was clicked. */
export function createJournal(list, onSeek) {
  let shown = []; // the entries on the page, oldest first
  let key = ''; // what they depend on, besides time

  function line(entry, recording) {
    const { title, detail, pictures, options = [], chosen, votes = [], tone = '', big } = describe(entry, recording);
    const item = document.createElement('li');
    Object.assign(item.dataset, { source: entry.source, tone, ...(big && { big: '' }) });
    const button = document.createElement('button');
    button.type = 'button';
    button.addEventListener('click', () => onSeek(entry.at));
    const faces = element('span', 'pictures');
    faces.append(...pictures.filter(Boolean).map(picture));
    const words = element('span', 'words');
    words.append(element('span', 'title', title));
    if (detail) words.append(element('span', 'detail', detail));
    if (options.length) {
      const row = element('span', 'options');
      row.append(...options.map((name) => {
        const image = picture(name);
        if (name === chosen) image.dataset.chosen = '';
        return image;
      }));
      words.append(row);
    }
    if (votes.length) {
      const table = element('span', 'votes');
      for (const { name, voters } of votes) {
        const row = document.createElement('div');
        row.append(element('span', '', name), ...voters.map(picture));
        table.append(row);
      }
      words.append(table);
    }
    button.append(element('time', '', clock(entry.at - (recording.kind === 'lobby' ? recording.start : 0))), faces, words);
    item.append(button);
    return item;
  }

  /** A bot's vote is told once: with its reasons if the decisions are shown, else as a bare event. */
  const isEcho = (entry, recording, sources) =>
    entry.source === 'game' &&
    entry.kind === 'vote' &&
    sources.has('bot') &&
    recording.trackOf(entry.who).plans.some((p) => p.kind === 'vote' && Math.abs(p.at - entry.at) < ECHO_MS);

  const concerns = (entry, id) =>
    id === null || entry.who === id || entry.target === id || entry.body === id || entry.ejected === id || entry.witnesses?.includes(id);

  return {
    /** Shows what was known at that moment. `sources` is a set of 'game', 'bot' and 'server'. */
    show(recording, at, sources, selected) {
      const wanted = [];
      for (let i = lastBefore(recording.entries, at); i >= 0 && wanted.length < MOST; i--) {
        const entry = recording.entries[i];
        if (sources.has(entry.source) && concerns(entry, selected) && !isEcho(entry, recording, sources)) wanted.push(entry);
      }
      wanted.reverse();
      const newKey = [recording.id, recording.started, [...sources], selected, recording.players.size].join();
      const known = newKey === key && shown.length ? wanted.indexOf(shown.at(-1)) : -1;
      if (known >= 0) {
        for (const entry of wanted.slice(known + 1)) list.prepend(line(entry, recording));
        while (list.children.length > wanted.length) list.lastChild.remove();
      } else if (newKey !== key || wanted.length || shown.length) {
        list.replaceChildren(...wanted.map((entry) => line(entry, recording)).reverse());
      }
      key = newKey;
      shown = wanted;
    },
  };
}
