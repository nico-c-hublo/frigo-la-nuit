// Draws a QR code, for the address of the game on the local network. One size is enough: version 3, that is
// 29 squares a side and up to 42 characters, at level M: it can still be read with 15 % of it hidden.
const SIZE = 29;
export const LONGEST = 42; // characters, all plain ones
const DATA = 44; // bytes: the text and its length, then filling
const CHECK = 26; // bytes, to make up for what cannot be read

const MASKS = [
  (x, y) => (x + y) % 2 === 0,
  (x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

/** Product in the field of 256 elements that the check bytes are computed in. */
function times(a, b) {
  let product = 0;
  for (let i = 7; i >= 0; i--) product = (product << 1) ^ ((product >> 7) * 0x11d) ^ (((b >> i) & 1) * a);
  return product;
}

/** Reed-Solomon: the remainder of the data divided by (x - 1)(x - 2)(x - 4)… */
function checkBytes(data) {
  let divisor = [1];
  for (let i = 0, root = 1; i < CHECK; i++, root = times(root, 2)) {
    divisor = [...divisor, 0].map((c, j) => c ^ (j ? times(divisor[j - 1], root) : 0));
  }
  const rest = [...data, ...Array(CHECK).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const factor = rest[i];
    divisor.forEach((c, j) => (rest[i + j] ^= times(c, factor)));
  }
  return rest.slice(data.length);
}

/** The bytes to draw, as a string of 0 and 1. */
function bitsOf(text) {
  const bytes = [...new TextEncoder().encode(text)];
  if (bytes.length > LONGEST) throw new RangeError(`Trop long pour ce QR code : ${text}`);
  const binary = (value, length) => value.toString(2).padStart(length, '0');
  const written = `0100${binary(bytes.length, 8)}${bytes.map((b) => binary(b, 8)).join('')}0000`; // 0100: plain bytes
  const data = written.match(/.{8}/g).map((byte) => parseInt(byte, 2));
  for (let i = 0; data.length < DATA; i++) data.push(i % 2 ? 0x11 : 0xec);
  return [...data, ...checkBytes(data)].map((byte) => binary(byte, 8)).join('');
}

/** What is the same in every code: the three eyes, the small one, and the dotted lines. Null where there is room. */
function frame() {
  const grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
  const square = (cx, cy, reach, isDark) => {
    for (let y = Math.max(0, cy - reach); y <= Math.min(SIZE - 1, cy + reach); y++) {
      for (let x = Math.max(0, cx - reach); x <= Math.min(SIZE - 1, cx + reach); x++) {
        grid[y][x] = isDark(Math.max(Math.abs(x - cx), Math.abs(y - cy)));
      }
    }
  };
  for (let i = 0; i < SIZE; i++) grid[6][i] = grid[i][6] = i % 2 === 0;
  for (const [x, y] of [[3, 3], [SIZE - 4, 3], [3, SIZE - 4]]) square(x, y, 4, (d) => d !== 2 && d !== 4);
  square(SIZE - 7, SIZE - 7, 2, (d) => d !== 1);
  return grid;
}

/** Says which mask was used, twice, next to the eyes. */
function sign(grid, mask) {
  let rest = mask << 10; // level M is 00
  for (let i = 14; i >= 10; i--) if ((rest >> i) & 1) rest ^= 0x537 << (i - 10);
  const bits = ((mask << 10) | rest) ^ 0x5412;
  for (let i = 0; i < 15; i++) {
    const isDark = Boolean((bits >> i) & 1);
    if (i < 8) {
      grid[i < 6 ? i : i + 1][8] = isDark;
      grid[8][SIZE - 1 - i] = isDark;
    } else {
      grid[8][i === 8 ? 7 : 14 - i] = isDark;
      grid[SIZE - 15 + i][8] = isDark;
    }
  }
  grid[SIZE - 8][8] = true;
}

/** From the bottom right corner, up and down in columns two squares wide. */
function fill(grid, bits, isFlipped) {
  let next = 0;
  let goesUp = true;
  for (let right = SIZE - 1; right > 0; right -= 2) {
    if (right === 6) right = 5; // the dotted line
    for (let i = 0; i < SIZE; i++) {
      const y = goesUp ? SIZE - 1 - i : i;
      for (const x of [right, right - 1]) if (grid[y][x] === null) grid[y][x] = (bits[next++] === '1') !== isFlipped(x, y);
    }
    goesUp = !goesUp;
  }
}

/** How hard it would be to read: long lines, blocks, and what looks like an eye. */
function penalty(grid) {
  const line = (cells) => cells.map(Number).join('');
  const lines = [...grid.map(line), ...grid.map((_, x) => line(grid.map((row) => row[x])))];
  let sum = 0;
  for (const cells of lines) {
    for (const [run] of cells.matchAll(/0{5,}|1{5,}/g)) sum += run.length - 2;
    sum += 40 * [...cells.matchAll(/(?=10111010000|00001011101)/g)].length;
  }
  for (let y = 1; y < SIZE; y++) {
    for (let x = 1; x < SIZE; x++) if (new Set([grid[y][x], grid[y - 1][x], grid[y][x - 1], grid[y - 1][x - 1]]).size === 1) sum += 3;
  }
  const dark = grid.flat().filter(Boolean).length / SIZE ** 2;
  return sum + 10 * Math.floor(Math.abs(dark - 0.5) * 20);
}

/** Rows of squares, true for the dark ones. */
export function qrCode(text) {
  const bits = bitsOf(text);
  const codes = MASKS.map((isFlipped, mask) => {
    const grid = frame();
    sign(grid, mask);
    fill(grid, bits, isFlipped);
    return grid;
  });
  const marks = codes.map(penalty);
  return codes[marks.indexOf(Math.min(...marks))];
}

/** The same as the `d` of an SVG path, one unit per square. */
export const pathOf = (code) => code.flatMap((row, y) => row.map((isDark, x) => (isDark ? `M${x} ${y}h1v1h-1z` : ''))).join('');
