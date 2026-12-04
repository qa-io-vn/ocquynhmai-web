import { readFileSync } from 'node:fs';
import { test as base, expect } from '@playwright/test';

const SITE = JSON.parse(readFileSync(new URL('../../data/site.json', import.meta.url), 'utf8')).site;
export const BASE_URL = SITE.baseUrl;
export const BASE_PATH = SITE.basePath;
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** A URL that ends at this page of the site, wherever the site is served from. */
export const atPage = (file) => new RegExp(`${escapeRe(BASE_PATH + file)}$`);

export const PAGES = [
  { file: 'index.html', key: 'home', lang: 'vi', nav: 'Trang chủ' },
  { file: 'thuc-don.html', key: 'menu', lang: 'vi', nav: 'Thực đơn' },
  { file: 've-quan.html', key: 'about', lang: 'vi', nav: 'Về quán' },
  { file: 'tim-quan.html', key: 'find', lang: 'vi', nav: 'Cửa hàng' },
  { file: 'en/index.html', key: 'home', lang: 'en', nav: 'Home' },
  { file: 'en/menu.html', key: 'menu', lang: 'en', nav: 'Menu' },
  { file: 'en/about.html', key: 'about', lang: 'en', nav: 'About' },
  { file: 'en/find-us.html', key: 'find', lang: 'en', nav: 'Our shop' },
];

/** Shop times (Asia/Ho_Chi_Minh is UTC+7, no daylight saving). */
export const DAY = new Date('2026-12-04T03:00:00Z'); // Friday 10:00 in the shop: light theme
export const NIGHT = new Date('2026-12-04T13:00:00Z'); // Friday 20:00 in the shop: dark theme
/** A shop time on Friday 2026-12-04 ("HH:MM", may be the next morning with dayOffset). */
export const shopTime = (hhmm, dayOffset = 0) => new Date(Date.parse(`2026-12-04T${hhmm}:00+07:00`) + dayOffset * 86_400_000);

/**
 * page: its clock is fixed at DAY unless a test sets another time before goto (page.clock.setFixedTime).
 * problems: console errors and warnings, page errors, failed requests, HTTP >= 400 and any request off localhost.
 */
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.clock.setFixedTime(DAY);
    await use(page);
  },
  problems: async ({ page }, use) => {
    const problems = [];
    page.on('console', (m) => {
      if (m.type() === 'error' || m.type() === 'warning') problems.push(`console.${m.type()}: ${m.text()}`);
    });
    page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
    page.on('requestfailed', (r) => problems.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`));
    page.on('response', (r) => {
      if (r.status() >= 400 && !r.request().isNavigationRequest()) problems.push(`http ${r.status()}: ${r.url()}`);
    });
    page.on('request', (r) => {
      const u = new URL(r.url());
      if (u.hostname !== 'localhost' && u.protocol !== 'data:') problems.push(`unexpected host: ${r.url()}`);
    });
    await use(problems);
  },
});

export { expect };
