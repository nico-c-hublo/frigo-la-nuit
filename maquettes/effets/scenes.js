// The round behind the page: the real rules, six characters that walk about, and what the buttons make happen.
import { Game } from './jeu/game.js';
import { classic } from './jeu/modes/classic.js';
import { createHands } from './jeu/bots/hands.js';
import { createDice, createTemper } from './jeu/bots/temper.js';
import { BELL } from './jeu/shared/map.js';
import { TICK_RATE, isWalkable } from './jeu/shared/movement.js';
import { BLANK } from './jeu/shared/rules.js';
import { BULB, PLACES, SABOTAGES } from './jeu/shared/sabotage.js';
import { ICE, TASKS } from './jeu/shared/tasks.js';
import { canSee } from './jeu/shared/vision.js';
import { CHARACTERS } from './jeu/shared/characters.js';

const OTHERS = [['Coco', 'oeuf'], ['Lili', 'lait'], ['Toto', 'tomate'], ['Momo', 'fromage'], ['Nana', 'maki'], ['Bibi', 'aubergine']];
const ME = ['Toi', 'carotte'];
const AGREED = 2; // moulds in a round of seven
const HUMAN_MS = 15_000; // after a touch, the phone is left to whoever holds it
const CODES = (x, y) => [x < 0 ? 'ArrowLeft' : x > 0 ? 'ArrowRight' : null, y < 0 ? 'ArrowUp' : y > 0 ? 'ArrowDown' : null].filter(Boolean);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

class Cancelled extends Error {}

/** `tv` and `phone` post a message to each page. `onQuiet(on)`: a round must begin without being shown. */
export function createScenes({ tv, phone, onQuiet }) {
  const dice = createDice(Math.random);
  let skipped = 0;
  const now = () => performance.now() + skipped;
  const skip = (ms) => (skipped += ms);
  let role = 'healthy'; // ours, for the rounds to come
  let share = 0; // of the tasks already done
  let me = null;
  let humanUntil = 0;
  let run = 0; // the scene being played: a new one stops the last

  const game = new Game({
    now,
    mode: {
      ...classic,
      mouldCount: () => AGREED,
      start(game) {
        const list = [...game.players.values()];
        const moulds = role === 'mould' ? [me, list.at(-1)] : list.slice(-AGREED);
        for (const p of list) p.mould = moulds.includes(p);
      },
    },
    onRoster() {
      const message = { t: 'roster', phase: game.phase, players: game.roster(), tv: true, chief: game.chief?.id ?? null };
      tv(message);
      phone(message);
      tv({ t: 'overview', ...game.overview() });
    },
    onEvent(kind) {
      if (kind === 'done') setTimeout(() => game.phase === 'play' && tv({ t: 'puff' }), 1200 + Math.random() * 1500);
      if (kind === 'lobby') setTimeout(() => game.phase === 'lobby' && begin(), 1400);
    },
  });

  // --- Those who walk about

  const walkers = [];
  function addWalker(player, push) {
    const self = { me: player.position, status: player };
    const hands = createHands({ self, now, dice, temper: createTemper(dice), push });
    walkers.push({ player, self, hands, goal: null, restUntil: 0 });
  }
  const places = Object.values(TASKS).flatMap(({ stops }) => stops.map(({ x, y }) => ({ x, y })));
  function walk() {
    for (const walker of walkers) {
      const { player, self, hands } = walker;
      self.me = player.position;
      const isHeld = player === me && now() < humanUntil;
      if (game.phase !== 'play' || player.still > now() || player.fixing || isHeld || (player.ghost && player !== me)) {
        if (!isHeld) hands.stop();
        walker.goal = null;
        continue;
      }
      if (walker.goal && Math.hypot(walker.goal.x - self.me.x, walker.goal.y - self.me.y) < 46) {
        walker.goal = null;
        walker.restUntil = now() + dice.between(700, 2600);
      }
      if (now() < walker.restUntil) hands.stop();
      else hands.walkTo((walker.goal ??= pick(places)));
    }
  }
  setInterval(walk, 1000 / TICK_RATE);
  setInterval(() => {
    game.tick();
    if (me) phone(game.snapshot(me));
  }, 50);

  // --- Setting the stage

  const everyone = () => [...game.players.values()];
  const tellAll = () => {
    for (const p of game.players.values()) game.tell(p);
    game.onRoster();
  };
  /** A place where one can stand, `gap` away from there and in sight of it. */
  function near({ x, y }, gap) {
    const start = Math.random() * 6.3;
    for (const reach of [gap, gap * 0.8, gap * 0.6, gap * 1.2]) {
      for (let i = 0; i < 16; i++) {
        const spot = { x: x + reach * Math.cos(start + i * 0.4), y: y + reach * 0.8 * Math.sin(start + i * 0.4) };
        if (isWalkable(spot.x, spot.y) && canSee({ x, y }, spot, gap * 1.5)) return spot;
      }
    }
    return { x, y };
  }
  const put = (player, spot, ms = 1200) => Object.assign(player, { position: { ...spot }, still: now() + ms, lastMove: -Infinity });
  function begin() {
    game.phase = 'lobby';
    Object.assign(game, { bodies: [], meeting: null, broken: null, result: null });
    tellAll();
    share = 0;
    for (const p of everyone()) p.ready = true;
    game.start();
  }
  /** The tasks of the others go on meanwhile: the fridge is colder at each meeting. */
  function advance(to) {
    share = Math.max(share, to);
    const tasks = everyone().filter((p) => !p.mould && p !== me).flatMap((p) => [...p.tasks.keys()].map((id) => [p, id]));
    tasks.forEach(([p, id], i) => i < tasks.length * share && p.tasks.set(id, true));
  }
  /** Back in the middle of a round, everybody alive, without going through its beginning again. */
  async function tidy(at) {
    if (me.mould !== (role === 'mould') || !['play', 'meeting', 'verdict'].includes(game.phase)) {
      onQuiet(true);
      begin();
      phone({ order: 'skipNotice' });
      await at(120);
      onQuiet(false);
    }
    if (game.phase !== 'play' || game.broken || everyone().some((p) => p.ghost)) {
      Object.assign(game, { phase: 'play', meeting: null, broken: null, bodies: [] });
      for (const p of game.players.values()) Object.assign(p, { ghost: false, fixing: null, revealedUntil: 0 });
      tellAll();
      await at(350);
    }
    if ([...me.tasks.values()].every(Boolean)) {
      for (const id of me.tasks.keys()) me.tasks.set(id, false);
      game.tell(me);
    }
  }
  /** The others, still in the round. */
  const [healthy, moulds] = [() => everyone().filter((p) => !p.mould && !p.ghost && p !== me), () => everyone().filter((p) => p.mould && !p.ghost && p !== me)];

  async function mission(at, { isLast = false, takes = 4600 } = {}) {
    let [id] = [...me.tasks].find(([task, done]) => !done && task !== ICE) ?? [];
    if (!id) {
      [id] = [...me.tasks.keys()].filter((task) => task !== ICE);
      me.tasks.set(id, false);
    }
    if (isLast) for (const task of me.tasks.keys()) me.tasks.set(task, task !== id);
    game.tell(me);
    put(me, near(TASKS[id].stops[0], 34), 4000);
    phone({ order: 'keys', codes: [] });
    phone({ order: 'alone', value: true });
    await at(650);
    phone({ order: 'tap' });
    await at(takes);
    phone({ order: 'alone', value: false });
  }
  function strike(mould, target) {
    skip(40_000);
    mould.readyAt = 0;
    game.kill(mould, target.id);
  }
  function breaks(kind) {
    skip(120_000);
    const [mould] = everyone().filter((p) => p.mould && !p.ghost);
    game.sabotage(mould, kind);
  }
  async function mend(at) {
    const { kind } = game.broken;
    const { places: spots } = SABOTAGES[kind];
    healthy().slice(0, spots.length).forEach((p, i) => {
      put(p, near(PLACES[spots[i]], 30), 4000);
      game.fix(p, spots[i]);
    });
    if (kind === 'light') {
      skip(3000);
      game.finishFix(everyone().find((p) => p.fixing?.place === BULB));
    } else {
      await at(700); // the time to see both handles held
      skip(8000);
    }
  }
  function meet(body) {
    advance(share + 0.3);
    const [caller] = healthy();
    skip(60_000);
    caller.bells = 1;
    if (body) {
      const at = near(caller.position, 30);
      const { id, name, character } = body;
      body.ghost = true;
      game.bodies = [{ id, name, character, ...at }];
      game.report(caller, id);
    } else {
      put(caller, near(BELL, 40));
      game.ringBell(caller);
    }
  }
  function votes(target) {
    for (const p of everyone()) if (!p.ghost) game.vote(p, p === target ? BLANK : target.id);
  }

  // --- What the buttons play. `at(ms)` waits, unless another button has been pressed.

  const SCENES = {
    async light(at) {
      if (game.broken?.kind === 'light') return mend(at);
      await tidy(at);
      breaks('light');
    },
    async door(at) {
      if (game.broken?.kind === 'door') return mend(at);
      await tidy(at);
      breaks('door');
    },
    /** The open door undoes a task: one of ours, to be seen on the phone. */
    async melt(at) {
      if (game.broken?.kind !== 'door') {
        await tidy(at);
        breaks('door');
        await at(1600);
      }
      const [id] = me.tasks.keys();
      if (![...me.tasks.values()].some(Boolean)) me.tasks.set(id, true);
      game.tell(me);
      await at(300);
      const left = game.broken.warmsAt - now();
      if (left > 4000) {
        skip(left - 4000);
        game.onRoster();
      }
      await at(5600);
    },
    async task(at) {
      await tidy(at);
      await mission(at);
    },
    async last(at) {
      await tidy(at);
      await mission(at, { isLast: true, takes: 6000 });
    },
    async eaten(at) {
      if (role === 'mould') role = 'healthy';
      await tidy(at);
      const [mould] = moulds();
      put(mould, near(me.position, 34));
      put(me, me.position, 1500);
      phone({ order: 'keys', codes: [] });
      await at(500);
      strike(mould, me);
      await at(7000);
    },
    async witness(at) {
      if (role === 'mould') role = 'healthy';
      await tidy(at);
      const [mould] = moulds();
      const [victim] = healthy();
      put(me, me.position, 3500);
      phone({ order: 'keys', codes: [] });
      put(victim, near(me.position, 74), 3000);
      put(mould, near(victim.position, 32), 3000);
      await at(700);
      strike(mould, victim);
      await at(4000);
    },
    async bite(at) {
      role = 'mould';
      await tidy(at);
      const [victim] = healthy();
      put(me, me.position, 3000);
      phone({ order: 'keys', codes: [] });
      put(victim, near(me.position, 32), 3000);
      await at(500);
      strike(me, victim);
      await at(3500);
    },
    async body(at) {
      await tidy(at);
      meet(healthy()[2]);
      await at(6000);
      await tidy(at);
    },
    async bell(at) {
      await tidy(at);
      meet(null);
      await at(6000);
      await tidy(at);
    },
    async outMould(at) {
      await tidy(at);
      meet(null);
      await at(2300);
      votes(moulds()[0]);
      await at(11_000);
    },
    async outHealthy(at) {
      await tidy(at);
      meet(null);
      await at(2300);
      votes(healthy()[1]);
      await at(11_000);
    },
    async saved(at) {
      await tidy(at);
      if (game.phase !== 'play') return;
      const [last] = healthy();
      const id = [...last.tasks.keys()].find((task) => task !== ICE);
      for (const p of everyone()) if (!p.mould) for (const task of p.tasks.keys()) p.tasks.set(task, true);
      last.tasks.set(id, false);
      put(last, near(TASKS[id].stops[0], 34));
      last.work = { id, since: -1e9 };
      game.finish(last, id);
    },
    async mouldy(at) {
      await tidy(at);
      const [mould] = everyone().filter((p) => p.mould);
      const [victim, ...others] = healthy();
      others.slice(0, everyone().length - 2 * AGREED - 1).forEach((p) => (p.ghost = true));
      put(victim, near(mould.position, 32));
      strike(mould, victim);
    },
    /** A round, without what is long: to feel whether it is too much. */
    async round(at) {
      role = 'healthy';
      begin();
      await at(6500);
      await mission(at);
      await at(1500);
      tv({ order: 'idle', name: 'peep' });
      await at(5200);
      breaks('light');
      await at(7000);
      await mend(at);
      await at(3000);
      await mission(at, { takes: 4200 });
      meet(healthy()[3]);
      await at(5500);
      votes(healthy()[0]);
      await at(13_500);
      breaks('door');
      await at(6500);
      await mend(at);
      await at(3200);
      tv({ order: 'idle', name: 'shudder' });
      await at(3000);
      await mission(at, { takes: 4200 });
      meet(null);
      await at(4500);
      votes(moulds()[0]);
      await at(13_500);
      const [alive] = healthy();
      for (const p of everyone()) if (!p.mould) for (const task of p.tasks.keys()) p.tasks.set(task, true);
      const id = [...alive.tasks.keys()].find((task) => task !== ICE);
      alive.tasks.set(id, false);
      put(alive, near(TASKS[id].stops[0], 34));
      alive.work = { id, since: -1e9 };
      game.finish(alive, id);
      await at(9000);
    },
  };
  // `hows`: the ways of one button, one after the other.
  for (const [name, ...hows] of [['peep', 'plain', 'waves', 'hangs', 'pair'], ['shudder'], ['hiccup'], ['stall'], ['bump'], ['knock'], ['tumble'], ['drip'], ['kettle'], ['star']]) {
    let turn = 0;
    SCENES[name] = async (at) => {
      if (game.phase !== 'play' || game.broken) await tidy(at);
      tv({ order: 'idle', name, how: hows[turn++ % hows.length] });
      await at(4400);
    };
  }
  // The cat alone, whatever the kitchen is doing.
  for (const [scene, name, hows] of [['wag', 'wag', ['sweep', 'twitch', 'curl']], ['peek', 'peek', [-1, 1]], ['startle', 'startle', [1]]]) {
    let turn = 0;
    SCENES[scene] = async (at) => {
      if (game.phase !== 'play' || game.broken) await tidy(at);
      tv({ order: 'cat', name, how: hows[turn++ % hows.length] });
      await at(3500);
    };
  }
  SCENES.puff = async (at) => {
    if (game.phase !== 'play' || game.broken) await tidy(at);
    tv({ t: 'puff' });
    await at(2000);
  };

  return {
    game,
    /** Both pages are ready: everybody comes in, and the round begins. */
    open() {
      const hello = { t: 'hello', version: 'effets', urls: [] };
      tv(hello);
      phone(hello);
      game.onRoster();
      // A phone still loading its pictures does not hear the first time.
      const enter = () => {
        if (me) return;
        phone({ order: 'join', name: ME[0], number: CHARACTERS.findIndex(({ id }) => id === ME[1]) });
        setTimeout(enter, 700);
      };
      enter();
    },
    /** What the phone asks the server. */
    hear(message) {
      if (message.t === 'join' && !me) {
        me = game.join(message, phone);
        addWalker(me, (x, y) => phone({ order: 'keys', codes: CODES(x, y) }));
        for (const [name, character] of OTHERS) {
          const player = game.join({ name, character }, () => {});
          let s = 0;
          addWalker(player, (x, y) => game.input(player, { s: ++s, x, y }));
        }
        begin();
      }
      if (!me) return;
      const { t, id } = message;
      if (t === 'input') game.input(me, message);
      else if (t === 'work') game.work(me, id);
      else if (t === 'done') game.finish(me, id);
      else if (t === 'fix') game.fix(me, id);
      else if (t === 'fixed') game.finishFix(me);
      else if (t === 'kill') game.kill(me, id);
      else if (t === 'wave') game.wave(me, id);
      else if (t === 'report') game.report(me, id);
      else if (t === 'bell') game.ringBell(me);
      else if (t === 'vote') game.vote(me, id);
      else if (t === 'say') game.say(me, id);
      else if (t === 'sabotage') game.sabotage(me, id);
    },
    /** Someone has taken the phone: it no longer walks by itself for a while. */
    human() {
      humanUntil = now() + HUMAN_MS;
      phone({ order: 'keys', codes: [] });
    },
    get role() {
      return role;
    },
    async setRole(value) {
      role = value;
      run += 1;
      begin();
    },
    async play(name) {
      const mine = ++run;
      const at = (ms) =>
        new Promise((resolve, reject) => setTimeout(() => (mine === run ? resolve() : reject(new Cancelled())), ms));
      phone({ order: 'alone', value: false });
      try {
        await SCENES[name](at);
      } catch (error) {
        if (!(error instanceof Cancelled)) throw error;
      }
      return mine === run;
    },
  };
}
