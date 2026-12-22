// Layout at every width a visitor may bring, from a small phone to a 4K monitor.
// ISTQB: boundary value analysis on each breakpoint of main.css (380/381, 420/421, 700/701, 900/901, 1023/1024, 1599/1600 and
// the big-screen steps), equivalence classes in between (390 phone, 768 tablet, 1440 laptop, 2560 QHD), a checklist
// per page, and two classes of data: the site as shipped (most facts hidden) and a synthetic shop with every fact
// filled, long ones on purpose (none of them real), with table ordering live.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test as base, expect, PAGES, BASE_PATH } from './fixtures.js';
import { startServer } from '../../scripts/serve.mjs';

const WIDTHS = [320, 360, 380, 381, 390, 420, 421, 480, 600, 700, 701, 768, 820, 900, 901, 1023, 1024, 1100, 1280, 1440, 1599, 1600, 1920, 2400, 2560, 3200, 3840];
/** Up to this width the header shows the menu button (main.css "tablets"). */
const TABLET = 1023;
/** Up to this width the must-try dishes stand two a row and the footer stacks (main.css "narrow tablets"). */
const NARROW = 900;
/** Up to this width the hero stacks (main.css "phones"). */
const PHONE = 700;
/** From this width up every cooking way and every price keeps to one line; narrower, a long one may break inside its card. */
const SMALL = 360;

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** Every fact filled and long (synthetic: none is real), two rows of hours, table ordering live. */
function filledData() {
  const d = JSON.parse(readFileSync(path.join(root, 'data', 'site.json'), 'utf8'));
  d.contact = {
    address: 'Số 123 Đường Mẫu Thật Dài, Phường Thử Nghiệm, Quận Mẫu, Thành phố Thử',
    mapsLink: 'https://maps.app.goo.gl/mau123',
    phone: '0900 000 000',
    zaloOa: 'https://zalo.me/0000000000',
    facebook: 'https://facebook.com/trang-mau-ten-that-dai',
    messenger: 'https://m.me/trang-mau',
    parking: 'Gửi xe máy trước cửa quán, ô tô gửi ở bãi đối diện',
    legalName: 'Hộ kinh doanh Mẫu Thử Tên Dài',
  };
  d.hours.rows = [
    { days: [1, 2, 3, 4, 5], vi: 'Thứ Hai – Thứ Sáu', en: 'Monday – Friday', open: '16:00', close: '23:30' },
    { days: [6, 0], vi: 'Thứ Bảy, Chủ Nhật', en: 'Saturday, Sunday', open: '15:00', close: '00:30' },
  ];
  d.hours.holidays = { vi: 'Lịch nghỉ Tết và các ngày lễ lớn quán báo trên trang Zalo OA', en: 'The shop posts its Tet and public holiday closing days on its Zalo OA page' };
  d.story = {
    vi: 'Một đoạn chuyện thử, dài vừa đủ để xuống vài dòng trên màn hình hẹp: quán nấu từng đĩa khi khách gọi, mỗi món có vài cách làm.',
    en: 'A test story, long enough to run over a few lines on a narrow screen: every plate is cooked to order, each dish in a few ways.',
  };
  d.ordering = { live: true };
  return d;
}

/** filled: the address of the synthetic shop's pages, built and served once per worker. */
const test = base.extend({
  filled: [
    async ({}, use) => {
      const tmp = mkdtempSync(path.join(tmpdir(), 'oqm-responsive-'));
      const file = path.join(tmp, 'site.json');
      const dist = path.join(tmp, 'dist');
      writeFileSync(file, JSON.stringify(filledData()));
      execFileSync(process.execPath, ['scripts/build.mjs'], { cwd: root, env: { ...process.env, SITE_DATA: file, DIST_DIR: dist }, stdio: 'pipe' });
      const server = await startServer(0, dist);
      await use(`http://localhost:${server.address().port}${BASE_PATH}`);
      await new Promise((done) => server.close(done));
      rmSync(tmp, { recursive: true, force: true });
    },
    { scope: 'worker' },
  ],
});

/** Everything measured in the page, in on-screen pixels (getBoundingClientRect includes the big-screen zoom). */
function measure() {
  const de = document.documentElement;
  const vw = de.clientWidth;
  const zoom = parseFloat(getComputedStyle(document.querySelector('main')).zoom) || 1;
  const box = (el) => el.getBoundingClientRect();
  const shown = (el) => !!el && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden' && box(el).width > 0;
  const name = (el) => `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : ''}`;
  const say = (el) => `${name(el)} "${(el.textContent || '').trim().slice(0, 28)}"`;
  /** The box of an element's own text (not of its children: a chip holds a note for screen readers). */
  const textBox = (el) => {
    let l = Infinity;
    let r = -Infinity;
    for (const node of el.childNodes) {
      if (node.nodeType !== 3 || !node.textContent.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const b of range.getClientRects()) {
        l = Math.min(l, b.left);
        r = Math.max(r, b.right);
      }
    }
    return { left: l, right: r, width: r - l };
  };
  /** How many lines an element's own text takes. */
  const lines = (el) => {
    const tops = new Set();
    for (const node of el.childNodes) {
      if (node.nodeType !== 3 || !node.textContent.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const b of range.getClientRects()) if (b.width > 0) tops.add(Math.round(b.top));
    }
    return tops.size;
  };
  /** One line of text: no taller than one and a half lines plus the element's own padding and border. */
  const oneLine = (el) => {
    const cs = getComputedStyle(el);
    const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2;
    const extra = ['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth'].reduce((s, k) => s + parseFloat(cs[k]), 0);
    return box(el).height / zoom <= lh * 1.5 + extra + 1;
  };
  const mid = (el) => box(el).top + box(el).height / 2;
  /** Where a text goes to a new line right after a character that is no space, slash or hyphen: cut inside a word. */
  const cutWords = (el) => {
    const out = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let last = null; // the last visible character: where its line ends, and the character
    let gap = false; // white space since then
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent;
      for (let i = 0; i < text.length; i++) {
        if (!text[i].trim()) {
          gap = true;
          continue;
        }
        const range = document.createRange();
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        const r = range.getBoundingClientRect();
        if (!r.height) continue;
        if (last && r.top >= last.bottom - 1 && !gap && !'/-–'.includes(last.ch)) out.push(`${text.slice(Math.max(0, i - 8), i)}|${text.slice(i, i + 8)}`);
        last = { bottom: r.bottom, ch: text[i] };
        gap = false;
      }
    }
    return out;
  };
  /** Opening time ranges ("16:00 – 23:30") that break across two lines, anywhere in the page's main part. */
  const brokenRanges = [];
  const texts = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT);
  for (let node = texts.nextNode(); node; node = texts.nextNode()) {
    if (!shown(node.parentElement)) continue;
    for (const hit of node.textContent.matchAll(/\d{1,2}:\d{2} – \d{1,2}:\d{2}/g)) {
      const range = document.createRange();
      range.setStart(node, hit.index);
      range.setEnd(node, hit.index + hit[0].length);
      const tops = new Set([...range.getClientRects()].filter((b) => b.width > 0).map((b) => Math.round(b.top)));
      if (tops.size > 1) brokenRanges.push(`${hit[0]} in ${name(node.parentElement)}`);
    }
  }

  // header: the menu button, or every link, the language switch, the search and the button on one row inside the window
  const btn = document.querySelector('.menu-btn');
  const burger = shown(btn);
  const navLinks = [...document.querySelectorAll('.nav-panel ul a')];
  const row = [...document.querySelectorAll(burger ? '.logo, .search-btn, .menu-btn' : '.logo, .nav-panel ul a, .lang, .nav-panel .r .btn, .search-btn')].filter(shown);
  const mids = row.map(mid);
  const header = {
    burger,
    panelShown: shown(document.querySelector('.nav-panel')),
    wrapped: burger ? [] : navLinks.filter((a) => !oneLine(a)).map(say),
    rowSpread: (Math.max(...mids) - Math.min(...mids)) / zoom,
    cut: row.filter((e) => box(e).right > vw + 0.5 || box(e).left < -0.5).map(name),
  };

  // nothing visible lies outside the window (a strip that scrolls sideways on purpose keeps its own content)
  const clipsX = (el) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).overflowX !== 'visible') return true;
    return false;
  };
  const offscreen = [];
  for (const el of document.querySelectorAll('header *, main *, footer *, .fab, .fab *')) {
    if (!(el instanceof HTMLElement) || !shown(el) || el.closest('.sr-only, [hidden]') || clipsX(el)) continue;
    const r = box(el);
    if (r.right > vw + 0.5 || r.left < -0.5) offscreen.push(`${name(el)} ${Math.round(r.left)}..${Math.round(r.right)}`);
  }

  // every text of a card stays inside the card
  const hasText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  const spill = [];
  for (const card of document.querySelectorAll('.dish, .card, .steps li, .tent, .sign-box, .soon, .legend, .row')) {
    if (!shown(card)) continue;
    const c = box(card);
    for (const el of card.querySelectorAll('*')) {
      if (!hasText(el) || !shown(el) || el.closest('.sr-only')) continue;
      const t = textBox(el);
      if (t.width > 0 && (t.left < c.left - 1 || t.right > c.right + 1)) spill.push(`${say(el)} in ${name(card)}`);
    }
  }

  // the home page: the hero's two parts and the must-try dishes
  const heroText = document.querySelector('.hero .wrap > :not(.art)');
  const heroArt = document.querySelector('.hero .art');
  const sig = [...document.querySelectorAll('.sig > *')];
  const times = [...document.querySelectorAll('.hours tr:not(.hol) td')].filter(shown);
  // the footer links row by row
  const footRows = new Map();
  for (const a of [...document.querySelectorAll('.foot-links a')].filter(shown)) footRows.set(Math.round(box(a).top), (footRows.get(Math.round(box(a).top)) || 0) + 1);
  const footer = box(document.querySelector('footer')).bottom + window.scrollY;
  return {
    overflow: de.scrollWidth - vw,
    header,
    offscreen: offscreen.slice(0, 8),
    spill: spill.slice(0, 8),
    brokenChips: [...document.querySelectorAll('.chips li, .ways-strip li')].filter((e) => shown(e) && !oneLine(e)).map(say).slice(0, 8),
    brokenPrices: [...document.querySelectorAll('.dish .price')].filter((e) => shown(e) && !oneLine(e)).map(say),
    brokenRanges,
    brokenPhones: [...document.querySelectorAll('a[href^="tel:"]')].filter((a) => shown(a) && /\d/.test(a.textContent) && lines(a) > 1).map(say),
    cutLinks: [...document.querySelectorAll('.contact .v')].filter(shown).flatMap(cutWords),
    // the open-now pill: its dot stays beside its words
    splitPills: [...document.querySelectorAll('[data-hours-status]')]
      .filter(shown)
      .filter((p) => p.querySelector('.dot') && p.querySelector('[data-text]') && box(p.querySelector('.dot')).bottom <= box(p.querySelector('[data-text]')).top + 1)
      .map(say),
    // room in the times' column beyond the widest time: none, so the day names get the rest of the card
    hoursSlack: times.length ? Math.min(...times.map((e) => box(e).width - textBox(e).width - (parseFloat(getComputedStyle(e).paddingLeft) + parseFloat(getComputedStyle(e).paddingRight)) * zoom)) / zoom : null,
    // stacked: the two parts share the same columns of the window instead of standing side by side
    heroStacked: heroText && heroArt ? box(heroArt).left < box(heroText).right - 4 && box(heroText).left < box(heroArt).right - 4 : null,
    // the line above the hero's heading, and the snail of the logo beside or above it
    kickLines: document.querySelector('.hero .kick') ? lines(document.querySelector('.hero .kick')) : null,
    snail: [...document.querySelectorAll('.hero .art img.snail')].filter(shown).map((e) => ({ w: box(e).width / zoom, ratio: box(e).width / box(e).height, inArt: box(e).left >= box(heroArt).left - 1 && box(e).right <= box(heroArt).right + 1 })),
    // the find page without a map: the hours card and the signboard
    findParts: [...document.querySelectorAll('.find.sign > *')].filter(shown).map((e) => ({ left: Math.round(box(e).left), w: box(e).width / zoom })),
    sigCols: sig.length ? new Set(sig.map((e) => Math.round(box(e).left))).size : null,
    sigCount: sig.length,
    footRows: [...footRows.values()],
    containerShare: box(document.querySelector('main .wrap')).width / vw,
    footerGap: Math.abs(footer - Math.max(window.innerHeight, de.scrollHeight)),
    zoom,
  };
}

/** The checklist for one page at one width. */
function check(m, at, w) {
  expect(m.overflow, `${at}: the page scrolls sideways`).toBeLessThanOrEqual(0);
  expect(m.offscreen, `${at}: something lies outside the window`).toEqual([]);
  expect(m.header.burger, `${at}: menu button shown only up to ${TABLET} px`).toBe(w <= TABLET);
  expect(m.header.panelShown, `${at}: the links are folded away behind the menu button`).toBe(w > TABLET);
  expect(m.header.wrapped, `${at}: a header link wraps`).toEqual([]);
  expect(m.header.rowSpread, `${at}: the header is not one row`).toBeLessThanOrEqual(8);
  expect(m.header.cut, `${at}: header items cut off`).toEqual([]);
  expect(m.spill, `${at}: text runs out of its card`).toEqual([]);
  if (w >= SMALL) expect(m.brokenChips, `${at}: a cooking-way chip breaks into two lines`).toEqual([]);
  if (w >= SMALL) expect(m.brokenPrices, `${at}: a price breaks into two lines`).toEqual([]);
  expect(m.brokenRanges, `${at}: an opening time range breaks across two lines`).toEqual([]);
  expect(m.brokenPhones, `${at}: a phone number breaks across two lines`).toEqual([]);
  expect(m.cutLinks, `${at}: a contact link is cut inside a word`).toEqual([]);
  expect(m.splitPills, `${at}: the open-now dot sits above its words`).toEqual([]);
  if (m.hoursSlack !== null) expect(m.hoursSlack, `${at}: the times' column takes room the day names need`).toBeLessThanOrEqual(2);
  if (m.heroStacked !== null) expect(m.heroStacked, `${at}: hero stacked only up to ${PHONE} px`).toBe(w <= PHONE);
  if (m.kickLines !== null) expect(m.kickLines, `${at}: the line above the hero's heading breaks in two`).toBe(1);
  if (m.heroStacked !== null) {
    // one snail shows (the day or the evening drawing), whole inside its part of the hero, in the logo's own proportions
    expect(m.snail.length, `${at}: one snail in the hero`).toBe(1);
    expect(m.snail[0].inArt, `${at}: the snail sticks out of its part of the hero`).toBe(true);
    expect(Math.abs(m.snail[0].ratio - 173 / 109), `${at}: the snail is squeezed or stretched`).toBeLessThan(0.02);
    expect(m.snail[0].w, `${at}: the snail is too small to read as the logo's snail`).toBeGreaterThanOrEqual(w <= PHONE ? 200 : 260);
  }
  if (m.findParts.length) {
    // the signboard stands beside the hours card only where the card keeps room for a line of hours
    expect(m.findParts.length, `${at}: the hours card and the signboard`).toBe(2);
    expect(new Set(m.findParts.map((p) => p.left)).size, `${at}: card and signboard side by side only above ${NARROW} px`).toBe(w <= NARROW ? 1 : 2);
    for (const p of m.findParts) expect(p.w, `${at}: a part of the find page is too narrow`).toBeGreaterThanOrEqual(Math.min(280, w - 48));
  }
  if (m.sigCount === 4) expect(m.sigCols, `${at}: must-try dishes two a row up to ${NARROW} px, four above`).toBe(w <= NARROW ? 2 : 4);
  if (m.footRows.length > 1) expect(Math.min(...m.footRows), `${at}: a footer link stands alone on its row (${m.footRows.join(' + ')})`).toBeGreaterThanOrEqual(2);
  expect(m.footerGap, `${at}: the footer does not reach the bottom`).toBeLessThanOrEqual(1);
  // a wide monitor: the page grows with it instead of sitting small in the middle
  if (w >= 1920) expect(m.containerShare, `${at}: content too narrow for the screen`).toBeGreaterThanOrEqual(0.6);
  if (w < 1600) expect(m.zoom, `${at}: design size below 1600 px`).toBe(1);
}

test.describe('responsive layout', () => {
  for (const w of WIDTHS) {
    test(`${w} px wide: every page of the site as shipped`, async ({ page, problems }) => {
      await page.setViewportSize({ width: w, height: 900 });
      for (const p of PAGES) {
        await page.goto(p.file);
        await page.waitForLoadState('networkidle');
        check(await page.evaluate(measure), `${p.file} at ${w} px`, w);
      }
      expect(problems).toEqual([]);
    });

    test(`${w} px wide: every page of a shop with every fact filled`, async ({ page, problems, filled }) => {
      await page.setViewportSize({ width: w, height: 900 });
      for (const p of PAGES) {
        await page.goto(filled + p.file);
        await page.waitForLoadState('networkidle');
        check(await page.evaluate(measure), `filled ${p.file} at ${w} px`, w);
      }
      expect(problems).toEqual([]);
    });
  }

  test('big screens: header, content, footer and the floating button grow by the same step, on both sides of every step', async ({ page, filled }) => {
    const steps = [[1599, 1], [1600, 1.12], [1919, 1.12], [1920, 1.25], [2399, 1.25], [2400, 1.4], [3199, 1.4], [3200, 1.75], [3599, 1.75], [3600, 2]];
    await page.goto(filled + 'index.html');
    for (const [w, z] of steps) {
      await page.setViewportSize({ width: w, height: 900 });
      const got = await page.evaluate(() => ['.site-header', 'main', '.site-footer', '.fab'].map((sel) => parseFloat(getComputedStyle(document.querySelector(sel)).zoom)));
      expect(got, `${w} px`).toEqual([z, z, z, z]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${w} px: sideways overflow`).toBeLessThanOrEqual(0);
      // the floating button stays whole inside the window
      const fab = await page.locator('.fab summary').boundingBox();
      expect(fab.x + fab.width, `${w} px: floating button inside the window`).toBeLessThanOrEqual(w);
      expect(fab.y + fab.height, `${w} px: floating button inside the window`).toBeLessThanOrEqual(900);
    }
  });

  test('1280 px keeps the design size (no zoom below 1600 px)', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('index.html');
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('main')).zoom)).toBe('1');
    expect(await page.locator('main .wrap').first().evaluate((e) => e.getBoundingClientRect().width)).toBe(1160);
  });

  for (const w of [390, 768]) {
    test(`the menu button at ${w} px unfolds the links as a plain list (no frame borrowed from the open-now pill)`, async ({ page, filled }) => {
      await page.setViewportSize({ width: w, height: 900 });
      await page.goto(filled + 'index.html');
      await page.locator('.menu-btn').click();
      const panel = page.locator('.nav-panel');
      await expect(panel).toBeVisible();
      // the panel's "open" state shares its class name with the open-now pill: none of the pill's look may reach it
      const look = await panel.evaluate((e) => {
        const cs = getComputedStyle(e);
        return { border: cs.borderTopWidth, radius: cs.borderTopLeftRadius, display: cs.display, marginTop: cs.marginTop, paddingLeft: cs.paddingLeft, background: cs.backgroundColor };
      });
      expect(look).toEqual({ border: '0px', radius: '0px', display: 'flex', marginTop: '0px', paddingLeft: '0px', background: 'rgba(0, 0, 0, 0)' });
      // the links start where the logo starts, and each one is a full row inside the window
      const logoLeft = (await page.locator('.logo').boundingBox()).x;
      for (const a of await page.locator('.nav-panel ul a').all()) {
        await expect(a).toBeInViewport({ ratio: 1 });
        expect(Math.abs((await a.boundingBox()).x - logoLeft), 'a link lines up with the logo').toBeLessThanOrEqual(1);
      }
      // the pill itself keeps its look
      const pill = await page.locator('.hero [data-hours-status]').evaluate((e) => ({ border: getComputedStyle(e).borderTopWidth, radius: parseFloat(getComputedStyle(e).borderTopLeftRadius) }));
      expect(pill.border).toBe('1px');
      expect(pill.radius).toBeGreaterThan(100);
    });
  }

  test('a tablet (768 px): the menu button opens the links, and the search opens under the header, all inside the window', async ({ page, filled }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto(filled + 'index.html');
    const inside = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await page.locator('.menu-btn').click();
    await expect(page.locator('.nav-panel')).toBeVisible();
    for (const a of await page.locator('.nav-panel a').all()) await expect(a).toBeInViewport({ ratio: 1 });
    expect(await inside(), 'sideways overflow with the links open').toBeLessThanOrEqual(0);
    await page.keyboard.press('Escape');
    await expect(page.locator('.nav-panel')).toBeHidden();

    await page.locator('.search-btn').click();
    await page.locator('#dish-q').fill('oc');
    await expect(page.locator('.hits a').first()).toBeVisible();
    const panel = await page.locator('.search-panel').boundingBox();
    expect(panel.x).toBeGreaterThanOrEqual(0);
    expect(panel.x + panel.width).toBeLessThanOrEqual(768);
    expect(await inside(), 'sideways overflow with the search open').toBeLessThanOrEqual(0);
  });

  test('a QHD monitor (2560 × 1440): the search panel stays inside the window although the page is enlarged', async ({ page }) => {
    await page.setViewportSize({ width: 2560, height: 1440 });
    await page.goto('index.html');
    await page.locator('.search-btn').click();
    await page.locator('#dish-q').fill('o');
    await expect(page.locator('.hits a').first()).toBeVisible();
    const panel = await page.locator('.search-panel').boundingBox();
    expect(panel.y + panel.height, 'the panel ends above the bottom of the window').toBeLessThanOrEqual(1440);
    expect(panel.width, 'the panel spans the window').toBeGreaterThanOrEqual(2559);
  });
});
