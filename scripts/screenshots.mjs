// Full-page screenshots for a visual check: node scripts/screenshots.mjs <out folder>   (run "pnpm build" first)
// Home, menu and find-us at 360 px and 1440 px in the day theme, and the home page at 360 px in the evening theme.
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { startServer, PREFIX } from './serve.mjs';

const out = path.resolve(process.argv[2] || 'test-results/shots');
const pages = (process.env.SHOT_PAGES || 'index.html,thuc-don.html,tim-quan.html').split(',');
const DAY = new Date('2026-12-04T10:00:00+07:00');
const NIGHT = new Date('2026-12-04T20:00:00+07:00');
const PORT = 4179;

await mkdir(out, { recursive: true });
const server = await startServer(PORT);
const browser = await chromium.launch();
const shots = [
  ...pages.flatMap((p) => [[p, 360, DAY], [p, 1440, DAY]]),
  ['index.html', 360, NIGHT],
];
for (const [p, width, when] of shots) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh' });
  const page = await ctx.newPage();
  await page.clock.setFixedTime(when);
  await page.goto(`http://localhost:${PORT}${PREFIX}${p}`);
  await page.waitForLoadState('networkidle');
  const name = `${p.replace(/\//g, '-').replace('.html', '')}-${width}${when === NIGHT ? '-evening' : ''}.png`;
  await page.screenshot({ path: path.join(out, name), fullPage: true });
  await ctx.close();
}
await browser.close();
server.close();
console.log(`screenshots in ${out}`);
