// The look the owner approved, measured where a wrong turn would show: the logo, the lamp's one meaning, the colours,
// the fonts, and the home page at 390 px against the numbers of the mock-up.
import { test, expect, PAGES, NOT_FOUND, settle } from './fixtures.js';

const NAU_DEM = 'rgb(51, 32, 26)';
const CAM_LUA = 'rgb(242, 106, 27)';
const VANG_DEN = 'rgb(255, 201, 60)';
const KEM_MUOI = 'rgb(255, 248, 239)';
test.use({ reducedMotion: 'reduce' });
const near = (got, want, by, what) => expect(Math.abs(got - want), `${what}: ${got} should be about ${want}`).toBeLessThanOrEqual(by);

test.describe('the logo', () => {
  test('always on Nâu Đêm, in its own proportions, whole, with no filter over it, on every page', async ({ page }) => {
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const p of [...PAGES, NOT_FOUND]) {
        await page.goto(p.file);
        await settle(page);
        const seen = await page.locator('img[src$="/logo.svg"], img[src$="/vong-xoan.svg"]').evaluateAll((els) =>
          els.map((i) => {
            const r = i.getBoundingClientRect();
            const s = getComputedStyle(i);
            let e = i;
            while (getComputedStyle(e).backgroundColor === 'rgba(0, 0, 0, 0)') e = e.parentElement;
            return { src: i.getAttribute('src'), ground: getComputedStyle(e).backgroundColor, picture: getComputedStyle(e).backgroundImage, stretch: Math.abs(r.width / r.height / (i.naturalWidth / i.naturalHeight) - 1), whole: r.left >= 0 && r.right <= innerWidth, plain: s.filter === 'none' && s.opacity === '1' && s.transform === 'none' && s.clipPath === 'none' };
          }),
        );
        expect(seen.length, p.file).toBeGreaterThanOrEqual(2);
        for (const v of seen) {
          expect(v, `${p.file} ${v.src}`).toMatchObject({ ground: NAU_DEM, picture: 'none', whole: true, plain: true });
          expect(v.stretch, `${p.file} ${v.src}`).toBeLessThan(0.02);
        }
      }
    }
  });
  test('270 px wide in the header wherever the button leaves the room, with clear space around it', async ({ page }) => {
    await page.goto('index.html');
    for (const [width, want] of [[320, 230], [360, 270], [390, 270], [768, 270], [1024, 270], [1440, 270]]) {
      await page.setViewportSize({ width, height: 800 });
      const logo = await page.locator('header .logo img').boundingBox();
      expect(logo.width, `${width} px`).toBeGreaterThanOrEqual(want);
      const next = await page.locator('.menu-btn:visible, .nav-panel nav a:visible').first().boundingBox();
      expect(next.x - (logo.x + logo.width), `${width} px`).toBeGreaterThanOrEqual(8);
    }
  });
});

test.describe('yellow is the lamp and the "try this" tag, nothing else', () => {
  test('no text, button, line or field is yellow, on any page', async ({ page }) => {
    for (const p of PAGES) {
      await page.goto(p.file);
      const yellow = await page.locator('body *').evaluateAll(
        (els, y) =>
          els
            .filter((e) => {
              const s = getComputedStyle(e);
              return s.color === y || s.borderTopColor === y || (s.backgroundColor === y && !e.matches('.the-cach .hay, .the-thu, .bay-den .sang'));
            })
            .map((e) => e.outerHTML.slice(0, 80)),
        VANG_DEN,
      );
      expect(yellow, p.file).toEqual([]);
    }
  });
  test('every cooked dish has exactly one yellow tag, the first of its ways, and the key says what it means', async ({ page }) => {
    for (const [file, rows, n] of [['index.html', '.mon-cach .ds > li', 11], ['thuc-don.html', '.sach-hinh li:has(.the-cach)', 11]]) {
      await page.goto(file);
      const list = await page.locator(rows).all();
      expect(list.length, file).toBe(n);
      for (const row of list) {
        await expect(row.locator('.the-cach .hay')).toHaveCount(1);
        expect(await row.locator('.the-cach li').first().getAttribute('class'), file).toBe('hay');
        // dark brown letters on the yellow tag: 9.9 to 1
        expect(await row.locator('.hay').evaluate((e) => [getComputedStyle(e).backgroundColor, getComputedStyle(e).color])).toEqual([VANG_DEN, NAU_DEM]);
      }
      expect((await page.locator('.khoa').first().innerText()).replace(/\s+/g, ' ')).toMatch(/^Nên thử là cách quán mời bạn thử trước\./);
      // the dots of the old board are gone
      await expect(page.locator('table.bang-dom, .o.vang, .o.kem')).toHaveCount(0);
    }
  });
});

test('one look at every hour: the brown bar with the logo, then a cream first screen, morning and evening', async ({ page }) => {
  for (const when of ['2026-12-04T03:00:00Z', '2026-12-04T13:00:00Z']) {
    await page.clock.setFixedTime(new Date(when));
    await page.goto('index.html');
    // owner, 2026-12-25: light like the three sister sites; the logo never leaves dark brown, so the bar and the footer keep it
    const ground = (sel) => page.locator(sel).evaluate((e) => getComputedStyle(e).backgroundColor);
    expect(await ground('.mo-dau')).toBe(KEM_MUOI);
    expect(await ground('.site-header')).toBe(NAU_DEM);
    expect(await ground('.site-footer')).toBe(NAU_DEM);
    expect(await page.locator('.mo-dau img[src*="logo"], .mo-dau img[src*="vong-xoan"]').count()).toBe(0);
    expect(await page.locator('.nen-kem').first().evaluate((e) => getComputedStyle(e).backgroundColor)).toBe(KEM_MUOI);
    expect(await page.locator('html').evaluate((e) => e.attributes.length)).toBe(1); // only lang
  }
});

test('the brand fonts are self-hosted and really used, Vietnamese letters included', async ({ page }) => {
  await page.goto('index.html');
  await page.evaluate(() => document.fonts.ready);
  const used = await page.evaluate(() => ({
    title: getComputedStyle(document.querySelector('h1')).fontFamily,
    text: getComputedStyle(document.body).fontFamily,
    ready: document.fonts.check('800 20px "Baloo 2"', 'Ốc Quỳnh nấu') && document.fonts.check('400 16px "Be Vietnam Pro"', 'Chọn món'),
    loaded: [...document.fonts].filter((f) => f.status === 'loaded').length,
  }));
  expect(used.title).toMatch(/^"Baloo 2"/);
  expect(used.text).toMatch(/^"Be Vietnam Pro"/);
  expect(used.ready).toBe(true);
  expect(used.loaded).toBeGreaterThanOrEqual(6);
});

test('the home page at 390 px stands on the numbers of the mock-up', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('index.html');
  await settle(page);
  const box = async (sel) => page.locator(sel).first().evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y + scrollY, w: r.width, h: r.height }; });
  const logo = await box('header .logo img');
  expect([logo.x, logo.y, logo.w]).toEqual([20, 34, 270]);
  const h1 = await box('h1');
  near(h1.y, 136, 4, 'headline top');
  near(h1.h, 4 * 53 * 0.92, 4, 'headline: four lines of 53 px');
  near((await box('.mo-dau .nut')).y, 422, 6, 'button top');
  expect((await box('.mo-dau .nut')).w).toBe(220);
  near((await box('.vo .oc')).x, 112, 2, 'sweet snail left');
  near((await box('.vo .oc')).w, 300, 2, 'sweet snail width');
  near((await box('.vo .so')).x, -46, 2, 'scallop left');
  near((await box('.vo .so')).w, 206, 2, 'scallop width');
  near((await box('.phan.nen-kem')).y, 797, 6, 'cream section top');
  near((await box('.phan.bang')).y, 1370, 10, 'board section top');
  near((await box('.phan.nen-tham')).y, 3128, 16, '"Sắp mở" top'); // eleven dishes, each with its ways written out
  for (const [sel, size] of [['h1', 53], ['.phan h2', 46], ['.mo-cua h2', 76], ['.mon-cach .chu', 19], ['.the-cach li', 14.5], ['.mon-hang .ten', 18]]) {
    near(await page.locator(sel).first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize)), size, 0.1, `${sel} size`);
  }
  expect(await page.locator('h1').evaluate((e) => [getComputedStyle(e).color, getComputedStyle(e.querySelector('.kem')).color, getComputedStyle(e.querySelector('.den'), '::after').backgroundColor])).toEqual(['rgb(185, 60, 10)', NAU_DEM, VANG_DEN]); // on cream: burnt orange and dark brown letters, the lamp still yellow
});

test('copy rules: no emoji, no beer', async ({ page }) => {
  for (const p of PAGES) {
    await page.goto(p.file);
    const text = await page.locator('body').innerText();
    expect(text, p.file).not.toMatch(/\p{Extended_Pictographic}/u);
    expect(text, p.file).not.toMatch(/\bbia\b|\bbeer\b/i);
  }
});
