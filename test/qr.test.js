import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { LONGEST, pathOf, qrCode } from '../public/qr.js';

test('le QR code est celui qu’un vrai lecteur a su lire', () => {
  // On 25 December 2026, macOS read this one and 400 others back. If the drawing changes on purpose, scan it again.
  const code = qrCode('http://192.168.1.20:3000');
  assert.equal(createHash('sha256').update(code.flat().map(Number).join('')).digest('hex').slice(0, 16), '4f7b23d5f113c8f1');
  assert.equal(pathOf(code).match(/M/g).length, code.flat().filter(Boolean).length);
});

test('toute adresse d’un réseau local tient dans le QR code', () => {
  const longest = 'http://255.255.255.255:65535';
  assert.ok(longest.length <= LONGEST);
  assert.equal(qrCode(longest).length, 29);
  assert.throws(() => qrCode('x'.repeat(LONGEST + 1)), RangeError);
});
