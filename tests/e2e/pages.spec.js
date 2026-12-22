import { test, expect, PAGES, BASE_URL, atPage } from './fixtures.js';

test.describe('every page loads cleanly (smoke, structure, metadata)', () => {
  for (const p of PAGES) {
    test(`${p.file}`, async ({ page, problems }) => {
      const res = await page.goto(p.file);
      expect(res.status()).toBe(200);
      await page.waitForLoadState('networkidle');
      await expect(page.locator('html')).toHaveAttribute('lang', p.lang);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('header.site-header')).toHaveCount(1);
      await expect(page.locator('main#main')).toHaveCount(1);
      await expect(page.locator('footer.site-footer')).toHaveCount(1);
      await expect(page.locator('nav[aria-label]').first()).toBeAttached();
      expect(await page.title()).toContain('Ốc Quỳnh Mai');
      const desc = await page.locator('meta[name="description"]').getAttribute('content');
      expect(desc.length).toBeGreaterThan(60);
      expect(desc.length).toBeLessThan(200);
      for (const prop of ['og:title', 'og:description', 'og:image', 'og:url', 'og:type']) await expect(page.locator(`meta[property="${prop}"]`)).toHaveCount(1);
      const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
      expect(canonical).toBe(BASE_URL + p.file.replace(/(^|\/)index\.html$/, '$1'));
      await expect(page.locator('link[rel="alternate"][hreflang]')).toHaveCount(3);
      await expect(page.locator('.nav-panel nav a[aria-current="page"]')).toHaveText(p.nav);
      // the kit's ground colour (Men trắng) in the day theme
      expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(255, 248, 239)');
      expect(problems).toEqual([]);
    });
  }

  test('titles and descriptions are unique', async ({ page }) => {
    const titles = new Set();
    const descs = new Set();
    for (const p of PAGES) {
      await page.goto(p.file);
      titles.add(await page.title());
      descs.add(await page.locator('meta[name="description"]').getAttribute('content'));
    }
    expect(titles.size).toBe(PAGES.length);
    expect(descs.size).toBe(PAGES.length);
  });

  for (const width of [360, 1440]) {
    test(`nothing overflows sideways at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      for (const p of [...PAGES, { file: 'khong-co.html' }]) {
        await page.goto(p.file);
        const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(over, p.file).toBeLessThanOrEqual(0);
      }
    });
  }
});

// The 404 document itself makes Chromium log one generic console line.
const only404Document = (problems) => problems.filter((x) => !x.startsWith('console.error: Failed to load resource: the server responded with a status of 404'));

test.describe('404 page', () => {
  test('an unknown address shows the brand 404 with working assets and links', async ({ page, problems }) => {
    const res = await page.goto('khong-co-trang-nay.html');
    expect(res.status()).toBe(404);
    await expect(page.locator('h1')).toHaveText('Không có trang này');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
    // the snail of the logo: the day drawing shows, the evening one waits for the evening theme
    await expect(page.locator('main img.l-day')).toBeVisible();
    await expect(page.locator('main img.l-day')).toHaveAttribute('src', 'assets/art/oc.svg');
    await expect(page.locator('main img.l-night')).toBeHidden();
    expect(await page.locator('main img.l-day').evaluate((e) => e.complete && e.naturalWidth > 0)).toBe(true);
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(255, 248, 239)');
    expect(only404Document(problems)).toEqual([]);
    await page.getByRole('link', { name: 'Xem thực đơn' }).click();
    await expect(page).toHaveURL(atPage('thuc-don.html'));
  });

  test('works from a deeper address too (the <base> keeps the links right)', async ({ page, problems }) => {
    const res = await page.goto('en/a/b/khong-co.html');
    expect(res.status()).toBe(404);
    expect(only404Document(problems)).toEqual([]);
    await page.locator('main').getByRole('link', { name: 'English' }).click();
    await expect(page).toHaveURL(atPage('en/index.html'));
  });
});
