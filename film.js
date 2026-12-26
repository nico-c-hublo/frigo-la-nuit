// Films each round, for the TV to show once it is over. Until then nothing leaves this file: the film tells
// who the mould is. Meetings are left out: only what happened in the fridge, and what each meeting decided.
const EVERY = 4; // ticks of the server: five pictures per second
const MOST = 6000; // pictures: twenty minutes. Beyond, one out of two is dropped
const TOLD = new Set(['kill', 'infect', 'turn', 'sabotage', 'repaired', 'shut', 'report', 'bell', 'ring', 'verdict', 'end']);

export class Film {
  /** The last round to have ended, or null: {step, mode, players, frames, events}, see `event` and `frame`. */
  last = null;
  #reel = null;
  #every = EVERY;
  #ticks = 0;

  constructor({ game, tickMs }) {
    this.game = game;
    this.tickMs = tickMs;
  }

  /** To be told everything the game announces. Each event is kept with `n`, the picture it comes before. */
  event(kind, data) {
    if (kind === 'start') {
      this.#every = EVERY;
      this.#ticks = 0;
      const players = [...this.game.players.values()].map(({ id, name, character, mould }) => ({ id, name, character, mould }));
      this.#reel = { mode: data.mode, players, frames: [], events: [] };
    }
    if (!this.#reel || !TOLD.has(kind)) return;
    this.#reel.events.push({ n: this.#reel.frames.length, kind, ...data });
    if (kind !== 'end') return;
    this.last = { step: this.#every * this.tickMs, ...this.#reel };
    this.#reel = null;
  }

  /** To be called at each tick. A picture is [sabotage, [id, x, y, facing, moving, look, ice] for each player]. */
  frame() {
    if (!this.#reel || this.game.phase !== 'play' || this.#ticks++ % this.#every) return;
    const { sabotage, players } = this.game.inspect();
    const { frames, events } = this.#reel;
    frames.push([sabotage, players.map(([id, x, y, ...rest]) => [id, Math.round(x), Math.round(y), ...rest.slice(0, 4)])]);
    if (frames.length < MOST) return;
    this.#reel.frames = frames.filter((_, i) => i % 2 === 0);
    for (const event of events) event.n = Math.ceil(event.n / 2);
    this.#every *= 2;
  }
}
