// Fills the fridge with characters that play like the others: npm run bots -- 5
// With --auto, they start a round by themselves as soon as they are all in the lobby.
// The TV and the first player can also invite some, without this command: see crew.js.
import { GAP_MS, connectBot } from '../crew.js';

const auto = process.argv.includes('--auto');
const [wanted, address] = process.argv.slice(2).filter((argument) => !argument.startsWith('--'));
const count = Math.min(10, Number(wanted) || 4);
const url = address ?? 'ws://localhost:3000';

function connect(number) {
  const onError = (error) => console.error(`Bot ${number} : ${error.message}. Le serveur est-il lancé ?`);
  connectBot({ url, number, count, auto, onError });
}

for (let i = 1; i <= count; i++) setTimeout(connect, i * GAP_MS, i);
