import { test as base, expect } from '@playwright/test';
import { build, filled as filledData, shipped } from '../shop.mjs';
import { startServer } from '../../scripts/serve.mjs';

const { baseUrl, basePath } = shipped().site;
export const BASE_URL = baseUrl;
export const BASE_PATH = basePath;
/** A URL that ends at this page of the site, wherever the site is served from. */
export const atPage = (file) => new RegExp(`${RegExp.escape?.(BASE_PATH + file) ?? (BASE_PATH + file).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`);

export const PAGES = [
  { file: 'index.html', key: 'home', lang: 'vi', nav: 'Trang chủ' },
  { file: 'thuc-don.html', key: 'menu', lang: 'vi', nav: 'Thực đơn' },
  { file: 've-quan.html', key: 'about', lang: 'vi', nav: 'Về quán' },
  { file: 'tim-quan.html', key: 'find', lang: 'vi', nav: 'Cửa hàng' },
  { file: 'thong-tin.html', key: 'info', lang: 'vi' },
  { file: 'en/index.html', key: 'home', lang: 'en', nav: 'Home' },
  { file: 'en/menu.html', key: 'menu', lang: 'en', nav: 'Menu' },
  { file: 'en/about.html', key: 'about', lang: 'en', nav: 'About' },
  { file: 'en/find-us.html', key: 'find', lang: 'en', nav: 'Our shop' },
  { file: 'en/information.html', key: 'info', lang: 'en' },
];
export const NOT_FOUND = { file: 'khong-co-trang.html', key: 'notfound', lang: 'vi' };

/**
 * problems: console errors and warnings, page errors, failed requests, HTTP >= 400 and any request off localhost.
 * filled: the address of a synthetic shop with every fact given, built and served once per worker.
 */
export const test = base.extend({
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
  filled: [
    async ({}, use) => {
      const server = await startServer(0, build(filledData()).dist);
      await use(`http://localhost:${server.address().port}${BASE_PATH}`);
      await new Promise((done) => server.close(done));
    },
    { scope: 'worker' },
  ],
});

/** Every picture loaded, also the lazy ones further down, and the fonts ready. */
export const settle = (page) =>
  page.evaluate(async () => {
    for (const i of document.images) i.loading = 'eager';
    await Promise.all([...document.images].filter((i) => i.getClientRects().length).map((i) => i.decode()));
    await document.fonts.ready;
  });

export { expect };
