// The owner's logo is final: not one byte of its files may change. Only a new decision of the owner may change a fingerprint.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { build, html, root, shipped } from '../shop.mjs';

const FILES = {
  'vong-xoan.svg': 'ccbfc47eb3469b7486969a9c945ad1a2886f8940e0733846f431de0ecd93872b', // the spiral
  'logo.svg': '914e8b71f48300bb2421079957a53f31afa087a43d739e3b6d20c3df5ce20e03',
  'logo-tam-bien.svg': 'ea8760a9ca96ed47df34dd10dfe321bb38e42fcf4fb75f95f1312c1724803349',
  'bieu-tuong.svg': '0258749290b9733282f6f0d1a95863f2f6910d25f5ce6da9c2724c215a11566e',
};
const sha = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');

test('the logo files are byte for byte the ones the owner approved', () => {
  for (const [f, want] of Object.entries(FILES)) assert.equal(sha(path.join(root, 'src', 'art', f)), want, f);
});
test('the build copies them as they are', () => {
  const r = build(shipped());
  for (const f of ['logo.svg', 'vong-xoan.svg', 'bieu-tuong.svg']) assert.equal(sha(path.join(r.dist, 'assets', 'art', f)), FILES[f], f);
});
test('the logo and the spiral stand only in a part whose ground is plain Nâu Đêm', () => {
  const r = build(shipped());
  for (const f of html(r)) {
    const page = r.page(f);
    for (const [, cls, body] of page.matchAll(/<(?:section|header|footer) class="([^"]*)"[^>]*>([^]*?)<\/(?:section|header|footer)>/g)) {
      if (/art\/(logo|vong-xoan)\.svg/.test(body)) assert.match(cls, /\bnen-nau\b/, `${f}: ${cls}`);
    }
    assert.equal(page.match(/art\/logo\.svg/g).length, 2, `${f}: header and footer`);
  }
});
