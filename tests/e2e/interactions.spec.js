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
    await page.locator('#site-nav').getByRole('link', { name: 'Cửa hàng' }).click();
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

  test('the mark follows the reader down the page and back up to the first group', async ({ page }) => {
    await page.goto('thuc-don.html');
    await page.locator('#so-ngheu h2').evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 100));
    await expect(page.locator('.side a.on')).toHaveText('Sò, nghêu');
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(page.locator('.side a.on')).toHaveText('Ốc');
    await expect(page.locator('.side a.on')).toHaveCount(1);
  });

  test('the end of the page: the last group is marked; a short last group that is asked for gets the mark itself', async ({ page }) => {
    await page.goto('thuc-don.html');
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(page.locator('.side a.on')).toHaveText('Nước uống');
    // "Món nhậu" cannot reach the top of the window (the page ends first): its link still gets the mark
    await page.locator('.side a', { hasText: 'Món nhậu' }).click();
    await expect(page).toHaveURL(/#mon-nhau$/);
    await expect(page.locator('#mon-nhau h2')).toBeInViewport();
    await expect(page.locator('.side a.on')).toHaveText('Món nhậu');
    await page.locator('.side a', { hasText: 'Nước uống' }).click();
    await expect(page.locator('.side a.on')).toHaveText('Nước uống');
    // the reader leaves the end of the page: the mark goes by what is being read again
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(page.locator('.side a.on')).toHaveText('Ốc');
  });

  test('an address that names a group marks it on arrival; one that names nothing marks the first group', async ({ page, problems }) => {
    await page.goto('thuc-don.html#cua-ghe');
    await expect(page.locator('.side a.on')).toHaveText('Cua ghẹ');
    for (const odd of ['#khong-co', '#%E0%A4%A', '#"><img src=x onerror=alert(1)>', "#');alert(1);//"]) {
      await page.goto('index.html'); // a fresh visit each time: within one page a new "#…" keeps the place being read
      await page.goto('thuc-don.html' + odd);
      await expect(page.locator('.side a.on'), odd).toHaveText('Ốc');
      await expect(page.locator('.side a.on'), odd).toHaveCount(1);
    }
    expect(problems).toEqual([]);
    // inside the page the same odd address changes nothing either: the mark stays on what is being read
    await page.goto('thuc-don.html#cua-ghe');
    await expect(page.locator('.side a.on')).toHaveText('Cua ghẹ');
    await page.evaluate(() => (location.hash = 'khong-co'));
    await expect(page.locator('.side a.on')).toHaveText('Cua ghẹ');
    expect(problems).toEqual([]);
  });

  test('on a phone a jump stops below the strip of group links, and the marked link stays whole inside the strip', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('thuc-don.html');
    for (const name of ['Cua ghẹ', 'Nước uống', 'Món nhậu', 'Ốc']) {
      await page.locator('.side a', { hasText: name }).click();
      await expect(page.locator('.side a.on'), name).toHaveText(name);
      await expect
        .poll(
          () =>
            page.evaluate(() => {
              const strip = document.querySelector('.side').getBoundingClientRect();
              const on = document.querySelector('.side a.on').getBoundingClientRect();
              const heading = document.querySelector(location.hash + ' h2').getBoundingClientRect();
              return { stuck: Math.round(strip.top) === 0, headingClear: heading.top >= strip.bottom, linkWhole: on.left >= 8 && on.right <= window.innerWidth - 8, sideways: document.documentElement.scrollWidth - window.innerWidth };
            }),
          { message: name },
        )
        .toEqual({ stuck: true, headingClear: true, linkWhole: true, sideways: 0 });
    }
  });

  test('every dish shows its cooking styles with the favourite marked, and its price', async ({ page }) => {
    await page.goto('thuc-don.html');
    const rows = page.locator('.row');
    expect(await rows.count()).toBe(14);
    const first = rows.first();
    await expect(first.locator('h3')).toHaveText('Ốc hương');
    await expect(first.locator('.chips li.top')).toHaveText('Xào bơ tỏi (cách hay gọi nhất)');
    await expect(first.locator('.price')).toHaveText(/^120\.000đ\s*\/ đĩa$/);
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

// The dish search: state transitions (closed -> open -> typing -> closed), equivalence classes of the query
// (accented, unaccented, upper case, several words, English, no match, blank) and the phone full-screen panel.
test.describe('dish search', () => {
  test('the button opens the panel, focuses the field and says so; Escape closes it and gives focus back', async ({ page }) => {
    await page.goto('index.html');
    const btn = page.locator('.search-btn');
    const panel = page.locator('#dish-search');
    await expect(btn).toHaveAttribute('aria-expanded', 'false');
    await expect(btn).toHaveAccessibleName('Tìm món');
    await expect(panel).toBeHidden();
    await btn.click();
    await expect(btn).toHaveAttribute('aria-expanded', 'true');
    await expect(btn).toHaveAccessibleName('Đóng tìm món');
    await expect(panel).toBeVisible();
    await expect(page.locator('#dish-q')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(btn).toBeFocused();
    await expect(btn).toHaveAttribute('aria-expanded', 'false');
  });

  const cases = [
    ['Ốc hương', ['Ốc hương']],
    ['oc huong', ['Ốc hương']],
    ['OC HUONG', ['Ốc hương']],
    ['  so   diep ', ['Sò điệp']],
    ['ghe', ['Ghẹ']],
    ['cua', ['Cua đồng']],
    ['rau muong', ['Rau muống xào tỏi']],
  ];
  for (const [q, want] of cases) {
    test(`"${q}" finds ${want.join(', ')} (accents and case do not matter)`, async ({ page }) => {
      await page.goto('index.html');
      await page.locator('.search-btn').click();
      await page.locator('#dish-q').fill(q);
      const names = await page.locator('.hits .n').allTextContents();
      expect(names.slice(0, want.length)).toEqual(want);
      await expect(page.locator('#dish-search .count')).toHaveText(`${names.length} món`);
    });
  }

  test('"oc" lists every snail dish, names that start with it first', async ({ page }) => {
    await page.goto('index.html');
    await page.locator('.search-btn').click();
    await page.locator('#dish-q').fill('oc');
    const names = await page.locator('.hits .n').allTextContents();
    expect(names.length).toBeGreaterThanOrEqual(5);
    for (const n of names.slice(0, 5)) expect(n).toMatch(/^Ốc /);
  });

  test('no match: a kind line with suggestions, no result; blank: nothing at all', async ({ page }) => {
    await page.goto('index.html');
    await page.locator('.search-btn').click();
    await page.locator('#dish-q').fill('pizza');
    await expect(page.locator('.hits li')).toHaveCount(0);
    await expect(page.locator('#dish-search .count')).toContainText('Không thấy món này');
    await page.locator('#dish-q').fill('   ');
    await expect(page.locator('.hits li')).toHaveCount(0);
    await expect(page.locator('#dish-search .count')).toBeHidden();
  });

  test('a result shows the drawing and the price, and leads to the dish on the menu page', async ({ page }) => {
    await page.goto('index.html');
    await page.locator('.search-btn').click();
    await page.locator('#dish-q').fill('so diep');
    const hit = page.locator('.hits a').first();
    await expect(hit.locator('img')).toHaveAttribute('src', 'assets/art/dia-so.svg');
    await expect(hit.locator('.price')).toHaveText(/^70\.000đ/);
    await hit.click();
    await expect(page).toHaveURL(/thuc-don\.html#mon-so-diep$/);
    await expect(page.locator('#mon-so-diep')).toBeInViewport();
    await expect(page.locator('#dish-search')).toBeHidden();
  });

  test('on the menu page a result jumps within the page', async ({ page }) => {
    await page.goto('thuc-don.html');
    await page.locator('.search-btn').click();
    await page.locator('#dish-q').fill('tra da');
    await expect(page.locator('.hits a').first()).toHaveAttribute('href', '#mon-tra-da');
  });

  test('English page: English names with the Vietnamese name under them; English queries work', async ({ page }) => {
    await page.goto('en/index.html');
    await page.locator('.search-btn').click();
    await page.locator('#dish-q').fill('scallop');
    await expect(page.locator('.hits .n').first()).toContainText('Scallops');
    await expect(page.locator('.hits .vn').first()).toHaveText('Sò điệp');
    await expect(page.locator('.hits a').first()).toHaveAttribute('href', 'menu.html#mon-so-diep');
  });

  test('typed text is shown as text, never as markup (injection)', async ({ page }) => {
    await page.goto('index.html');
    await page.locator('.search-btn').click();
    await page.locator('#dish-q').fill('<img src=x onerror=alert(1)>');
    await expect(page.locator('#dish-search img')).toHaveCount(0);
    await expect(page.locator('#dish-search .count')).toContainText('Không thấy món này');
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 360, height: 800 } });
    test('the panel fills the screen under the bar and the page does not scroll sideways', async ({ page }) => {
      await page.goto('thuc-don.html');
      await page.locator('.search-btn').click();
      const box = await page.locator('#dish-search').boundingBox();
      expect(box.width).toBe(360);
      expect(box.y + box.height).toBeGreaterThanOrEqual(799);
      await page.locator('#dish-q').fill('oc');
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    });
  });

  test('without JavaScript there is no dead search button', async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto('index.html');
    await expect(page.locator('.search-btn')).toBeHidden();
    await ctx.close();
  });
});

test.describe('floating contact button', () => {
  test('hidden on every page while the shop has given no phone, Zalo, Messenger or map', async ({ page }) => {
    for (const p of PAGES) {
      await page.goto(p.file);
      await expect(page.locator('.fab'), p.file).toHaveCount(0);
    }
  });
});

test.describe('web app manifest', () => {
  test('is served with its icons, the brand colours and no outside address', async ({ page, request }) => {
    await page.goto('index.html');
    const href = await page.locator('link[rel="manifest"]').getAttribute('href');
    const res = await request.get(new URL(href, page.url()).href);
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toContain('application/manifest+json');
    const m = await res.json();
    expect(m.name).toBe('Ốc Quỳnh Mai');
    expect(m.theme_color).toBe('#0E2C52');
    expect(m.background_color).toBe('#FFF8EF');
    for (const i of m.icons) {
      expect(i.src).not.toMatch(/^(https?:)?\/\//);
      expect((await request.get(new URL(i.src, res.url()).href)).status()).toBe(200);
    }
  });
});
