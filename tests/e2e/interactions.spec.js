import { test, expect, atPage, PAGES } from './fixtures.js';

test.describe('phone menu (state transitions: closed -> open -> closed)', () => {
  test.use({ viewport: { width: 360, height: 800 } });

  test('the button opens and closes the menu and says so', async ({ page }) => {
    await page.goto('index.html');
    const btn = page.locator('.menu-btn');
    const panel = page.locator('#site-nav');
    await expect(btn).toHaveAttribute('aria-expanded', 'false');
    await expect(btn).toHaveAccessibleName('Mở menu');
    await expect(panel).toBeHidden();
    await btn.click();
    await expect(btn).toHaveAttribute('aria-expanded', 'true');
    await expect(btn).toHaveAccessibleName('Đóng menu');
    await expect(panel).toBeVisible();
    await btn.click();
    await expect(panel).toBeHidden();
  });

  test('Escape closes the open menu and gives focus back to the button', async ({ page }) => {
    await page.goto('en/index.html');
    await page.locator('.menu-btn').click();
    await page.locator('#site-nav').getByRole('link', { name: 'Menu', exact: true }).focus();
    await page.keyboard.press('Escape');
    await expect(page.locator('#site-nav')).toBeHidden();
    await expect(page.locator('.menu-btn')).toBeFocused();
    await expect(page.locator('.menu-btn')).toHaveAccessibleName('Open menu');
  });

  test('Escape with the menu closed does nothing', async ({ page }) => {
    await page.goto('index.html');
    await page.keyboard.press('Escape');
    await expect(page.locator('.menu-btn')).toHaveAttribute('aria-expanded', 'false');
  });

  test('without JavaScript the links are simply shown (no dead button)', async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 360, height: 800 } });
    const page = await ctx.newPage();
    await page.goto('index.html');
    await expect(page.locator('.menu-btn')).toBeHidden();
    await expect(page.locator('#site-nav')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Thực đơn' }).first()).toBeVisible();
    await ctx.close();
  });

  test('a link in the menu leads to its page', async ({ page }) => {
    await page.goto('index.html');
    await page.locator('.menu-btn').click();
    await page.locator('#site-nav').getByRole('link', { name: 'Tìm quán' }).click();
    await expect(page).toHaveURL(atPage('tim-quan.html'));
  });
});

test.describe('language switch: the same page in the other language', () => {
  for (const p of PAGES) {
    test(`${p.file}`, async ({ page }) => {
      await page.goto(p.file);
      const other = p.lang === 'vi' ? 'en' : 'vi';
      const cur = page.locator(`.lang a[hreflang="${p.lang}"]`);
      await expect(cur).toHaveAttribute('aria-current', 'true');
      await page.locator(`.lang a[hreflang="${other}"]`).click();
      const twin = PAGES.find((q) => q.key === p.key && q.lang === other);
      await expect(page).toHaveURL(atPage(twin.file));
      await expect(page.locator('html')).toHaveAttribute('lang', other);
    });
  }
  test('the language links have names a screen reader can say', async ({ page }) => {
    await page.goto('index.html');
    await expect(page.locator('.lang a[hreflang="en"]')).toHaveAccessibleName('English');
    await expect(page.locator('.lang a[hreflang="vi"]')).toHaveAccessibleName('Tiếng Việt');
  });
});

test.describe('menu page', () => {
  test('a group link jumps to its group and is marked as the one being read', async ({ page }) => {
    await page.goto('thuc-don.html');
    await expect(page.locator('.side a.on')).toHaveText('Ốc');
    await page.locator('.side a', { hasText: 'Cua ghẹ' }).click();
    await expect(page).toHaveURL(/#cua-ghe$/);
    await expect(page.locator('#cua-ghe')).toBeInViewport();
    await expect(page.locator('.side a.on')).toHaveText('Cua ghẹ');
  });

  test('every dish shows its cooking styles with the favourite marked, and no price yet', async ({ page }) => {
    await page.goto('thuc-don.html');
    const rows = page.locator('.row');
    expect(await rows.count()).toBe(14);
    const first = rows.first();
    await expect(first.locator('h3')).toHaveText('Ốc hương');
    await expect(first.locator('.chips li.top')).toHaveText('Xào bơ tỏi (cách hay gọi nhất)');
    await expect(first.locator('.price')).toHaveText(/Giá:\s*đang cập nhật/);
  });

  test('on a phone the group links stay at the top while scrolling', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 700 });
    await page.goto('thuc-don.html');
    await page.locator('#nuoc').scrollIntoViewIfNeeded();
    await expect(page.locator('.side')).toBeInViewport();
  });
});

test.describe('reduced motion', () => {
  test('smooth scrolling is off when the visitor asks for less motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('thuc-don.html');
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe('auto');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('thuc-don.html');
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe('smooth');
  });
});
