// Full-page screenshots for a visual check (run "pnpm build" first).
// usage: node scripts/screenshots.mjs <out folder> [page:width ...]        e.g. home:390 menu:1440 en-home:390
// Without a list: every page at 390 px (twice as sharp) and 1440 px. Animations are over and every picture is loaded.
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { startServer, PREFIX } from './serve.mjs';
import { PAGES } from '../src/templates/lib.mjs';

const [out = 'test-results/shots', ...list] = process.argv.slice(2);
const NAMES = { home: 'home', menu: 'thuc-don', about: 've-quan', find: 'cua-hang', info: 'thong-tin' };
const FILES = { 404: '404.html' };
for (const p of PAGES) Object.assign(FILES, { [NAMES[p.key]]: p.vi, [`en-${p.key}`]: p.en });
const wanted = list.length ? list : [...Object.values(NAMES), '404'].flatMap((n) => [`${n}:390`, `${n}:1440`]);

await mkdir(out, { recursive: true });
const server = await startServer(4174);
const browser = await chromium.launch();
for (const w of wanted) {
  const [name, width] = w.split(':');
  const ctx = await browser.newContext({ viewport: { width: Number(width), height: Number(width) < 700 ? 844 : 900 }, deviceScaleFactor: Number(width) < 700 ? 2 : 1, locale: 'vi-VN', reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto(`http://localhost:4174${PREFIX}${FILES[name]}`);
  await page.evaluate(async () => {
    for (const i of document.images) i.loading = 'eager';
    await Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
    await document.fonts.ready;
  });
  await page.screenshot({ path: path.join(out, `${name}-${width}.png`), fullPage: true });
  await ctx.close();
}
await browser.close();
server.close();
console.log(`${wanted.length} screenshots in ${out}`);
