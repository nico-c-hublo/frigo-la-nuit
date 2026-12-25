import { INPUT_MAX } from '/shared/movement.js';

// Physical positions, so WASD and ZQSD are the same four keys.
const KEYS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};
const DEAD_ZONE = 8;
const FULL_PUSH = 40;

export function createInput(surface) {
  const held = new Set();
  const stick = { pointer: null, baseX: 0, baseY: 0, x: 0, y: 0 };
  let enabled = false;

  const release = () => {
    held.clear();
    stick.pointer = null;
    stick.x = stick.y = 0;
  };

  addEventListener('keydown', (event) => {
    if (!enabled || !(event.code in KEYS) || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    if (!event.repeat) held.add(event.code); // a key held since before a release does not count
  });
  addEventListener('keyup', (event) => held.delete(event.code));
  addEventListener('blur', release);
  document.addEventListener('visibilitychange', release);

  // The stick appears wherever the finger lands.
  surface.addEventListener('pointerdown', (event) => {
    if (!enabled || event.pointerType === 'mouse' || stick.pointer !== null) return;
    surface.setPointerCapture(event.pointerId);
    Object.assign(stick, { pointer: event.pointerId, baseX: event.clientX, baseY: event.clientY, x: 0, y: 0 });
  });
  surface.addEventListener('pointermove', (event) => {
    if (event.pointerId !== stick.pointer) return;
    stick.x = event.clientX - stick.baseX;
    stick.y = event.clientY - stick.baseY;
    // The base follows a finger that goes too far, so turning back is immediate.
    const length = Math.hypot(stick.x, stick.y);
    if (length > FULL_PUSH) {
      const scale = FULL_PUSH / length;
      stick.baseX += stick.x * (1 - scale);
      stick.baseY += stick.y * (1 - scale);
      stick.x *= scale;
      stick.y *= scale;
    }
  });
  for (const type of ['pointerup', 'pointercancel']) {
    surface.addEventListener(type, (event) => {
      if (event.pointerId !== stick.pointer) return;
      stick.pointer = null;
      stick.x = stick.y = 0;
    });
  }

  return {
    stick,
    fullPush: FULL_PUSH,
    release,
    enable(value) {
      enabled = value;
      release();
    },
    read() {
      if (stick.pointer !== null) {
        const length = Math.hypot(stick.x, stick.y);
        if (length < DEAD_ZONE) return { x: 0, y: 0 };
        return {
          x: Math.round((stick.x / FULL_PUSH) * INPUT_MAX),
          y: Math.round((stick.y / FULL_PUSH) * INPUT_MAX),
        };
      }
      let x = 0;
      let y = 0;
      for (const code of held) {
        x += KEYS[code][0];
        y += KEYS[code][1];
      }
      return { x: Math.sign(x) * INPUT_MAX, y: Math.sign(y) * INPUT_MAX };
    },
  };
}
