// What a character is doing, and the springs that make it wobble. Every style reads the same actor.
import { FOODS } from './puppet.js';
import { clamp, noise } from './shapes.js';

const HOLD = 1 / 12; // the paper puppets change position twelve times a second

export class Actor {
  constructor(id, seed = 0) {
    this.food = FOODS[id];
    this.seed = seed;
    this.t = noise(seed + 3) * 20;
    this.x = this.y = 0;
    this.dist = noise(seed) * 90; // travelled, in map units
    this.go = 0; // 0 at rest, 1 running
    this.moving = false;
    this.since = 9; // seconds since it started or stopped
    this.facing = 1;
    this.turn = 1; // goes from one side to the other
    this.bend = this.bendV = 0;
    this.squash = this.squashV = 0;
    this.roll = 0; // turns made by someone who rolls
    this.held = null;
    this.heldAt = 0;
  }

  /** `travelled` in map units since the last call. */
  update(dt, moving, travelled, facing = this.facing) {
    this.t += dt;
    this.since += dt;
    if (moving !== this.moving) {
      this.moving = moving;
      this.since = 0;
      this.bendV += moving ? -5 : 7;
      this.squashV += moving ? 3 : -4.2;
    }
    if (facing !== this.facing) {
      this.facing = facing;
      this.bendV -= 4;
      this.squashV += 2.4;
    }
    this.dist += travelled;
    this.go += ((moving ? 1 : 0) - this.go) * (1 - Math.exp(-dt * 15));
    this.turn = clamp(this.turn + Math.sign(facing - this.turn) * Math.min(Math.abs(facing - this.turn), dt * 11), -1, 1);
    const rest = Math.ceil(this.roll - 0.12);
    this.roll = moving ? this.roll + travelled / 89 : this.roll + (rest - this.roll) * (1 - Math.exp(-dt * 13));
    for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120);
      this.bendV += (-190 * this.bend - 7 * this.bendV) * h;
      this.bend += this.bendV * h;
      this.squashV += (-330 * this.squash - 8 * this.squashV) * h;
      this.squash += this.squashV * h;
    }
    if (!this.held || this.t - this.heldAt > HOLD) {
      this.heldAt = this.t;
      const { t, dist, go, since, bend } = this;
      this.held = { t, dist, go, since, bend, moving, n: Math.floor(t / HOLD) };
    }
  }

  /** 1 when the eyes are closed. */
  get blink() {
    const u = (this.t + noise(this.seed + 9) * 5) % (2.7 + noise(this.seed + 5) * 1.6);
    return u < 0.13 ? Math.sin((u / 0.13) * Math.PI) : 0;
  }
}
