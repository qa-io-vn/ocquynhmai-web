// Layout at every width a visitor may bring, from a small phone to a 4K monitor, and a phone held sideways.
// ISTQB: boundary values on each breakpoint of main.css (699/700, 1023/1024, 1599/1600 and the big-screen steps), equivalence
// classes in between, and two classes of data: the site as shipped and a synthetic shop with every fact, long ones on purpose.
import { test, expect, PAGES, NOT_FOUND } from './fixtures.js';
import { shopTime } from '../shop.mjs';

const WIDTHS = [320, 340, 360, 390, 412, 480, 600, 699, 700, 768, 844, 932, 1023, 1024, 1100, 1280, 1440, 1599, 1600, 1920, 2400, 2560, 3200, 3840];

/** Everything measured in the page, in on-screen pixels (getBoundingClientRect includes the big-screen zoom). */
function measure() {
  const vw = document.documentElement.clientWidth;
  const box = (e) => e.getBoundingClientRect();
  const all = (sel, root = document) => [...root.querySelectorAll(sel)].filter((e) => e.getClientRects().length && !e.closest('.sr-only'));
  const say = (e) => `<${e.tagName.toLowerCase()} class="${e.getAttribute('class') ?? ''}"> "${(e.textContent || '').trim().slice(0, 30)}"`;
  const zoom = parseFloat(getComputedStyle(document.querySelector('main')).zoom) || 1;
  const size = (e) => parseFloat(getComputedStyle(e).fontSize) * zoom;
  /** How many lines a text takes: a piece is on a new line when its middle is half a letter lower. */
  const lines = (e) => {
    const r = document.createRange();
    r.selectNodeContents(e);
    const mids = [...r.getClientRects()].filter((b) => b.width > 1).map((b) => b.top + b.height / 2).sort((a, b) => a - b);
    return mids.filter((m, i) => i === 0 || m - mids[i - 1] > size(e) / 2).length;
  };
  /** The box of the letters themselves: not of the element around them, and without the room a font keeps above and below them. */
  const ink = (e) => {
    if (e.matches('.vuong, .nut')) return box(e);
    const r = document.createRange();
    const rects = [];
    const texts = document.createTreeWalker(e, NodeFilter.SHOW_TEXT, (n) => (n.parentElement.closest('.sr-only') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT));
    while (texts.nextNode()) {
      r.selectNodeContents(texts.currentNode);
      rects.push(...r.getClientRects());
    }
    if (!rects.length) return box(e);
    const [left, top] = ['left', 'top'].map((k) => Math.min(...rects.map((b) => b[k])));
    const [right, bottom] = ['right', 'bottom'].map((k) => Math.max(...rects.map((b) => b[k])));
    const air = Math.max(0, (rects[0].height - 0.75 * size(e)) / 2);
    return { left, right, top: top + air, bottom: bottom - air };
  };
  const hit = (a, b, slack = 1) => a.left < b.right - slack && b.left < a.right - slack && a.top < b.bottom - slack && b.top < a.bottom - slack;

  // text outside the window (the shells of the home page are cut on purpose, words never)
  const hasText = (e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  const outside = all('body *').filter((e) => hasText(e) && (ink(e).right > vw + 0.5 || ink(e).left < -0.5)).map(say);

  // no two texts of one block run over each other
  const blocks = all('.bar, .nav-panel nav ul, .tools, .bang-dom .ten a, .mon-hang li, .sach-hinh li, .di-ung, .foot, .foot-links, .gio tr, .buoc li, .tam-cach, .khoa, .loi-mo, .mo-cua > div, .hai-cot');
  const overlaps = [];
  for (const b of blocks) {
    const parts = [...b.children].filter((e) => e.getClientRects().length && getComputedStyle(e).position !== 'absolute' && !e.matches('.sr-only'));
    for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) if (hit(ink(parts[i]), ink(parts[j]))) overlaps.push(`${say(parts[i])} x ${say(parts[j])}`);
  }

  // the board: a name never reaches the dots, the heads never run into each other, the headline stays clear of the heads
  const board = [];
  for (const row of all('.bang-dom tbody tr:not(.nhom)')) {
    const name = ink(row.querySelector('.chu'));
    const price = ink(row.querySelector('.gia'));
    const first = [...row.querySelectorAll('.o:not([class="o"])')][0];
    if (Math.max(name.right, price.right) > box(first).left && first.parentElement === row.children[1]) board.push(`${row.querySelector('.chu').textContent} touches its first dot`);
  }
  const heads = all('.bang-dom thead span');
  const slanted = heads.length > 0 && getComputedStyle(heads[0]).transform !== 'none';
  if (!slanted) for (let i = 1; i < heads.length; i++) if (hit(ink(heads[i - 1]), ink(heads[i]), 0)) board.push(`${heads[i - 1].textContent} x ${heads[i].textContent}`);
  for (const h of all('.bang .tieu-de')) for (const s of all('.bang-dom thead th, .bang-dom .goc p')) if (hit(ink(h), slanted ? ink(s) : box(s.querySelector('svg') ?? s), 2)) board.push(`headline x ${say(s)}`);

  const logo = box(document.querySelector('header .logo img'));
  return {
    sideways: document.documentElement.scrollWidth - vw,
    outside: outside.slice(0, 6),
    overlaps: overlaps.slice(0, 6),
    board: board.slice(0, 6),
    burger: all('.menu-btn').length === 1,
    row: all('.nav-panel nav a').filter((a) => Math.abs(box(a).top + box(a).height / 2 - (logo.top + logo.height / 2)) < 12).length,
    brokenPrices: all('.gia').filter((e) => lines(e) > 1).map(say),
    brokenHours: all('.gio td').filter((e) => lines(e) > 1).map(say),
    brokenPhones: all('a[href^="tel:"]').filter((e) => lines(e) > 1).map(say),
    h1Lines: all('h1').map(lines)[0],
    // the last line of the headline carries the lamp: it never drops alone onto a line of its own
    strayLamp: all('.lien').filter((e) => lines(e) > 1).map(say),
    lampBox: all('.bay-den i').map((e) => Math.abs(box(e).width - box(e).height)).filter((d) => d > 0.6).length,
    footer: Math.abs(box(document.querySelector('footer')).bottom + scrollY - Math.max(innerHeight, document.documentElement.scrollHeight)),
    share: Math.max(...all('main .wrap').map((e) => box(e).width)) / vw,
    zoom: ['.site-header', 'main', '.site-footer'].map((s) => Number(getComputedStyle(document.querySelector(s)).zoom)),
  };
}

const step = (w) => (w >= 3600 ? 2 : w >= 3200 ? 1.75 : w >= 2400 ? 1.4 : w >= 1920 ? 1.25 : w >= 1600 ? 1.12 : 1);

function check(m, at, w, key) {
  expect(m.sideways, `${at}: the page scrolls sideways`).toBeLessThanOrEqual(0);
  for (const k of ['outside', 'overlaps', 'board', 'brokenPrices', 'brokenHours', 'brokenPhones', 'strayLamp']) expect(m[k], `${at}: ${k}`).toEqual([]);
  expect(m.burger, `${at}: menu button up to 1023 px`).toBe(w < 1024);
  expect(m.row, `${at}: the links in one row with the logo`).toBe(w < 1024 ? 0 : 4);
  if (key === 'home') expect(m.h1Lines, `${at}: the headline keeps its four lines`).toBe(4);
  expect(m.lampBox, `${at}: a lamp is not round`).toBe(0);
  expect(m.footer, `${at}: the footer does not reach the bottom`).toBeLessThanOrEqual(1);
  if (w >= 1600) expect(m.share, `${at}: content too small for the screen`).toBeGreaterThanOrEqual(0.6);
  expect(m.zoom, `${at}: enlarged by the same step everywhere`).toEqual([step(w), step(w), step(w)]);
}

test.describe('responsive layout', () => {
  test.use({ reducedMotion: 'reduce' });
  for (const w of WIDTHS) {
    test(`${w} px wide: every page as shipped, and of a shop with every fact before and after its opening day`, async ({ page, filled, problems }) => {
      test.slow();
      await page.setViewportSize({ width: w, height: w === 844 || w === 932 ? 390 : 900 });
      for (const p of [...PAGES, NOT_FOUND]) {
        await page.goto(p.file);
        await page.evaluate(() => document.fonts.ready);
        check(await page.evaluate(measure), `${p.file} at ${w} px`, w, p.key);
      }
      for (const when of [shopTime(-2, '20:00'), shopTime(2, '20:00')]) {
        await page.clock.setFixedTime(when);
        for (const p of PAGES) {
          if (when > shopTime(0, '00:00') && !['home', 'find'].includes(p.key)) continue;
          await page.goto(filled + p.file);
          await page.evaluate(() => document.fonts.ready);
          check(await page.evaluate(measure), `filled ${p.file} at ${w} px, ${when.toISOString()}`, w, p.key);
        }
      }
      expect(problems.filter((x) => !x.includes('status of 404'))).toEqual([]);
    });
  }

  test('a phone held sideways (844 x 390): the headline and the button are on the first screen', async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto('index.html');
    await expect(page.locator('h1')).toBeInViewport({ ratio: 0.95 });
    await expect(page.locator('.vo .oc')).toBeInViewport();
  });

  for (const [w, h] of [[320, 568], [390, 844], [768, 1024], [844, 390], [740, 360], [667, 375], [1440, 900], [2560, 1440]]) {
    test(`the search panel at ${w} x ${h} spans the window and never ends below it`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await page.goto('index.html');
      if (w < 1024) await page.locator('.menu-btn').click();
      await page.locator('.search-btn').click();
      await page.locator('#dish-q').fill('o');
      await expect(page.locator('.hits a').first()).toBeVisible();
      expect(await page.evaluate(() => scrollY), 'the page did not move: a scrolled page would hide a panel that is too tall').toBe(0);
      const panel = await page.locator('.search-panel').boundingBox();
      expect(panel.x).toBeLessThanOrEqual(0.5);
      expect(panel.width).toBeGreaterThanOrEqual(w - 1);
      expect(panel.y + panel.height).toBeLessThanOrEqual(h + 1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    });
  }

  for (const w of [320, 390, 768, 1023]) {
    test(`the open menu at ${w} px: a full row per link, lined up with the logo`, async ({ page, filled }) => {
      await page.setViewportSize({ width: w, height: 900 });
      await page.goto(filled + 'index.html');
      await page.locator('.menu-btn').click();
      const left = (await page.locator('header .logo').boundingBox()).x;
      for (const a of await page.locator('.nav-panel nav a').all()) {
        await expect(a).toBeInViewport({ ratio: 1 });
        const b = await a.boundingBox();
        expect(Math.abs(b.x - left)).toBeLessThanOrEqual(1);
        expect(b.width).toBeGreaterThanOrEqual(w - 2 * left - 2);
      }
      for (const a of await page.locator('.tools > *').all()) await expect(a).toBeInViewport({ ratio: 1 });
    });
  }
});
