// Sorting what is out of date, without a word: the days run from left to right, and so do the bin and the fridge.
const INK = '#10242E';
const FOODS = [
  '<path d="M-26 -22 H26 L20 32 H-20 Z" fill="#fff"/><path d="M-24 -4 H24 L21.5 16 H-21.5 Z" fill="#F28CA6"/><path d="M-32 -30 H32 V-20 H-32 Z" fill="#DCE9EE"/>',
  '<path d="M-20 -10 L-10 -34 H10 L20 -10 V34 H-20 Z" fill="#fff"/><path d="M-20 -10 H20 M-10 -34 V-41 H10 V-34"/><path d="M-20 6 C-8 -4 6 16 20 4 V34 H-20 Z" fill="#3FA9D6"/>',
  '<path d="M-38 10 L26 -26 C36 -20 38 -8 38 4 V30 H-38 Z" fill="#FFD54A"/><path d="M-38 10 H38"/><circle cx="-14" cy="20" r="5" fill="#F2B705"/><circle cx="14" cy="22" r="6" fill="#F2B705"/>',
  '<path d="M-38 0 C-22 -28 14 -26 26 0 C14 26 -22 28 -38 0 Z" fill="#7FB6D6"/><path d="M24 0 L42 -18 V18 Z" fill="#7FB6D6"/><circle cx="-22" cy="-4" r="3" fill="#10242E"/><path d="M-8 -14 C-2 -6 -2 6 -8 14"/>',
  '<path d="M-30 -8 C-30 -34 30 -34 32 -4 C34 26 6 34 -8 28 C-24 24 -30 12 -30 -8 Z" fill="#F4A3AE"/><path d="M-20 -8 C-20 -22 18 -24 22 -4" stroke="#fff" stroke-width="6"/><circle cx="0" cy="8" r="6" fill="#fff"/>',
  '<path d="M-34 4 C-44 -22 -14 -36 0 -26 C14 -38 44 -22 34 4 C40 30 14 36 0 30 C-14 36 -40 30 -34 4 Z" fill="#7CC36A"/><path d="M0 28 V-8 M0 8 L-16 -6 M0 14 L16 -2" stroke="#3E7A34"/>',
];
const PAST = '#C9B79C';
const NEXT = '#BFE3F4';
const add = (parent, markup) => {
  parent.insertAdjacentHTML('beforeend', markup);
  return parent.lastElementChild;
};
/** A page of a calendar: the same drawing for today and for the food. */
const page = (x, y, w, h, day, colour, size) =>
  `<g transform="translate(${x} ${y})"><rect x="${-w / 2}" width="${w}" height="${h}" rx="7" fill="${colour}"/><path d="M${-w / 2} ${h * 0.26} V7 a7 7 0 0 1 7 -7 H${w / 2 - 7} a7 7 0 0 1 7 7 V${h * 0.26} Z" fill="#E63B30"/><text y="${h * 0.63 + size * 0.35}" font-size="${size}">${day}</text></g>`;

export function tri(svg, done, { goal = 5, random = Math.random } = {}) {
  const today = 6 + Math.floor(random() * 19);
  const at = (day) => 160 + (day - today) * 43 + Math.sign(day - today) * 5;
  for (let day = today - 3; day <= today + 3; day++) if (day !== today) add(svg, page(at(day), 22, 38, 44, day, day < today ? PAST : NEXT, 20));
  add(svg, page(160, 8, 50, 62, today, '#fff', 28));
  add(svg, '<path d="M150 80 L160 72 L170 80 Z" fill="#FFB703" stroke-width="4"/>');
  // The bin on the side of the past, the fridge on the side of the days to come.
  const bin = add(svg, `<g><path d="M20 252 H92 L85 312 H27 Z" fill="${PAST}"/><rect x="12" y="238" width="88" height="16" rx="6" fill="${PAST}"/><path d="M46 238 V230 H66 V238 M42 266 L45 300 M56 266 V300 M70 266 L67 300"/></g>`);
  const fridge = add(svg, `<g><rect x="226" y="216" width="70" height="98" rx="12" fill="${NEXT}"/><path d="M226 248 H296 M284 228 V238 M284 260 V276"/><path d="M250 268 V296 M238 275 L262 289 M262 275 L238 289" stroke="#3FA9D6" stroke-width="5"/></g>`);
  const dots = Array.from({ length: goal }, (_, i) => add(svg, `<circle cx="${160 + (i - (goal - 1) / 2) * 20}" cy="300" r="6.5" fill="#fff" stroke-width="3"/>`));
  let [sorted, card, startX, food] = [0, null, null, Math.floor(random() * FOODS.length)];
  let pin = null;

  function deal() {
    const good = random() < 0.5;
    const day = today + (good ? 1 : -1) * (1 + Math.floor(random() * 3));
    food = (food + 1) % FOODS.length;
    card = { good, day, x: 0 };
    card.shape = add(svg, `<g><rect x="80" y="96" width="160" height="126" rx="20" fill="#fff"/><g transform="translate(126 160) scale(0.95)">${FOODS[food]}</g>${page(202, 124, 58, 68, day, '#fff', 32)}</g>`);
  }
  function slide(x) {
    card.x = x;
    card.shape.setAttribute('transform', `translate(${x} ${Math.abs(x) / 6}) rotate(${x / 14} 160 300)`);
    bin.setAttribute('opacity', x > 30 ? 0.45 : 1);
    fridge.setAttribute('opacity', x < -30 ? 0.45 : 1);
  }
  function sort(toFridge) {
    if (toFridge !== card.good) {
      slide(0);
      card.shape.classList.remove('wrong');
      card.shape.getBoundingClientRect(); // restarts the animation
      card.shape.classList.add('wrong');
      // Only then, where this day is.
      pin ??= add(svg, `<rect x="${at(card.day) - 22}" y="19" width="44" height="50" rx="9" stroke="#FFB703" stroke-width="7"/>`);
      return;
    }
    pin?.remove();
    pin = null;
    dots[sorted++].setAttribute('fill', '#2F9E6B');
    card.shape.remove();
    slide(0);
    if (sorted === goal) done();
    else deal();
  }
  deal();
  return {
    down: (p) => (startX = p.x),
    move: (p) => slide(p.x - startX),
    up(p) {
      const { x } = card;
      if (Math.abs(x) > 50) return sort(x > 0);
      slide(0);
      if (p.y > 210 && (p.x < 110 || p.x > 215)) sort(p.x > 160); // or simply tap the bin or the fridge
    },
    demo: () => [{ x: 160, y: 190 }, { x: 62, y: 232 }, { x: 160, y: 190 }, { x: 258, y: 232 }], // both ways: the hand does not know the answer
  };
}
