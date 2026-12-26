// The link checker must catch what would break on GitHub Pages under a sub-path (ISTQB: error guessing, one fault each).
import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const tmp = mkdtempSync(path.join(tmpdir(), 'oqm-links-'));
const good = path.join(tmp, 'good');
let n = 0;

const check = (dist) => {
  try {
    return { ok: true, out: execFileSync(process.execPath, ['scripts/check-links.mjs', dist], { cwd: root, stdio: 'pipe' }).toString() };
  } catch (e) {
    return { ok: false, out: e.stderr.toString() };
  }
};
/** A copy of the good build with one fault put in by `spoil(dir)`. */
function spoiled(spoil) {
  const dir = path.join(tmp, `bad-${++n}`);
  cpSync(good, dir, { recursive: true });
  spoil(dir);
  return check(dir);
}
const edit = (dir, f, from, to) => {
  const p = path.join(dir, f);
  const s = readFileSync(p, 'utf8');
  assert.ok(s.includes(from), `${f} should contain ${from}`);
  writeFileSync(p, s.replace(from, to));
};

describe('check-links', () => {
  before(() => execFileSync(process.execPath, ['scripts/build.mjs'], { cwd: root, env: { ...process.env, DIST_DIR: good }, stdio: 'pipe' }));

  test('passes on the real build', () => {
    const r = check(good);
    assert.equal(r.ok, true, r.out);
    assert.match(r.out, /11 pages/);
  });
  test('a missing drawing', () => {
    const r = spoiled((d) => rmSync(path.join(d, 'assets', 'art', 'mon-oc-huong.svg')));
    assert.equal(r.ok, false);
    assert.match(r.out, /missing file assets\/art\/mon-oc-huong\.svg/);
  });
  test('a root-absolute link (breaks under /ocquynhmai-web/)', () => {
    const r = spoiled((d) => edit(d, 'thuc-don.html', 'href="index.html"', 'href="/index.html"'));
    assert.equal(r.ok, false);
    assert.match(r.out, /root-absolute/);
  });
  test('a link to an id that does not exist', () => {
    const r = spoiled((d) => edit(d, 'index.html', 'href="thuc-don.html#mon-oc-huong"', 'href="thuc-don.html#khong-co"'));
    assert.equal(r.ok, false);
    assert.match(r.out, /no id "khong-co"/);
  });
  test('an English page linking a missing page', () => {
    const r = spoiled((d) => edit(d, 'en/index.html', 'href="menu.html"', 'href="thuc-don.html"'));
    assert.equal(r.ok, false);
    assert.match(r.out, /missing file en\/thuc-don\.html/);
  });
  test('an orphan file', () => {
    const r = spoiled((d) => writeFileSync(path.join(d, 'assets', 'art', 'thua.svg'), '<svg/>'));
    assert.equal(r.ok, false);
    assert.match(r.out, /orphan file never referenced: assets\/art\/thua\.svg/);
  });
  test('an image without alt', () => {
    const r = spoiled((d) => edit(d, 've-quan.html', ' alt="Vòng xoắn', ' data-alt="Vòng xoắn'));
    assert.equal(r.ok, false);
    assert.match(r.out, /without alt/);
  });
  test('the description for crawlers names a logo file that is not there', () => {
    const r = spoiled((d) => edit(d, 'index.html', 'assets/art/bieu-tuong.svg"', 'assets/art/khong-co.svg"'));
    assert.equal(r.ok, false);
    assert.match(r.out, /JSON-LD "[^"]*khong-co\.svg" -> missing file assets\/art\/khong-co\.svg/);
  });
  test('the description for crawlers is broken JSON', () => {
    const r = spoiled((d) => edit(d, 'index.html', '<script type="application/ld+json">{', '<script type="application/ld+json">{,'));
    assert.equal(r.ok, false);
    assert.match(r.out, /JSON-LD block is not valid JSON/);
  });
  test('a script that imports a file that is not there', () => {
    const r = spoiled((d) => rmSync(path.join(d, 'assets', 'opening.js')));
    assert.equal(r.ok, false);
    assert.match(r.out, /import "\.\/opening\.js" -> missing file assets\/opening\.js/);
  });
  test('an insecure http link', () => {
    const r = spoiled((d) => edit(d, 'index.html', 'href="thuc-don.html"', 'href="http://example.com/"'));
    assert.equal(r.ok, false);
    assert.match(r.out, /insecure http/);
  });
  test('404.html without its <base>', () => {
    const r = spoiled((d) => edit(d, '404.html', '<base href="/">', ''));
    assert.equal(r.ok, false);
    assert.match(r.out, /404\.html needs <base href>/);
  });
  test('a target=_blank link without rel=noopener', () => {
    const r = spoiled((d) => edit(d, 'index.html', 'href="thuc-don.html"', 'href="https://example.com/" target="_blank"'));
    assert.equal(r.ok, false);
    assert.match(r.out, /noopener/);
  });
});
