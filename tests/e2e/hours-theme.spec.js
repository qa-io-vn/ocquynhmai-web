// The evening theme and the "open now" line both read the shop's clock (Asia/Ho_Chi_Minh).
// ISTQB: boundary values around darkFrom/darkTo, state transitions open -> closed -> open across midnight,
// a decision table for openState, and independence from the visitor's own time zone.
import { test, expect, shopTime } from './fixtures.js';

const themeAt = async (page, when) => {
  await page.clock.setFixedTime(when);
  await page.goto('index.html');
  return page.locator('html').getAttribute('data-theme');
};

test.describe('evening theme: dark from 17:30 (included) to 05:00 (excluded), shop time', () => {
  const cases = [
    ['10:00', 0, null],
    ['17:29', 0, null],
    ['17:30', 0, 'dark'],
    ['23:59', 0, 'dark'],
    ['00:00', 1, 'dark'],
    ['04:59', 1, 'dark'],
    ['05:00', 1, null],
  ];
  for (const [hhmm, off, want] of cases) {
    test(`${hhmm}${off ? ' (next morning)' : ''} -> ${want ?? 'light'}`, async ({ page }) => {
      expect(await themeAt(page, shopTime(hhmm, off))).toBe(want);
    });
  }

  test('the dark theme really changes the colours (Bảng đen ground, Ớt chín accent)', async ({ page }) => {
    await themeAt(page, shopTime('20:00'));
    const c = await page.evaluate(() => ({ bg: getComputedStyle(document.body).backgroundColor, accent: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() }));
    expect(c.bg).toBe('rgb(31, 42, 36)');
    expect(c.accent).toBe('#FF7A5C');
  });
});

test.describe('a visitor in another time zone still gets the shop clock', () => {
  test.use({ timezoneId: 'America/New_York' });
  test('20:00 in the shop is 07:00 in New York: dark', async ({ page }) => {
    expect(await themeAt(page, shopTime('20:00'))).toBe('dark');
  });
  test('10:00 in the shop is 22:00 the evening before in New York: light', async ({ page }) => {
    expect(await themeAt(page, shopTime('10:00'))).toBeNull();
  });
});

test.describe('isDark: bad or empty windows never turn the page dark', () => {
  test('decision table', async ({ page }) => {
    await page.goto('index.html');
    const at = shopTime('20:00').toISOString();
    const r = await page.evaluate((at) => {
      const d = new Date(at);
      return {
        normal: window.OQM.isDark(d, '17:30', '05:00'),
        sameDayWindow: window.OQM.isDark(d, '19:00', '21:00'),
        outsideSameDay: window.OQM.isDark(d, '08:00', '12:00'),
        empty: window.OQM.isDark(d, '18:00', '18:00'),
        bad: window.OQM.isDark(d, '5pm', '05:00'),
        missing: window.OQM.isDark(d, null, null),
      };
    }, at);
    expect(r).toEqual({ normal: true, sameDayWindow: true, outsideSameDay: false, empty: false, bad: false, missing: false });
  });
});

// Mon–Thu 16:00–23:30, Fri–Sun 16:00–01:00 (past midnight). 2026-12-04 is a Friday.
const ROWS = [
  { days: [1, 2, 3, 4], open: '16:00', close: '23:30' },
  { days: [5, 6, 0], open: '16:00', close: '01:00' },
];

test.describe('openState decision table (shop hours, overnight rows)', () => {
  const cases = [
    ['Friday 15:59: closed, opens 16:00 today', shopTime('15:59'), { open: false, at: '16:00', day: null }],
    ['Friday 16:00: open until 01:00', shopTime('16:00'), { open: true, until: '01:00' }],
    ['Saturday 00:59 (Friday night): open until 01:00', shopTime('00:59', 1), { open: true, until: '01:00' }],
    ['Saturday 01:00: closed, opens 16:00 today', shopTime('01:00', 1), { open: false, at: '16:00', day: null }],
    ['Thursday 23:29: open until 23:30', shopTime('23:29', -1), { open: true, until: '23:30' }],
    ['Thursday 23:30: closed, opens Friday 16:00', shopTime('23:30', -1), { open: false, at: '16:00', day: 5 }],
    ['Friday 00:30 (Thursday closed at 23:30): closed, opens 16:00 today', shopTime('00:30'), { open: false, at: '16:00', day: null }],
    ['Monday 00:30 (Sunday night): open until 01:00', shopTime('00:30', 3), { open: true, until: '01:00' }],
  ];
  for (const [name, when, want] of cases) {
    test(name, async ({ page }) => {
      await page.goto('index.html');
      const got = await page.evaluate(([rows, at]) => window.OQM.openState(rows, new Date(at)), [ROWS, when.toISOString()]);
      expect(got).toEqual(want);
    });
  }
  test('a closed day is skipped to the next opening day; no hours gives null', async ({ page }) => {
    await page.goto('index.html');
    const r = await page.evaluate((at) => {
      const d = new Date(at);
      return {
        skip: window.OQM.openState([{ days: [1], open: '16:00', close: '22:00' }], d), // Friday -> next Monday
        onlyToday: window.OQM.openState([{ days: [5], open: '08:00', close: '09:00' }], d), // already closed -> next Friday
        none: window.OQM.openState([], d),
      };
    }, shopTime('10:00').toISOString());
    expect(r).toEqual({ skip: { open: false, at: '16:00', day: 1 }, onlyToday: { open: false, at: '08:00', day: 5 }, none: null });
  });
});

test.describe('the "open now" line on the home page', () => {
  test('while the hours are pending it shows the marked place-holder, not a guess', async ({ page }) => {
    await page.goto('index.html');
    await expect(page.locator('.hero .open')).toHaveText(/Giờ mở cửa:\s*đang cập nhật/);
    await expect(page.locator('[data-hours-status]')).toHaveCount(0);
  });

  /** The page as it will be once the shop gives its hours (the build writes these two elements then). */
  async function withHours(page, lang = 'vi') {
    const file = lang === 'vi' ? 'index.html' : 'en/index.html';
    await page.route(`**/${file}`, async (route) => {
      const res = await route.fetch();
      const t = lang === 'vi' ? ['Đang mở · đến', 'Đang nghỉ · mở lại lúc'] : ['Open now · until', 'Closed · opens at'];
      const html = (await res.text()).replace(
        /<p class="open is-pending">[\s\S]*?<\/p>/,
        `<p class="open" data-hours-status data-open-until="${t[0]}" data-closed-opens="${t[1]}" hidden><span class="dot" aria-hidden="true"></span><span data-text></span></p>`,
      ).replace('</main>', `<script type="application/json" id="hours-data">${JSON.stringify(ROWS)}</script></main>`);
      await route.fulfill({ response: res, body: html });
    });
    await page.goto(file);
  }
  test('open: "Đang mở · đến 01:00"', async ({ page }) => {
    await page.clock.setFixedTime(shopTime('20:00'));
    await withHours(page);
    await expect(page.locator('[data-hours-status]')).toBeVisible();
    await expect(page.locator('[data-hours-status]')).toHaveText('Đang mở · đến 01:00');
  });
  test('closed until later today: "Đang nghỉ · mở lại lúc 16:00"', async ({ page }) => {
    await page.clock.setFixedTime(shopTime('10:00'));
    await withHours(page);
    await expect(page.locator('[data-hours-status]')).toHaveText('Đang nghỉ · mở lại lúc 16:00');
    await expect(page.locator('[data-hours-status]')).toHaveClass(/is-closed/);
  });
  test('closed until another day names the day (English)', async ({ page }) => {
    await page.clock.setFixedTime(shopTime('23:45', -1)); // Thursday after closing
    await withHours(page, 'en');
    await expect(page.locator('[data-hours-status]')).toHaveText('Closed · opens at 16:00, Friday');
  });
  test('a broken hours block leaves the line hidden and throws nothing', async ({ page, problems }) => {
    await page.route('**/index.html', async (route) => {
      const res = await route.fetch();
      const html = (await res.text()).replace(/<p class="open is-pending">[\s\S]*?<\/p>/, '<p class="open" data-hours-status hidden><span data-text></span></p>').replace('</main>', '<script type="application/json" id="hours-data">{not json</script></main>');
      await route.fulfill({ response: res, body: html });
    });
    await page.goto('index.html');
    await expect(page.locator('[data-hours-status]')).toBeHidden();
    expect(problems).toEqual([]);
  });
});
