// One-off helper: renders the share image (1200x630) from the site's own drawings into src/static/og.png:
// Nâu Đêm under the string of lamps, the logo as it is, what the shop sells, and a large faint spiral cut by the edge
// (the concept's cover picture), set in the self-hosted Be Vietnam Pro. It says nothing the pages do
// not say (no word about ordering by QR while that is not live). Run again when the drawings or the texts change.
import { chromium } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const data = JSON.parse(await readFile(new URL('../data/site.json', import.meta.url), 'utf8'));
const b64 = async (rel, type) => `data:${type};base64,${(await readFile(new URL(rel, import.meta.url))).toString('base64')}`;
const art = (f) => b64(`../src/art/${f}`, 'image/svg+xml');
const font = (fam, file, w) => b64(`../src/fonts/${file}`, 'font/woff2').then((u) => `@font-face{font-family:'${fam}';font-weight:${w};src:url(${u}) format('woff2')}`);
const faces = (
  await Promise.all([
    font('Be Vietnam Pro', 'be-vietnam-pro-latin-600-normal.woff2', 600),
    font('Be Vietnam Pro', 'be-vietnam-pro-vietnamese-600-normal.woff2', 600),
  ])
).join('\n');
const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><style>${faces}
  *{box-sizing:border-box;margin:0}
  body{width:1200px;height:630px;background:#33201A url("${await art('day-den.svg')}") repeat-x center top/1200px 56px;color:#FFF8EF;font-family:'Be Vietnam Pro',sans-serif;position:relative;overflow:hidden}
  .big{position:absolute;left:880px;top:84px;width:560px;opacity:.13;filter:grayscale(1) brightness(2)}
  .logo{position:absolute;left:84px;top:196px;width:760px}
  .sub{position:absolute;left:84px;top:440px;font-size:26px;letter-spacing:.16em;text-transform:uppercase;color:#EADCD0;font-weight:600}
  .band{position:absolute;left:0;right:0;bottom:0;height:14px;background:#F26A1B}
</style></head><body>
<img class="big" src="${await art('vong-xoan.svg')}" alt="">
<img class="logo" src="${await art('logo.svg')}" alt="">
<p class="sub">${data.kicker.vi}</p>
<div class="band"></div>
</body></html>`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(300);
const png = await sharp(await page.screenshot({ type: 'png' })).png({ palette: true, colours: 128, compressionLevel: 9, effort: 10 }).toBuffer();
await writeFile(fileURLToPath(new URL('../src/static/og.png', import.meta.url)), png);
await browser.close();
console.log(`og.png written (${png.length} bytes)`);
