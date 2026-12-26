// The bots, connected to the server like any player: those of `npm run bots`, and those invited from the lobby.
// How they think is in bots/, which knows nothing of the network.
import WebSocket from 'ws';
import { createBot } from './bots/bot.js';
import { TICK_RATE } from './shared/movement.js';

export const GAP_MS = 60; // one after the other: two who come in together would pick the same name

/** Returns what sends the bot away. `count` and `auto` are explained in bots/bot.js. */
export function connectBot({ url, number, count, auto, onError = () => {}, onClose = () => {} }) {
  const socket = new WebSocket(url);
  const bot = createBot({
    number,
    count,
    auto,
    now: () => performance.now(),
    random: Math.random,
    send: (message) => socket.readyState === WebSocket.OPEN && socket.send(JSON.stringify(message)),
    leave: () => socket.close(),
  });
  const timer = setInterval(bot.tick, 1000 / TICK_RATE);
  socket.on('message', (data) => bot.receive(JSON.parse(data)));
  socket.on('error', onError);
  socket.on('close', () => {
    clearInterval(timer);
    onClose();
  });
  return () => socket.close();
}

/** The bots invited from the lobby, as many as wanted. `url` is a function; `onChange` is called when `wanted` changes. */
export function createCrew({ url, onChange }) {
  const here = []; // what sends each of them away, the latest last
  let wanted = 0;
  let number = 0;
  let timer = null;

  function settle() {
    timer = null;
    while (here.length > wanted) here.pop()();
    if (here.length === wanted) return;
    const sendAway = connectBot({ url: url(), number: ++number, onClose: () => lose(sendAway) });
    here.push(sendAway);
    timer = setTimeout(settle, GAP_MS);
  }

  /** One of them left without being told to: there was no room, or the connection dropped. */
  function lose(sendAway) {
    const place = here.indexOf(sendAway);
    if (place < 0) return;
    here.splice(place, 1);
    wanted = Math.min(wanted, here.length);
    onChange();
  }

  return {
    get wanted() {
      return wanted;
    },
    /** How many are connected, at the table or about to be. */
    get size() {
      return here.length;
    },
    invite(count) {
      if (count === wanted) return;
      wanted = count;
      if (!timer) settle();
      onChange();
    },
  };
}
