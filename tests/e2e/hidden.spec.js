// The owner's standard on screen: nothing says "đang cập nhật" / "coming soon", nothing is a "mẫu" (sample), and
// table-QR ordering is not offered while it is not live (ISTQB: checklist over every page in both languages).
import { test, expect, PAGES } from './fixtures.js';

const BANNED = /đang cập nhật|coming soon|mẫu|\bsample\b|\bpending\b/i;

test.describe('unknown facts are hidden, not tagged', () => {
  for (const p of [...PAGES, { file: 'khong-co.html', lang: 'vi' }]) {
    test(`${p.file}: no pending or sample words on screen, in alt texts or in meta tags`, async ({ page }) => {
      await page.goto(p.file);
      expect(await page.locator('body').innerText()).not.toMatch(BANNED);
      const alts = await page.locator('[alt], [aria-label], [title]').evaluateAll((els) => els.map((e) => [e.getAttribute('alt'), e.getAttribute('aria-label'), e.getAttribute('title')].join(' ')));
      for (const a of alts) expect(a).not.toMatch(BANNED);
      const metas = await page.locator('meta[content]').evaluateAll((els) => els.map((e) => e.getAttribute('content')));
      for (const m of metas) expect(m).not.toMatch(/đang cập nhật|coming soon/i);
      expect(await page.title()).not.toMatch(BANNED);
      await expect(page.locator('.pending, .is-pending, .draft, #goi-mon, .tent')).toHaveCount(0);
    });
  }

  test('the find-us page shows one calm line beside the signboard instead of empty fields', async ({ page }) => {
    for (const [f, line] of [
      ['tim-quan.html', 'Địa chỉ và giờ mở cửa: quán sẽ đăng sớm.'],
      ['en/find-us.html', 'The address and opening hours will be posted soon.'],
    ]) {
      await page.goto(f);
      await expect(page.locator('main .soon p')).toHaveText(line);
      await expect(page.locator('main .soon img')).toBeVisible();
      await expect(page.locator('main .sign-box img')).toBeVisible();
      await expect(page.locator('main dl, main .btn, main .map')).toHaveCount(0);
    }
  });

  test('the sample menu is shown with its prices and the one-line price note (menu page and must-try)', async ({ page }) => {
    await page.goto('thuc-don.html');
    await expect(page.locator('.row')).toHaveCount(14);
    await expect(page.locator('.row .price').first()).toHaveText(/120\.000đ/);
    await expect(page.locator('.page-h .menu-note')).toHaveText('Giá tham khảo, có thể thay đổi theo mùa.');
    await page.goto('en/index.html');
    await expect(page.locator('.dish')).toHaveCount(4);
    await expect(page.locator('.sig-note')).toHaveText('Indicative prices; they may change with the season.');
  });

  test('nothing about the shop that it has not given: no phone, address, hours chip, map or directions', async ({ page }) => {
    for (const p of PAGES) {
      await page.goto(p.file);
      await expect(page.locator('a[href^="tel:"], .map, .open, .contact, .legal, #hours-data'), p.file).toHaveCount(0);
      await expect(page.getByRole('link', { name: /^(Chỉ đường|Directions)/ }), p.file).toHaveCount(0);
      expect(await page.locator('body').innerText(), p.file).not.toMatch(/tới khuya|till late/i);
    }
  });
});
