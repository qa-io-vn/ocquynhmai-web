import AxeBuilder from '@axe-core/playwright';
import { test, expect, PAGES, NOT_FOUND } from './fixtures.js';
import { shopTime } from '../shop.mjs';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
async function clean(page) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const say = (v) => `${v.id} [${v.impact}]: ${v.help}\n   ${v.nodes.slice(0, 4).map((n) => `${n.target.join(' ')}  ${n.any[0]?.message || n.failureSummary || ''}`).join('\n   ')}`;
  expect(violations, violations.map(say).join('\n')).toEqual([]);
}

test.describe('axe-core: no violations at all (WCAG 2.2 AA + best practice)', () => {
  test.use({ reducedMotion: 'reduce' });
  for (const width of [360, 1440]) {
    for (const p of [...PAGES, NOT_FOUND]) {
      test(`${p.file} at ${width} px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(p.file);
        await clean(page);
      });
    }
    // the pages that change with the facts, before and after the opening day
    for (const p of PAGES.filter((x) => x.key !== 'menu')) {
      test(`a shop with every fact: ${p.file} at ${width} px`, async ({ page, filled }) => {
        await page.setViewportSize({ width, height: 900 });
        for (const when of [shopTime(-3, '20:00'), shopTime(1, '20:00')]) {
          await page.clock.setFixedTime(when);
          await page.goto(filled + p.file);
          await clean(page);
        }
      });
    }
  }
  test('the open phone menu, and the open search with results', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('index.html');
    await page.locator('.menu-btn').click();
    await clean(page);
    await page.locator('.search-btn').click();
    await page.locator('#dish-q').fill('oc');
    await expect(page.locator('.hits a').first()).toBeVisible();
    await clean(page);
  });
});

test.describe('keyboard and touch', () => {
  test('the skip link is the first stop and moves focus to the content', async ({ page }) => {
    await page.goto('thuc-don.html');
    await page.keyboard.press('Tab');
    await expect(page.locator('a.skip')).toBeFocused();
    await expect(page.locator('a.skip')).toBeInViewport();
    await page.keyboard.press('Enter');
    await expect(page.locator('main#main')).toBeFocused();
  });

  test('every link and button of the page is reachable by Tab with a visible focus ring', async ({ page }) => {
    await page.goto('index.html');
    const want = await page.locator('a, button').evaluateAll((els) => els.filter((e) => e.getClientRects().length).length);
    const seen = new Set();
    for (let i = 0; i < want; i++) {
      await page.keyboard.press('Tab');
      const el = await page.evaluate(() => {
        const a = document.activeElement;
        return { id: [...document.querySelectorAll('a, button')].indexOf(a), text: a.textContent.trim(), outline: getComputedStyle(a).outlineStyle, width: parseFloat(getComputedStyle(a).outlineWidth) };
      });
      expect(el.outline, el.text).toBe('solid');
      expect(el.width, el.text).toBeGreaterThanOrEqual(3);
      seen.add(el.id);
    }
    expect(seen.size).toBe(want);
  });

  for (const width of [320, 390, 1024]) {
    test(`everything to tap is at least 44 px high and wide at ${width} px`, async ({ page, filled }) => {
      await page.setViewportSize({ width, height: 800 });
      for (const base of ['', filled]) {
        for (const p of PAGES) {
          await page.goto(base + p.file);
          if (await page.locator('.menu-btn').isVisible()) await page.locator('.menu-btn').click();
          const small = await page.locator('a:not(.skip), button, summary').evaluateAll((els) =>
            els
              .filter((e) => e.getClientRects().length && !(getComputedStyle(e).display === 'inline'))
              .map((e) => [e, e.getBoundingClientRect()])
              .filter(([, r]) => r.height < 43.5 || r.width < 43.5)
              .map(([e, r]) => `${e.textContent.trim().slice(0, 30)} ${Math.round(r.width)}x${Math.round(r.height)}`),
          );
          expect(small, `${base}${p.file}`).toEqual([]);
        }
      }
    });
  }

  test('no motion for a visitor who asks for less', async ({ page }) => {
    const motion = () => page.evaluate(() => [getComputedStyle(document.documentElement).scrollBehavior, getComputedStyle(document.querySelector('h1 .den'), '::after').animationName]);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('index.html');
    expect(await motion()).toEqual(['auto', 'none']);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    expect(await motion()).toEqual(['smooth', 'len-den']);
  });
});
