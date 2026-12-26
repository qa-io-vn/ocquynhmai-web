// Every page loads cleanly, says what it is to browsers, search engines and chats, and stays light on a phone.
import { test, expect, PAGES, BASE_URL, atPage, settle } from './fixtures.js';

test.describe('every page (smoke, structure, metadata)', () => {
  for (const p of PAGES) {
    test(p.file, async ({ page, problems }) => {
      const res = await page.goto(p.file);
      expect(res.status()).toBe(200);
      await page.waitForLoadState('networkidle');
      await expect(page.locator('html')).toHaveAttribute('lang', p.lang);
      for (const one of ['h1', 'header.site-header', 'main#main', 'footer.site-footer']) await expect(page.locator(one)).toHaveCount(1);
      expect(await page.title()).toContain('Ốc Quỳnh Mai');
      const desc = await page.locator('meta[name="description"]').getAttribute('content');
      expect(desc.length).toBeGreaterThan(50);
      expect(desc.length).toBeLessThan(180);
      for (const prop of ['og:title', 'og:description', 'og:image', 'og:url', 'og:type']) await expect(page.locator(`meta[property="${prop}"]`)).toHaveCount(1);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', BASE_URL + p.file.replace(/(^|\/)index\.html$/, '$1'));
      expect(await page.locator('link[rel="alternate"][hreflang]').evaluateAll((els) => els.map((e) => e.hreflang))).toEqual(['vi', 'en', 'x-default']);
      await expect(page.locator('.nav-panel nav a[aria-current="page"]')).toHaveText(p.nav ? [p.nav] : []);
      expect(problems).toEqual([]);
    });
  }

  test('titles and descriptions are unique', async ({ page }) => {
    const seen = [];
    for (const p of PAGES) {
      await page.goto(p.file);
      seen.push(await page.title(), await page.locator('meta[name="description"]').getAttribute('content'));
    }
    expect(new Set(seen).size).toBe(PAGES.length * 2);
  });

  test('the share picture is a 1200 x 630 PNG', async ({ page }) => {
    await page.goto('index.html');
    const size = await page.evaluate(async () => {
      const i = new Image();
      i.src = 'assets/og.png';
      await i.decode();
      return [i.naturalWidth, i.naturalHeight];
    });
    expect(size).toEqual([1200, 630]);
  });
});

test.describe('404 page', () => {
  // the 404 document itself makes Chromium log one generic console line
  const others = (problems) => problems.filter((x) => !x.startsWith('console.error: Failed to load resource: the server responded with a status of 404'));

  test('an unknown address shows the shop\'s 404 with working pictures and links', async ({ page, problems }) => {
    const res = await page.goto('khong-co-trang-nay.html');
    expect(res.status()).toBe(404);
    await expect(page.locator('h1')).toHaveText('Không cótrang này');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
    expect(await page.locator('main img').evaluate((e) => e.complete && e.naturalWidth > 0)).toBe(true);
    expect(others(problems)).toEqual([]);
    await page.locator('main').getByRole('link', { name: 'Xem thực đơn' }).click();
    await expect(page).toHaveURL(atPage('thuc-don.html'));
  });

  test('works from a deeper address too (the <base> keeps the links right)', async ({ page, problems }) => {
    const res = await page.goto('en/a/b/khong-co.html');
    expect(res.status()).toBe(404);
    expect(others(problems)).toEqual([]);
    await page.locator('main').getByRole('link', { name: 'English site' }).click();
    await expect(page).toHaveURL(atPage('en/index.html'));
  });
});

test.describe('light on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test('the first visit of the home page takes under 900 kB in all, and the drawings below wait until they are needed', async ({ page }) => {
    const sizes = new Map();
    page.on('response', async (r) => {
      const body = await r.body().catch(() => null);
      if (body) sizes.set(new URL(r.url()).pathname.split('/').pop(), body.length);
    });
    await page.goto('index.html');
    await page.waitForLoadState('networkidle');
    await settle(page); // the worst case: the visitor scrolls to the end
    await page.waitForLoadState('networkidle');
    const total = [...sizes.values()].reduce((a, b) => a + b, 0);
    test.info().annotations.push({ type: 'bytes', description: String(total) });
    expect(total).toBeLessThan(900_000);
    // the eleven small drawings of the dish list wait for the visitor to come near them
    // (read from the page as sent: settle() above wakes every drawing to measure the worst case)
    const sent = await (await page.request.get('index.html')).text();
    expect(sent.match(/<a class="dau"[^>]*><img[^>]* loading="lazy">/g)).toHaveLength(11);
    for (const i of await page.locator('main img').all()) {
      expect(await i.getAttribute('width')).toMatch(/^\d+$/);
      expect(await i.getAttribute('height')).toMatch(/^\d+$/);
    }
  });
  test('nothing jumps while the page loads', async ({ page }) => {
    await page.addInitScript(() => {
      window.__shift = 0;
      new PerformanceObserver((l) => {
        for (const e of l.getEntries()) if (!e.hadRecentInput) window.__shift += e.value;
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto('index.html');
    await page.waitForLoadState('networkidle');
    expect(await page.evaluate(() => window.__shift)).toBeLessThan(0.1);
  });
});
