// Fills the fridge with characters that play like the others: npm run bots -- 5
// With --auto, they start a round by themselves as soon as they are all in the lobby.
// How they think is in bots/; here they are only connected to the server.
import WebSocket from 'ws';
import { createBot } from '../bots/bot.js';
import { TICK_RATE } from '../shared/movement.js';

const auto = process.argv.includes('--auto');
const [wanted, address] = process.argv.slice(2).filter((argument) => !argument.startsWith('--'));
const count = Math.min(10, Number(wanted) || 4);
const url = address ?? 'ws://localhost:3000';

function connect(number) {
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
  socket.on('message', (data) => bot.receive(JSON.parse(data)));
  socket.on('error', (error) => {
    console.error(`Bot ${number} : ${error.message}. Le serveur est-il lancé ?`);
  });
  const timer = setInterval(bot.tick, 1000 / TICK_RATE);
  socket.on('close', () => clearInterval(timer));
}

for (let i = 1; i <= count; i++) setTimeout(connect, i * 60, i);
