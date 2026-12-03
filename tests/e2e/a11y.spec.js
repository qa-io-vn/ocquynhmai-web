import AxeBuilder from '@axe-core/playwright';
import { test, expect, PAGES, NIGHT } from './fixtures.js';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

async function scan(page) {
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const report = (list) =>
    list.map((v) => `${v.id} [${v.impact}]: ${v.help}\n   ${v.nodes.slice(0, 4).map((n) => `${n.target.join(' ')}  ${n.any[0]?.message || n.failureSummary || ''}`).join('\n   ')}`).join('\n');
  return { all: results.violations, report };
}

test.describe('axe-core: no violations at all (WCAG 2.2 AA + best practice)', () => {
  for (const theme of ['day', 'night']) {
    for (const width of [360, 1440]) {
      for (const p of [...PAGES, { file: 'khong-co-trang.html' }]) {
        test(`${p.file} @${width}px, ${theme} theme`, async ({ page }) => {
          if (theme === 'night') await page.clock.setFixedTime(NIGHT);
          await page.setViewportSize({ width, height: 900 });
          await page.goto(p.file);
          expect(await page.locator('html').getAttribute('data-theme')).toBe(theme === 'night' ? 'dark' : null);
          const { all, report } = await scan(page);
          expect(all, report(all)).toEqual([]);
        });
      }
    }
  }

  test('the open phone menu', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('index.html');
    await page.locator('.menu-btn').click();
    await expect(page.locator('#site-nav')).toBeVisible();
    const { all, report } = await scan(page);
    expect(all, report(all)).toEqual([]);
  });
});

test.describe('keyboard', () => {
  test('the skip link is the first stop and moves focus to the content', async ({ page }) => {
    await page.goto('thuc-don.html');
    await page.keyboard.press('Tab');
    const skip = page.locator('a.skip');
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.locator('main#main')).toBeFocused();
  });

  test('every link and button in the header is reachable by Tab with a visible focus ring', async ({ page }) => {
    await page.goto('index.html');
    const seen = [];
    for (let i = 0; i < 10; i++) {
      await page.keyboard.press('Tab');
      const info = await page.evaluate(() => {
        const el = document.activeElement;
        const cs = getComputedStyle(el);
        return { text: (el.textContent || el.getAttribute('aria-label') || '').trim(), outline: cs.outlineStyle, inHeader: !!el.closest('header') };
      });
      if (!info.inHeader) continue;
      seen.push(info.text);
      expect(info.outline, info.text).toBe('solid');
    }
    for (const t of ['Trang chủ', 'Thực đơn', 'Về quán', 'Tìm quán', 'Chỉ đường']) expect(seen.join('|')).toContain(t);
  });

  test('touch targets in the header and the menu are at least 44 px tall', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('thuc-don.html');
    await page.locator('.menu-btn').click();
    for (const sel of ['.menu-btn', '.lang a', '.nav-panel .btn', '.side a', '.nav-panel ul a']) {
      for (const box of await page.locator(sel).evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))) expect(box, sel).toBeGreaterThanOrEqual(44);
    }
  });
});
