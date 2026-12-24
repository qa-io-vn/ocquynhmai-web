// What a visitor can do: the phone menu, the other language, the board of dots, the dish search, the lamps of the last evenings.
import { test, expect, atPage, PAGES } from './fixtures.js';
import { shopTime } from '../shop.mjs';

test.describe('phone menu (state transitions: closed -> open -> closed)', () => {
  test.use({ viewport: { width: 360, height: 800 } });

  test('the button opens and closes the menu and says so', async ({ page }) => {
    await page.goto('index.html');
    const btn = page.locator('.menu-btn');
    const panel = page.locator('#site-nav');
    for (const [name, open] of [['Mở menu', false], ['Đóng menu', true], ['Mở menu', false]]) {
      await expect(btn).toHaveAttribute('aria-expanded', String(open));
      await expect(btn).toHaveAccessibleName(name);
      await expect(panel).toBeVisible({ visible: open });
      await btn.click();
    }
  });
  test('Escape closes the open menu and gives focus back to the button; with the menu closed it does nothing', async ({ page }) => {
    await page.goto('en/index.html');
    await page.keyboard.press('Escape');
    await expect(page.locator('.menu-btn')).toHaveAttribute('aria-expanded', 'false');
    await page.locator('.menu-btn').click();
    await page.locator('#site-nav').getByRole('link', { name: 'Menu', exact: true }).focus();
    await page.keyboard.press('Escape');
    await expect(page.locator('#site-nav')).toBeHidden();
    await expect(page.locator('.menu-btn')).toBeFocused();
    await expect(page.locator('.menu-btn')).toHaveAccessibleName('Open menu');
  });
  test('a link in the menu leads to its page', async ({ page }) => {
    await page.goto('index.html');
    await page.locator('.menu-btn').click();
    await page.locator('#site-nav').getByRole('link', { name: 'Cửa hàng' }).click();
    await expect(page).toHaveURL(atPage('tim-quan.html'));
  });
  test('without JavaScript the links are simply shown and there is no dead button', async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 360, height: 800 } });
    const page = await ctx.newPage();
    await page.goto('index.html');
    await expect(page.locator('.menu-btn')).toBeHidden();
    await expect(page.locator('.search-btn')).toBeHidden();
    await expect(page.locator('#site-nav').getByRole('link', { name: 'Thực đơn' })).toBeVisible();
    await expect(page.locator('.bang-dom')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    await ctx.close();
  });
});

test.describe('language switch: the same page in the other language', () => {
  for (const p of PAGES) {
    test(p.file, async ({ page }) => {
      const twin = PAGES.find((q) => q.key === p.key && q.lang !== p.lang);
      await page.goto(p.file);
      await expect(page.locator('.lang')).toHaveAccessibleName(p.lang === 'vi' ? 'English' : 'Tiếng Việt');
      await page.locator('.lang').click();
      await expect(page).toHaveURL(atPage(twin.file));
      await expect(page.locator('html')).toHaveAttribute('lang', twin.lang);
    });
  }
});

test.describe('the board of dots', () => {
  test('on the home page a dish leads to that dish on the menu page, on a phone and on a desktop', async ({ page }) => {
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('index.html');
      await page.locator('.bang-dom a', { hasText: 'Sò huyết' }).click();
      await expect(page).toHaveURL(/thuc-don\.html#mon-so-huyet$/);
      await expect(page.locator('#mon-so-huyet')).toBeInViewport();
    }
  });
  test('on the menu page it jumps within the page', async ({ page }) => {
    await page.goto('thuc-don.html');
    await page.locator('.bang-dom a', { hasText: 'Cua đồng' }).click();
    await expect(page).toHaveURL(/thuc-don\.html#mon-cua-dong$/);
    await expect(page.locator('#mon-cua-dong')).toBeInViewport();
  });
  test('a screen reader hears a real table: dish, way, and whether it can be cooked so', async ({ page }) => {
    await page.goto('index.html');
    const table = page.getByRole('table', { name: 'Bảng đốm: món nào nấu được cách nào' });
    await expect(table.getByRole('columnheader').nth(3)).toHaveText('Xào bơ tỏi');
    const row = table.getByRole('row').filter({ hasText: 'Ốc hương' });
    await expect(row.getByRole('rowheader')).toHaveText('Nên thử: Ốc hương 120.000đ');
    expect((await row.getByRole('cell').allTextContents()).map((s) => s.trim())).toEqual(['', 'nấu được', '', 'nên thử cách này', '', 'nấu được', '', '']);
  });
});

// State transitions closed -> open -> typing -> closed; equivalence classes of the query (accented, unaccented, upper case,
// several words, English, no match, blank, markup).
test.describe('dish search', () => {
  const open = async (page, file = 'index.html') => {
    await page.goto(file);
    if (await page.locator('.menu-btn').isVisible()) await page.locator('.menu-btn').click();
    await page.locator('.search-btn').click();
  };

  test('the button opens the panel, focuses the field and says so; Escape closes it and gives focus back', async ({ page }) => {
    await open(page);
    const btn = page.locator('.search-btn');
    await expect(btn).toHaveAccessibleName('Đóng tìm món');
    await expect(page.locator('#dish-q')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('#dish-search')).toBeHidden();
    await expect(btn).toBeFocused();
    await expect(btn).toHaveAttribute('aria-expanded', 'false');
    await expect(btn).toHaveAccessibleName('Tìm món');
  });
  for (const [q, want] of [['Ốc hương', 'Ốc hương'], ['oc huong', 'Ốc hương'], ['OC HUONG', 'Ốc hương'], ['  so   diep ', 'Sò điệp'], ['ghe', 'Ghẹ'], ['cua', 'Cua đồng'], ['rau muong', 'Rau muống xào tỏi']]) {
    test(`"${q}" finds ${want} first (accents, case and spaces do not matter)`, async ({ page }) => {
      await open(page);
      await page.locator('#dish-q').fill(q);
      const names = await page.locator('.hits .n').allTextContents();
      expect(names[0]).toBe(want);
      await expect(page.locator('#dish-search .count')).toHaveText(`${names.length} món`);
    });
  }
  test('"oc" lists the five snail dishes first', async ({ page }) => {
    await open(page);
    await page.locator('#dish-q').fill('oc');
    for (const n of (await page.locator('.hits .n').allTextContents()).slice(0, 5)) expect(n).toMatch(/^Ốc /);
  });
  test('no match: a kind line; blank: nothing at all; markup: shown as text, never run', async ({ page }) => {
    await open(page);
    for (const [q, line] of [['pizza', 'Không thấy món này. Bạn thử tên khác nhé.'], ['   ', ''], ['<img src=x onerror=alert(1)>', 'Không thấy món này. Bạn thử tên khác nhé.']]) {
      await page.locator('#dish-q').fill(q);
      await expect(page.locator('.hits li')).toHaveCount(0);
      await expect(page.locator('#dish-search .count')).toHaveText(line);
      await expect(page.locator('#dish-search img')).toHaveCount(0);
    }
  });
  test('a result shows the drawing and the price, and leads to the dish on the menu page', async ({ page }) => {
    await open(page);
    await page.locator('#dish-q').fill('ghe');
    const hit = page.locator('.hits a').first();
    await expect(hit.locator('img')).toHaveAttribute('src', 'assets/art/mon-ghe.svg');
    await expect(hit.locator('.gia')).toHaveText('150.000đ/kg');
    await hit.click();
    await expect(page).toHaveURL(/thuc-don\.html#mon-ghe$/);
    await expect(page.locator('#mon-ghe')).toBeInViewport();
  });
  test('on the menu page of a phone a result closes the panel and jumps within the page', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await open(page, 'thuc-don.html');
    await expect(page.locator('#site-nav')).toBeHidden();
    await page.locator('#dish-q').fill('tra da');
    await page.locator('.hits a').first().click();
    await expect(page.locator('#dish-search')).toBeHidden();
    await expect(page.locator('#mon-tra-da')).toBeInViewport();
  });
  test('English page: English names with the Vietnamese name under them; Vietnamese queries work too', async ({ page }) => {
    await open(page, 'en/index.html');
    for (const q of ['scallop', 'so diep']) {
      await page.locator('#dish-q').fill(q);
      await expect(page.locator('.hits .n').first()).toHaveText('ScallopsSò điệp');
      await expect(page.locator('.hits a').first()).toHaveAttribute('href', 'menu.html#mon-so-diep');
    }
  });
});

test.describe('the seven lamps on the page (the shop\'s clock, whatever the visitor\'s)', () => {
  const look = (page) => page.evaluate(() => ({ lit: document.querySelectorAll('.truoc .bay-den .sang').length, soon: !document.querySelector('.truoc').hidden, open: !document.querySelector('.sau').hidden }));
  const cases = [
    [-8, '23:59', { lit: 0, soon: true, open: false }],
    [-7, '17:59', { lit: 0, soon: true, open: false }],
    [-7, '18:00', { lit: 1, soon: true, open: false }],
    [-1, '18:00', { lit: 7, soon: true, open: false }],
    [0, '00:00', { lit: 7, soon: false, open: true }],
    [1, '12:00', { lit: 7, soon: false, open: true }],
  ];
  for (const timezoneId of ['Asia/Ho_Chi_Minh', 'America/New_York', 'Pacific/Auckland']) {
    test.describe(timezoneId, () => {
      test.use({ timezoneId });
      test('8, 7, 1 and 0 days before, and the day after', async ({ page, filled }) => {
        for (const [days, hhmm, want] of cases) {
          await page.clock.setFixedTime(shopTime(days, hhmm));
          for (const f of ['index.html', 'tim-quan.html']) {
            await page.goto(filled + f);
            expect(await look(page), `${f}, ${days} days, ${hhmm}`).toEqual(want);
          }
        }
      });
    });
  }
  test('a screen reader hears how many burn; from the opening day it hears the hours', async ({ page, filled }) => {
    await page.clock.setFixedTime(shopTime(-3, '20:00'));
    await page.goto(filled + 'index.html');
    await expect(page.getByRole('img', { name: 'Bảy ngọn đèn, 5 ngọn đã sáng' })).toBeVisible();
    await expect(page.getByText('Quán mở cửa ngày 10/01/2027.')).toBeVisible();
    await page.clock.setFixedTime(shopTime(0, '09:00'));
    await page.reload();
    await expect(page.getByRole('table', { name: 'Giờ mở cửa' })).toContainText('16:00–23:30');
    await expect(page.getByRole('heading', { name: 'Sắp mở' })).toHaveCount(0);
  });
  test('as shipped (no date): seven dark lamps on any day', async ({ page }) => {
    for (const when of ['2020-01-01T12:00:00Z', '2035-01-01T12:00:00Z']) {
      await page.clock.setFixedTime(new Date(when));
      await page.goto('index.html');
      await expect(page.getByRole('heading', { name: 'Sắp mở' })).toBeVisible();
      await expect(page.locator('.bay-den i')).toHaveCount(7);
      await expect(page.locator('.bay-den .sang')).toHaveCount(0);
    }
  });
});

test('the contact button of a shop with contacts opens its four channels', async ({ page, filled }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(filled + 'index.html');
  await page.locator('.fab summary').click();
  for (const a of await page.locator('.fab a').all()) await expect(a).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.fab a')).toHaveText(['Gọi quán', 'Zalo', 'Messenger', 'Chỉ đường']);
});
