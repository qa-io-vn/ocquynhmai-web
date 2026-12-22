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

test.describe('the concept Nở về đêm', () => {
  test('the theme tokens are exactly the kit theme.json (day and evening)', async ({ page }) => {
    await page.goto('index.html');
    const read = (keys) => page.evaluate((keys) => Object.fromEntries(keys.map((k) => [k, getComputedStyle(document.documentElement).getPropertyValue(`--${k.replace(/_/g, '-')}`).trim()])), keys);
    expect(await read(Object.keys(THEME.light))).toEqual(THEME.light);
    await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
    expect(await read(Object.keys(THEME.dark))).toEqual(THEME.dark);
  });

  test('the hero is Nâu Đêm by day and in the evening: the lamps, the spiral of the logo, a cream heading with "Ốc" in Cam Lửa, a yellow kicker', async ({ page }) => {
    await page.goto('index.html');
    const hero = page.locator('.hero');
    for (const theme of ['light', 'dark']) {
      await page.evaluate((t) => (t === 'dark' ? document.documentElement.setAttribute('data-theme', 'dark') : document.documentElement.removeAttribute('data-theme')), theme);
      expect(await hero.evaluate((e) => getComputedStyle(e).backgroundColor), theme).toBe('rgb(51, 32, 26)');
      expect(await hero.evaluate((e) => getComputedStyle(e).backgroundImage), theme).toContain('assets/art/day-den.svg');
      expect(await page.locator('.hero h1').evaluate((e) => getComputedStyle(e).color), theme).toBe('rgb(255, 248, 239)');
      expect(await page.locator('.hero h1 em').evaluate((e) => getComputedStyle(e).color), theme).toBe('rgb(242, 106, 27)');
      expect(await page.locator('.hero .kick').evaluate((e) => getComputedStyle(e).color), theme).toBe('rgb(255, 201, 60)');
      await expect(page.locator('.hero img.spiral')).toBeVisible();
    }
    await expect(page.locator('.hero img.spiral')).toHaveAttribute('src', 'assets/art/vong-xoan.svg');
    await expect(page.locator('.hero img.spiral')).toHaveAccessibleName('Vòng xoắn của Ốc Quỳnh Mai');
    // the faint pattern lies under the words and never takes a tap
    expect(await hero.evaluate((e) => getComputedStyle(e, '::before').backgroundImage)).toContain('assets/art/hoa-tiet.svg');
    expect(await hero.evaluate((e) => getComputedStyle(e, '::before').pointerEvents)).toBe('none');
    await expect(page.locator('.hero h1')).toHaveText('Ốc, sò, nghêu, cua ghẹ – nấu theo cách bạn chọn.');
  });

  test('the page under the hero is cream by day and Nâu Thẫm in the evening', async ({ page }) => {
    await page.goto('index.html');
    const ground = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(await ground()).toBe('rgb(255, 248, 239)');
    await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
    expect(await ground()).toBe('rgb(36, 21, 15)');
  });

  test('no drawing of the old direction (Biển Sơn Tay) or of the earlier logo is left on any page', async ({ page }) => {
    for (const p of [...PAGES, { file: '404.html' }]) {
      await page.goto(p.file);
      await expect(page.locator('img[src*="neon"], img[src*="bien-hieu"], img[src*="chalk"]'), p.file).toHaveCount(0);
      await expect(page.locator('img[src*="dau-hieu"], img[src*="logo-dung"], img[src*="logo-chan-trang"]'), p.file).toHaveCount(0);
      await expect(page.locator('img[src*="logo-ngang"], img[src*="logo-dong-mon"], img[src$="/oc.svg"], img[src*="/oc-"]'), p.file).toHaveCount(0);
    }
  });

  test('the logo is the drawn one (an image with the name), never typed text, the same by day and in the evening', async ({ page }) => {
    await page.goto('en/about.html');
    const logo = page.locator('header .logo img');
    await expect(logo).toHaveCount(1);
    await expect(logo).toHaveAttribute('src', '../assets/art/logo.svg');
    await expect(logo).toBeVisible();
    await expect(page.locator('header .logo')).toHaveAccessibleName('Home, Ốc Quỳnh Mai');
    await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
    await expect(logo).toBeVisible();
  });

  test('the logo always lies on Nâu Đêm, in its own proportions, with no filter over it (every page, both themes)', async ({ page }) => {
    for (const p of [...PAGES, { file: '404.html' }]) {
      await page.goto(p.file);
      for (const dark of [false, true]) {
        await page.evaluate((d) => document.documentElement.toggleAttribute('data-theme', d) && document.documentElement.setAttribute('data-theme', 'dark'), dark);
        const seen = await page.evaluate(async () => {
          const out = [];
          for (const i of document.querySelectorAll('img[src$="/logo.svg"], img[src$="/vong-xoan.svg"], img[src$="/logo-tam-bien.svg"], img[src$="/bieu-tuong.svg"]')) {
            i.loading = 'eager';
            await i.decode();
            const r = i.getBoundingClientRect();
            // the two files that bring their own brown ground may lie on anything
            const own = /logo-tam-bien|bieu-tuong/.test(i.src);
            let e = i;
            while (e && getComputedStyle(e).backgroundColor === 'rgba(0, 0, 0, 0)') e = e.parentElement;
            const s = getComputedStyle(i);
            out.push({ src: i.getAttribute('src'), ground: own ? 'own' : e ? getComputedStyle(e).backgroundColor : 'none', stretch: Math.abs(r.width / r.height / (i.naturalWidth / i.naturalHeight) - 1), plain: s.filter === 'none' && s.opacity === '1' && s.transform === 'none' });
          }
          return out;
        });
        expect(seen.length, p.file).toBeGreaterThanOrEqual(2);
        for (const v of seen) {
          expect(['own', 'rgb(51, 32, 26)'], `${p.file} ${v.src} dark=${dark}`).toContain(v.ground);
          expect(v.stretch, `${p.file} ${v.src}`).toBeLessThan(0.03);
          expect(v.plain, `${p.file} ${v.src}`).toBe(true);
        }
      }
    }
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
