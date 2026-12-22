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

  test('the home page visit section holds only the hours card while address and contacts are missing', async ({ page }) => {
    await page.goto('index.html');
    await expect(page.locator('#visit-title')).toHaveText('Ghé quán');
    const visit = page.locator('section[aria-labelledby="visit-title"]');
    await expect(visit.locator('.card')).toHaveCount(1);
    await expect(visit.locator('table.hours tbody tr')).toHaveCount(1);
    await expect(visit.locator('table.hours th')).toHaveText('Thứ Hai – Chủ Nhật');
    await expect(visit.locator('table.hours td')).toHaveText('16:00 – 23:30');
    await expect(visit.locator('.contact, .map, a, address')).toHaveCount(0);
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
      // the only field on the site is the dish search (it sends nothing: form-action 'none', no form element)
      await expect(page.locator('form, textarea, select, input:not(#dish-q)')).toHaveCount(0);
      const names = await page.locator('a, button').evaluateAll((els) => els.map((e) => (e.textContent || '').trim()));
      for (const n of names) expect(n, n).not.toMatch(/^(đặt món|gọi món ngay|đặt hàng|order now|order online|giỏ hàng)$/i);
      const hrefs = await page.locator('a[href]').evaluateAll((els) => els.map((e) => e.getAttribute('href')));
      for (const h of hrefs) expect(h).not.toMatch(/zalo\.me|\/order|\/goi-mon/);
    });
  }
});

test.describe('the kit v2: Đèn Biển', () => {
  test('the theme tokens are exactly the kit theme.json (day and evening)', async ({ page }) => {
    await page.goto('index.html');
    const read = (keys) => page.evaluate((keys) => Object.fromEntries(keys.map((k) => [k, getComputedStyle(document.documentElement).getPropertyValue(`--${k.replace(/_/g, '-')}`).trim()])), keys);
    expect(await read(Object.keys(THEME.light))).toEqual(THEME.light);
    await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
    expect(await read(Object.keys(THEME.dark))).toEqual(THEME.dark);
  });

  test('the hero by day: Cam Lửa ground under the lamps, the snail of the logo (Xanh Khơi shell, Kem Muối body), Xanh Khơi heading with "Ốc" in white', async ({ page }) => {
    await page.goto('index.html');
    const hero = page.locator('.hero');
    expect(await hero.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgb(242, 106, 27)');
    expect(await hero.evaluate((e) => getComputedStyle(e).backgroundImage)).toContain('assets/art/day-den.svg');
    expect(await page.locator('.hero h1').evaluate((e) => getComputedStyle(e).color)).toBe('rgb(14, 44, 82)');
    expect(await page.locator('.hero h1 em').evaluate((e) => getComputedStyle(e).color)).toBe('rgb(255, 255, 255)');
    expect(await page.locator('.hero .kick').evaluate((e) => getComputedStyle(e).color)).toBe('rgb(14, 44, 82)');
    await expect(page.locator('.hero img.snail.l-day')).toHaveAttribute('src', 'assets/art/oc-nen-cam.svg');
    await expect(page.locator('.hero img.snail.l-night')).toHaveAttribute('src', 'assets/art/oc-nen-toi.svg');
    await expect(page.locator('.hero img.snail.l-day')).toBeVisible();
    await expect(page.locator('.hero img.snail.l-night')).toBeHidden();
    await expect(page.locator('.hero img.snail.l-day')).toHaveAccessibleName('Con ốc của Ốc Quỳnh Mai');
    // the faint shell pattern lies under the words and never takes a tap
    expect(await hero.evaluate((e) => getComputedStyle(e, '::before').backgroundImage)).toContain('assets/art/hoa-tiet-cam.svg');
    expect(await hero.evaluate((e) => getComputedStyle(e, '::before').pointerEvents)).toBe('none');
    await expect(page.locator('.hero h1')).toHaveText('Ốc, sò, nghêu, cua ghẹ – nấu theo cách bạn chọn.');
  });

  test('the hero after 17:30: the sea at night (Xanh Khơi), Kem Muối heading with "Ốc" in Cam Chín, Vàng Đèn kicker', async ({ page }) => {
    await page.goto('index.html');
    await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
    expect(await page.locator('.hero').evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgb(14, 44, 82)');
    expect(await page.locator('.hero h1').evaluate((e) => getComputedStyle(e).color)).toBe('rgb(255, 248, 239)');
    expect(await page.locator('.hero h1 em').evaluate((e) => getComputedStyle(e).color)).toBe('rgb(255, 154, 82)');
    expect(await page.locator('.hero .kick').evaluate((e) => getComputedStyle(e).color)).toBe('rgb(255, 201, 60)');
    // the snail for dark grounds (Kem Muối shell, Cam Lửa body) takes the place of the day one
    await expect(page.locator('.hero img.snail.l-night')).toBeVisible();
    await expect(page.locator('.hero img.snail.l-day')).toBeHidden();
    expect(await page.locator('.hero').evaluate((e) => getComputedStyle(e, '::before').backgroundImage)).toContain('assets/art/hoa-tiet-dem.svg');
  });

  test('no drawing of the old direction (Biển Sơn Tay) or of the earlier logo is left on any page', async ({ page }) => {
    for (const p of [...PAGES, { file: '404.html' }]) {
      await page.goto(p.file);
      await expect(page.locator('img[src*="neon"], img[src*="bien-hieu"], img[src*="chalk"]'), p.file).toHaveCount(0);
      await expect(page.locator('img[src*="dau-hieu"], img[src*="logo-dung"], img[src*="logo-chan-trang"]'), p.file).toHaveCount(0);
    }
  });

  test('the logo is the drawn lockup (an image with the name), never typed text; the night version after 17:30', async ({ page }) => {
    await page.goto('en/about.html');
    const day = page.locator('header .logo img.l-day');
    const night = page.locator('header .logo img.l-night');
    await expect(day).toHaveAttribute('src', '../assets/art/logo-ngang.svg');
    await expect(night).toHaveAttribute('src', '../assets/art/logo-ngang-nen-toi.svg');
    await expect(day).toBeVisible();
    await expect(night).toBeHidden();
    await expect(page.locator('header .logo')).toHaveAccessibleName('Home, Ốc Quỳnh Mai');
    await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
    await expect(day).toBeHidden();
    await expect(night).toBeVisible();
  });

  test('prices use the single accent colour (Cam Cháy) and the favourite dot is Vàng Đèn', async ({ page }) => {
    await page.goto('thuc-don.html');
    expect(await page.locator('.row .price').first().evaluate((e) => getComputedStyle(e).color)).toBe('rgb(185, 60, 10)');
    expect(await page.locator('.chips li.top').first().evaluate((e) => getComputedStyle(e, '::before').backgroundColor)).toBe('rgb(255, 201, 60)');
  });

  test('the brand fonts are self-hosted and really used (Baloo 2 headings, Be Vietnam Pro text, Vietnamese glyphs)', async ({ page }) => {
    const fonts = [];
    page.on('response', (r) => {
      if (r.url().endsWith('.woff2')) fonts.push([new URL(r.url()).host, r.status()]);
    });
    await page.goto('index.html');
    await page.evaluate(() => document.fonts.ready);
    expect(await page.locator('.hero h1').evaluate((e) => getComputedStyle(e).fontFamily)).toMatch(/^"?Baloo 2"?/);
    expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily)).toMatch(/^"?Be Vietnam Pro"?/);
    expect(await page.evaluate(() => document.fonts.check('800 20px "Baloo 2"', 'Ốc Quỳnh') && document.fonts.check('400 16px "Be Vietnam Pro"', 'Chọn món'))).toBe(true);
    expect(fonts.length).toBeGreaterThan(0);
    for (const [host, status] of fonts) {
      expect(host).toMatch(/^(localhost|127\.0\.0\.1)(:\d+)?$/);
      expect(status).toBe(200);
    }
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
