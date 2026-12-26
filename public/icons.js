// Small drawings, in the style of the objects of the fridge: thick ink, flat colours. 48 x 48.
const INK = '#10242E';
/** Thick rounded lines with an outline: fingers. */
const tubes = (d, colour, w = 7, edge = 3) =>
  `<path d="${d}" stroke="${INK}" stroke-width="${w + 2 * edge}"/><path d="${d}" stroke="${colour}" stroke-width="${w}"/>`;
const svg = (inside, box = '0 0 48 48') =>
  `<svg viewBox="${box}" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inside}</svg>`;
const FINGERS = 'M17 27 L13 13 M23 25 L22 8 M30 25 L32 9 M36 28 L41 16 M16 35 L7 29';
const INDEX = `${tubes('M17 28 V9', '#fff', 6.5)}<path d="M12 28 C10 42 17 46 26 46 C36 46 41 41 40 30 C39 25 34 25 33 28 C32 24 27 24 26 27 C25 24 21 24 20 26 L20 9 L14 9 V28 Z" fill="#fff" stroke="none"/><path d="M12 30 C11 41 17 46 26 46 C36 46 41 41 40 30 C39 25 34 25 33 28 C32 24 27 24 26 27 C25 24 21.5 24 20.5 26 M26 27 V32 M33 28 V33"/>`;
const THUMB = `<path d="M8 22 H16 V42 H8 Z" fill="#3FA9D6"/><path d="M16 24 C22 20 23 14 23 7 C29 5 32 10 29 19 H39 C43 19 44 24 41 26 C44 28 43 32 40 33 C42 35 41 39 38 39 C38 42 36 42 34 42 H16 Z" fill="#fff"/>`;

export const ICONS = {
  wave: svg(`${tubes(FINGERS, '#fff', 5.5)}<path d="M15 26 C14 40 19 44 27 44 C36 44 40 36 37 27 L30 23 L23 23 Z" fill="#fff" stroke="none"/><path d="M15.5 38 C18 43 22 44 27 44 C33 44 37 40 38 33"/>`),
  tap: svg(INDEX),
  bite: svg('<path d="M5 17 C14 9 34 9 43 17 C42 35 34 41 24 41 C14 41 6 35 5 17 Z" fill="#7A1F2B"/><path d="M11 15 L16 26 L20 13 M28 13 L32 26 L37 15" fill="#fff"/><path d="M16 35 C20 30 28 30 32 35 C28 40 20 40 16 35 Z" fill="#F28C9A" stroke="none"/>'),
  alarm: svg('<path d="M10 36 V26 C10 8 38 8 38 26 V36 Z" fill="#E63B30"/><rect x="6" y="35" width="36" height="8" rx="3" fill="#fff"/><path d="M17 27 C17 20 20 17 24 17" stroke="#fff"/><path d="M4 14 L1 11 M44 14 L47 11 M24 5 V1"/>'),
  eye: svg('<path d="M3 24 C12 9 36 9 45 24 C36 39 12 39 3 24 Z" fill="#fff"/><circle cx="24" cy="24" r="8" fill="#3FA9D6"/><circle cx="24" cy="24" r="3" fill="#10242E"/>'),
  blind: svg('<path d="M4 20 C13 33 35 33 44 20 M10 27 L6 33 M19 30 L17 37 M29 30 L31 37 M38 27 L42 33"/>'),
  heart: svg('<path d="M24 42 C4 28 3 9 15 8 C20 8 23 11 24 15 C25 11 28 8 33 8 C45 9 44 28 24 42 Z" fill="#E63B30"/>'),
  point: svg(`<g transform="rotate(90 24 24)">${INDEX}</g>`),
  ask: svg('<circle cx="24" cy="24" r="20" fill="#FFB703"/><path d="M17 19 C17 10 31 10 31 19 C31 25 24 24 24 30 M24 36.5 V37" stroke-width="5"/>'),
  pin: svg('<path d="M24 45 C10 30 8 25 8 19 C8 -1 40 -1 40 19 C40 25 38 30 24 45 Z" fill="#E63B30"/><circle cx="24" cy="19" r="6" fill="#fff"/>'),
  yes: svg(THUMB),
  no: svg(`<g transform="rotate(180 24 24) translate(48 0) scale(-1 1)">${THUMB.replace('#3FA9D6', '#E63B30')}</g>`),
  check: svg('<circle cx="24" cy="24" r="20" fill="#2F9E6B"/><path d="M14 25 L21 32 L34 17" stroke="#fff" stroke-width="6"/>'),
  cold: svg('<g stroke="#10242E" stroke-width="9"><path d="M24 5 V43 M7.5 14.5 L40.5 33.5 M40.5 14.5 L7.5 33.5"/></g><g stroke="#BFE8FA" stroke-width="4"><path d="M24 5 V43 M7.5 14.5 L40.5 33.5 M40.5 14.5 L7.5 33.5"/></g>'),
  map: svg('<path d="M4 11 L17 6 L31 11 L44 6 V37 L31 42 L17 37 L4 42 Z" fill="#fff"/><path d="M17 6 V37 M31 11 V42"/><path d="M9 30 L13 26 L22 28" stroke="#E63B30"/><circle cx="37" cy="20" r="3" fill="#FFB703"/>'),
  nobody: svg('<path d="M10 44 C10 24 38 24 38 44" fill="#5E7580"/><circle cx="24" cy="17" r="10" fill="#5E7580"/>'),
  never: svg('<circle cx="24" cy="24" r="19" stroke="#10242E" stroke-width="10"/><path d="M11 11 L37 37" stroke="#10242E" stroke-width="10"/><circle cx="24" cy="24" r="19" stroke="#E63B30" stroke-width="5"/><path d="M11 11 L37 37" stroke="#E63B30" stroke-width="5"/>'),
  dark: svg('<path d="M24 5 C13 5 8 13 10 21 C11 26 16 28 17 34 H31 C32 28 37 26 38 21 C40 13 35 5 24 5 Z" fill="#5E7580"/><path d="M18 40 H30 M21 45 H27"/><path d="M17 12 L24 20 L20 24 L28 31" stroke="#fff"/>'),
  mould: svg('<path d="M24 4 C30 2 34 6 35 10 C42 10 46 17 43 23 C47 29 43 37 36 37 C34 44 26 46 22 42 C15 45 8 41 9 34 C2 31 2 22 8 19 C6 11 14 6 19 9 C20 6 22 5 24 4 Z" fill="#2F9E6B"/><circle cx="17" cy="21" r="4.5" fill="#FFE14D"/><circle cx="31" cy="21" r="4.5" fill="#FFE14D"/><path d="M12 14 L20 17 M36 14 L28 17"/><path d="M14 30 C19 36 29 36 34 30 L30 34 L27 31 L24 35 L21 31 L18 34 Z" fill="#fff"/>'),
  sick: svg('<path d="M24 7 C31 3 38 8 37 15 C44 18 44 27 40 31 C39 39 30 43 24 40 C18 43 9 39 8 31 C4 27 4 18 11 15 C10 8 17 3 24 7 Z" fill="#A6E27C"/><path d="M13 22 C15 26 19 26 21 22 M27 22 C29 26 33 26 35 22 M20 32 C22 34 26 34 28 32"/><circle cx="15" cy="13" r="2" fill="#2F9E6B" stroke="none"/><circle cx="34" cy="35" r="2.5" fill="#2F9E6B" stroke="none"/><circle cx="30" cy="12" r="2.5" fill="#2F9E6B" stroke="none"/>'),
  moon: svg('<path d="M31 5 C16 6 8 16 10 28 C12 40 26 47 40 39 C28 38 21 30 22 20 C22 14 26 8 31 5 Z" fill="#FFE08A"/>'),
  sun: svg('<path d="M24 3 V8 M24 40 V45 M3 24 H8 M40 24 H45 M9 9 L12.500 12.500 M35.500 35.500 L39 39 M39 9 L35.500 12.500 M12.500 35.500 L9 39"/><circle cx="24" cy="24" r="11" fill="#FFB703"/>'),
  freezer: svg('<rect x="8" y="3" width="32" height="41" rx="6" fill="#A9D8EA"/><path d="M34 10 V18"/><g stroke-width="8"><path d="M21 15 V37 M11.500 20.500 L30.500 31.500 M30.500 20.500 L11.500 31.500"/></g><g stroke="#fff" stroke-width="3.500"><path d="M21 15 V37 M11.500 20.500 L30.500 31.500 M30.500 20.500 L11.500 31.500"/></g>'),
  bot: svg('<path d="M24 12 V5"/><circle cx="24" cy="5" r="3" fill="#E63B30"/><path d="M5 24 V32 M43 24 V32" stroke-width="5"/><rect x="9" y="13" width="30" height="29" rx="8" fill="#C4DCE5"/><circle cx="18" cy="25" r="4" fill="#FFE14D"/><circle cx="30" cy="25" r="4" fill="#FFE14D"/><path d="M17 35 H31"/>'),
  chief: svg('<path d="M12 29 C1 26 3 10 15 12 C18 2 30 2 33 12 C45 10 47 26 36 29 V43 H12 Z" fill="#fff"/><path d="M12 35 H36 M20 29 V24 M28 29 V24"/>'),
  swap: svg(`${tubes('M9 21 C11 7 29 4 37 13 M39 27 C37 41 19 44 11 35', '#FFB703', 5)}<path d="M43 6 V21 H28 Z M5 42 V27 H20 Z" fill="#FFB703"/>`),
  play: svg('<path d="M13 7 L41 24 L13 41 Z" fill="#fff"/>'),
  back: svg('<g transform="translate(48 0) scale(-1 1)"><path d="M6 18 H25 V8 L43 24 L25 40 V30 H6 Z" fill="#C4DCE5"/></g>'),
  tv: svg('<rect x="4" y="10" width="40" height="27" rx="5" fill="#5CC3EE"/><path d="M15 44 H33 M16 3 L24 10 L32 3"/>'),
  go: svg('<path d="M6 18 H25 V8 L43 24 L25 40 V30 H6 Z" fill="#FFB703"/>'),
};
export const HAND = INDEX;
export function icon(name, className = '') {
  const box = document.createElement('span');
  box.className = `icon ${className}`;
  box.innerHTML = ICONS[name];
  return box;
}
