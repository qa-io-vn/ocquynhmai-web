// Security: a static page that loads nothing from outside, runs no inline script, sends nothing and keeps the visitor's
// details out of the address bar. ISTQB: security testing by checklist (CSP, third parties, injection surfaces).
import { readFileSync } from 'node:fs';
import { test, expect, PAGES, NOT_FOUND } from './fixtures.js';

const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; manifest-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'self'; object-src 'none'";

test.describe('security', () => {
  for (const p of [...PAGES, NOT_FOUND]) {
    test(`${p.file}: strict CSP, no inline script or style, no third party, nothing kept`, async ({ page, problems, context }) => {
      await page.goto(p.file);
      await page.waitForLoadState('networkidle');
      await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute('content', CSP);
      // the one executable script is a file of the site; inline blocks are data only
      const scripts = await page.locator('script').evaluateAll((els) => els.map((s) => ({ src: s.getAttribute('src'), type: s.type })));
      expect(scripts.filter((s) => s.src).map((s) => s.src.replace('../', ''))).toEqual(['assets/site.js']);
      for (const s of scripts.filter((x) => !x.src)) expect(['application/ld+json', 'application/json']).toContain(s.type);
      await expect(page.locator('[style], style, [onclick], [onload], [onerror], iframe, object, embed, form')).toHaveCount(0);
      expect(problems.filter((x) => !x.includes('status of 404'))).toEqual([]);
      expect(await context.cookies()).toEqual([]);
      expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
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

  test('the scripts make no network request, use no storage or cookies and write no markup', async () => {
    for (const f of ['site.js', 'opening.js']) {
      const js = readFileSync(new URL(`../../src/js/${f}`, import.meta.url), 'utf8');
      expect(js, f).not.toMatch(/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|localStorage|sessionStorage|document\.cookie|innerHTML|outerHTML|insertAdjacentHTML|eval\(|new Function/);
    }
  });

  test('outside links of a shop with every fact open safely (noopener) and only over https', async ({ page, filled }) => {
    for (const p of PAGES) {
      await page.goto(filled + p.file);
      const links = await page.locator('a[target], a[href^="http"]').evaluateAll((els) => els.map((a) => [a.href, a.target, a.rel]));
      expect(links.length, p.file).toBeGreaterThan(0);
      for (const [href, target, rel] of links) {
        expect(href, p.file).toMatch(/^https:\/\/(maps\.app\.goo\.gl|zalo\.me|facebook\.com|m\.me)\//);
        expect([target, rel], href).toEqual(['_blank', 'noopener']);
      }
    }
  });

  test('as shipped, no page links outside the site at all', async ({ page }) => {
    for (const p of PAGES) {
      await page.goto(p.file);
      await expect(page.locator('a[href^="http"], a[href^="tel:"], a[href^="mailto:"]'), p.file).toHaveCount(0);
    }
  });

  test('the site is the same with a hostile query string or fragment (nothing reads the address)', async ({ page, problems }) => {
    await page.goto('index.html?opening=2020-01-01&x=<script>alert(1)</script>#<img src=x onerror=alert(1)>');
    await expect(page.locator('.bay-den .sang')).toHaveCount(0);
    expect(await page.locator('body').innerHTML()).not.toContain('alert(1)');
    expect(problems).toEqual([]);
  });

  test('robots.txt and sitemap.xml list the ten pages at the published address', async ({ request }) => {
    const sm = await (await request.get('sitemap.xml')).text();
    expect([...sm.matchAll(/<loc>/g)].length).toBe(10);
    expect(sm).toContain('https://qa-io-vn.github.io/ocquynhmai-web/en/menu.html');
    expect(sm).not.toContain('404');
    expect(await (await request.get('robots.txt')).text()).toContain('Sitemap: https://qa-io-vn.github.io/ocquynhmai-web/sitemap.xml');
  });
});
