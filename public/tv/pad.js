// The controller plugged into the computer of the TV, in a few words: left, right, up, down, ok, back, start, quit.
// Buttons are numbered as browsers do for an Xbox pad, whatever its brand.
const OK = 0; // A
const BACK = 1; // B
const SELECT = 8;
const START = 9;
const WAYS = [['up', 12, 1, -1], ['down', 13, 1, 1], ['left', 14, 0, -1], ['right', 15, 0, 1]]; // button of the cross, axis of the left stick, its sign
const PUSHED = 0.55; // of the way
const FIRST_REPEAT_MS = 400;
const NEXT_REPEATS_MS = 130;

export function createPad(act) {
  let held = new Set(); // buttons, at the last look
  let way = null; // direction being held
  let repeatAt = 0;
  let mayStart = false; // Start is down: a start when it comes up, unless it was for Select + Start

  /** To be called at each frame with navigator.getGamepads(): several pads count as one. */
  return function look(pads, now) {
    const plugged = [...pads].filter(Boolean);
    const isDown = (button) => plugged.some((pad) => pad.buttons[button]?.pressed);
    const isPressed = (button) => isDown(button) && !held.has(button);

    if (isPressed(OK)) act('ok');
    if (isPressed(BACK)) act('back');
    if (isPressed(START)) mayStart = true;
    if (mayStart && isDown(SELECT)) {
      mayStart = false;
      act('quit');
    } else if (mayStart && !isDown(START)) {
      mayStart = false;
      act('start');
    }

    const [towards = null] = WAYS.find(([, button, axis, sign]) => isDown(button) || plugged.some((pad) => pad.axes[axis] * sign > PUSHED)) ?? [];
    if (towards !== way || (way && now >= repeatAt)) {
      repeatAt = now + (towards === way ? NEXT_REPEATS_MS : FIRST_REPEAT_MS);
      way = towards;
      if (way) act(way);
    }
    held = new Set([OK, BACK, START].filter(isDown));
  };
}
