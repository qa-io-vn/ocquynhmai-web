// What the page says: the kit's design, the placeholders for facts the shop has not given, and table-QR ordering
// explained with no order button (no ordering address exists yet).
import { readFileSync } from 'node:fs';
import { test, expect, PAGES } from './fixtures.js';

const THEME = JSON.parse(readFileSync(new URL('../../data/theme.json', import.meta.url), 'utf8'));

test.describe('facts the shop has not given yet are marked, never made up', () => {
  for (const p of PAGES) {
    test(`${p.file}: no price, no phone number, no address; the place-holder is visible`, async ({ page }) => {
      await page.goto(p.file);
      const text = await page.locator('body').innerText();
      expect(text).not.toMatch(/\d{1,3}(\.\d{3})+\s?đ/); // 95.000đ
      expect(text).not.toMatch(/\b0\d{2}[ .]?\d{3}[ .]?\d{3,4}\b/); // 0912 345 678
      expect(text).not.toMatch(/mẫu|sample/i); // nothing on screen is a "sample" value
      await expect(page.locator('footer .pending').first()).toBeVisible();
      await expect(page.locator('a[href^="tel:"]')).toHaveCount(0);
      const pending = p.lang === 'vi' ? 'đang cập nhật' : 'coming soon';
      expect(text).toContain(pending);
    });
  }

  test('the find page says why the directions and call buttons are missing', async ({ page }) => {
    await page.goto('tim-quan.html');
    for (const label of ['Địa chỉ', 'Giờ mở cửa', 'Điện thoại', 'Gửi xe']) await expect(page.locator('dl')).toContainText(label);
    await expect(page.locator('.find dd .pending')).toHaveCount(4);
    await expect(page.locator('.find .note')).toHaveText('Nút chỉ đường và gọi quán sẽ hiện khi quán có địa chỉ và số điện thoại.');
    await expect(page.getByRole('link', { name: 'Chỉ đường Google Maps' })).toHaveCount(0);
  });

  test('"Chỉ đường" leads to the find page while there is no map link', async ({ page }) => {
    await page.goto('index.html');
    await expect(page.locator('.nav-panel .btn')).toHaveAttribute('href', 'tim-quan.html');
  });

  test('the drawn map and the sample QR are labelled as illustrations', async ({ page }) => {
    await page.goto('index.html');
    await expect(page.locator('.map img')).toHaveAttribute('alt', /minh họa, chưa phải vị trí thật/);
    await expect(page.locator('.tent')).toHaveAttribute('aria-label', /Mã mẫu, không quét được/);
    await expect(page.locator('.tent-fig figcaption')).toHaveText('Hình minh họa. Mã thật nằm trên từng bàn ở quán.');
  });
});

test.describe('table-QR ordering', () => {
  test('the home page explains "scan the QR code on the table" in three steps', async ({ page }) => {
    await page.goto('index.html');
    await expect(page.getByRole('heading', { name: 'Gọi món tại bàn bằng QR' })).toBeVisible();
    const steps = page.locator('.steps li');
    await expect(steps).toHaveCount(3);
    await expect(steps.nth(0)).toContainText('Quét mã QR trên bàn');
    await expect(steps.nth(2)).toContainText('Trả tiền tại quầy khi về');
    await expect(page.locator('.qr .note')).toContainText('Website không nhận đơn');
  });

  for (const p of PAGES) {
    test(`${p.file}: no order button, no form, no ordering address`, async ({ page }) => {
      await page.goto(p.file);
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
    await expect(page.locator('.hero h1')).toHaveText('Ốc nóng, ngồi tới khuya.');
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

  test('prices would use the single accent colour (Đỏ ớt) and the favourite dot is Vỏ chanh', async ({ page }) => {
    await page.goto('thuc-don.html');
    await page.evaluate(() => {
      const p = document.querySelector('.row .price');
      p.className = 'price';
      p.textContent = '95.000đ';
    });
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
