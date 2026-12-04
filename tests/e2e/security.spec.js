// Security: a static page that loads nothing from outside, runs no inline script, sends nothing and keeps the visitor's
// details out of the address bar. ISTQB: security testing by checklist (CSP, third parties, injection surfaces).
import { readFileSync } from 'node:fs';
import { test, expect, PAGES } from './fixtures.js';

const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; manifest-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'self'; object-src 'none'";

test.describe('security', () => {
  for (const p of [...PAGES, { file: 'khong-co.html' }]) {
    test(`${p.file}: strict CSP, no inline script or style, no third party`, async ({ page, problems }) => {
      await page.goto(p.file);
      await page.waitForLoadState('networkidle');
      await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute('content', CSP);
      // every executable script is a file of the site; inline blocks are data only
      const scripts = await page.locator('script').evaluateAll((els) => els.map((s) => ({ src: s.getAttribute('src'), type: s.getAttribute('type') })));
      for (const s of scripts) {
        if (s.src) expect(s.src).toMatch(/^(\.\.\/)?assets\/(theme|site)\.js$/);
        else expect(['application/ld+json', 'application/json']).toContain(s.type);
      }
      await expect(page.locator('[style]')).toHaveCount(0);
      await expect(page.locator('[onclick], [onload], [onerror], iframe, object, embed')).toHaveCount(0);
      for (const json of await page.locator('script[type="application/ld+json"]').allTextContents()) expect(() => JSON.parse(json)).not.toThrow();
      expect(problems.filter((x) => !x.includes('status of 404'))).toEqual([]);
    });
  }

  test('the CSP really blocks an injected inline script and an outside image', async ({ page }) => {
    const violations = [];
    page.on('console', (m) => {
      if (/Content Security Policy/.test(m.text())) violations.push(m.text());
    });
    await page.goto('index.html');
    const ran = await page.evaluate(async () => {
      window.__ran = false;
      const s = document.createElement('script');
      s.textContent = 'window.__ran = true';
      document.body.appendChild(s);
      const img = document.createElement('img');
      img.src = 'https://example.com/x.png';
      document.body.appendChild(img);
      await new Promise((r) => setTimeout(r, 200));
      return window.__ran;
    });
    expect(ran).toBe(false);
    expect(violations.length).toBeGreaterThanOrEqual(1);
  });

  test('the scripts make no network request and use no storage or cookies', async () => {
    for (const f of ['src/js/site.js', 'src/js/theme.js']) {
      const js = readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
      expect(js, f).not.toMatch(/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|localStorage|sessionStorage|document\.cookie|innerHTML|eval\(|new Function/);
    }
  });

  test('outside links open safely (noopener) and only over https', async ({ page }) => {
    for (const p of PAGES) {
      await page.goto(p.file);
      const bad = await page.locator('a[href^="http"]').evaluateAll((els) => els.filter((a) => !a.href.startsWith('https://') || (a.target === '_blank' && !/noopener/.test(a.rel))).map((a) => a.href));
      expect(bad, p.file).toEqual([]);
    }
  });

  test('the site is the same with a hostile query string or fragment (nothing reads the address)', async ({ page, problems }) => {
    await page.goto('index.html?theme=dark&x=<script>alert(1)</script>#<img src=x onerror=alert(1)>');
    await expect(page.locator('html')).not.toHaveAttribute('data-theme', 'dark');
    expect(await page.locator('body').innerHTML()).not.toContain('alert(1)');
    expect(problems).toEqual([]);
  });

  test('robots.txt and sitemap.xml list the eight pages at the published address', async ({ request }) => {
    const sm = await (await request.get('sitemap.xml')).text();
    expect([...sm.matchAll(/<loc>/g)].length).toBe(8);
    expect(sm).toContain('https://qa-io-vn.github.io/ocquynhmai-web/en/menu.html');
    const robots = await (await request.get('robots.txt')).text();
    expect(robots).toContain('Sitemap: https://qa-io-vn.github.io/ocquynhmai-web/sitemap.xml');
  });
});
