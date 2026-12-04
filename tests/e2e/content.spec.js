// What the page says: the kit's design; facts the shop has not given are left out (not tagged); table-QR ordering is
// not offered while data/site.json has ordering.live = false.
import { readFileSync } from 'node:fs';
import { test, expect, PAGES } from './fixtures.js';

const THEME = JSON.parse(readFileSync(new URL('../../data/theme.json', import.meta.url), 'utf8'));

test.describe('facts the shop has not given yet are left out, never made up', () => {
  for (const p of PAGES) {
    test(`${p.file}: no phone number, no address, no "sample" value`, async ({ page }) => {
      await page.goto(p.file);
      const text = await page.locator('body').innerText();
      expect(text).not.toMatch(/\b0\d{2}[ .]?\d{3}[ .]?\d{3,4}\b/); // 0912 345 678
      expect(text).not.toMatch(/mẫu|sample/i);
      await expect(page.locator('a[href^="tel:"]')).toHaveCount(0);
      await expect(page.locator('footer .legal')).toHaveCount(0);
    });
  }

  test('the home page has no visit section while hours, address and contacts are missing', async ({ page }) => {
    await page.goto('index.html');
    await expect(page.locator('#visit-title, #hours-title')).toHaveCount(0);
    await expect(page.locator('.hero .cta .btn')).toHaveCount(1);
    await expect(page.locator('.hero .cta .btn')).toHaveText('Xem thực đơn');
  });
});

test.describe('table-QR ordering is not live yet', () => {
  for (const p of PAGES) {
    test(`${p.file}: no QR-ordering section or claim, no order button, no form, no ordering address`, async ({ page }) => {
      await page.goto(p.file);
      await expect(page.locator('#goi-mon, .tent, .steps')).toHaveCount(0);
      expect(await page.locator('body').innerText()).not.toMatch(/quét mã|scan the (qr )?code|gọi món (tại|ngay tại) bàn|order (right )?at your table/i);
      await expect(page.locator('form, input, textarea, select')).toHaveCount(0);
      const names = await page.locator('a, button').evaluateAll((els) => els.map((e) => (e.textContent || '').trim()));
      for (const n of names) expect(n, n).not.toMatch(/^(đặt món|gọi món ngay|đặt hàng|order now|order online|giỏ hàng)$/i);
      const hrefs = await page.locator('a[href]').evaluateAll((els) => els.map((e) => e.getAttribute('href')));
      for (const h of hrefs) expect(h).not.toMatch(/zalo\.me|\/order|\/goi-mon/);
    });
  }
});

test.describe('the kit: Biển Sơn Tay', () => {
  test('the theme tokens are exactly the kit theme.json (day and evening)', async ({ page }) => {
    await page.goto('index.html');
    const read = (keys) => page.evaluate((keys) => Object.fromEntries(keys.map((k) => [k, getComputedStyle(document.documentElement).getPropertyValue(`--${k.replace(/_/g, '-')}`).trim()])), keys);
    expect(await read(Object.keys(THEME.light))).toEqual(THEME.light);
    await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
    expect(await read(Object.keys(THEME.dark))).toEqual(THEME.dark);
  });

  test('the hero: Bảng đen ground, the neon mark over the signboard, Men trắng heading', async ({ page }) => {
    await page.goto('index.html');
    const hero = page.locator('.hero');
    expect(await hero.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgb(31, 42, 36)');
    expect(await page.locator('.hero h1').evaluate((e) => getComputedStyle(e).color)).toBe('rgb(247, 241, 227)');
    await expect(page.locator('.hero img.neon')).toHaveAttribute('src', 'assets/art/dau-hieu-neon.svg');
    await expect(page.locator('.hero img.sign')).toHaveAttribute('src', 'assets/art/bien-hieu-dong-phu.svg');
    await expect(page.locator('.hero h1')).toHaveText('Ốc, sò, nghêu, cua ghẹ – nấu theo cách bạn chọn.');
  });

  test('the neon mark appears only in the dark hero (kit rule)', async ({ page }) => {
    for (const p of PAGES) {
      await page.goto(p.file);
      const n = await page.locator('img[src$="dau-hieu-neon.svg"]').count();
      expect(n, p.file).toBe(p.key === 'home' ? 1 : 0);
    }
  });

  test('the logo is the drawn signboard (an image with the name), never typed text', async ({ page }) => {
    await page.goto('en/about.html');
    await expect(page.locator('header .logo img')).toHaveAttribute('src', '../assets/art/bien-hieu.svg');
    await expect(page.locator('header .logo')).toHaveAccessibleName('Home, Ốc Quỳnh Mai');
  });

  test('prices use the single accent colour (Đỏ ớt) and the favourite dot is Vỏ chanh', async ({ page }) => {
    await page.goto('thuc-don.html');
    expect(await page.locator('.row .price').first().evaluate((e) => getComputedStyle(e).color)).toBe('rgb(180, 35, 24)');
    expect(await page.locator('.chips li.top').first().evaluate((e) => getComputedStyle(e, '::before').backgroundColor)).toBe('rgb(198, 218, 60)');
  });

  test('no emoji anywhere (copy rule)', async ({ page }) => {
    for (const p of PAGES) {
      await page.goto(p.file);
      expect(await page.locator('body').innerText(), p.file).not.toMatch(/\p{Extended_Pictographic}/u);
    }
  });

  test('no beer is promoted (owner to check the alcohol-advertising rules first)', async ({ page }) => {
    for (const p of PAGES) {
      await page.goto(p.file);
      expect(await page.locator('body').innerText(), p.file).not.toMatch(/\bbia\b|\bbeer\b/i);
    }
  });
});
