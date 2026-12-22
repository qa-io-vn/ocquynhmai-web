// One-off helper: renders the share image (1200x630) from the site's own drawings into src/static/og.png:
// the night-sea ground with the faint shell pattern under the string of lamps, the snail of the logo, the logo for dark
// grounds, the tagline and the kicker, set in the self-hosted Baloo 2 and Be Vietnam Pro. It says nothing the pages do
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
    font('Baloo 2', 'baloo-2-latin-800-normal.woff2', 800),
    font('Baloo 2', 'baloo-2-vietnamese-800-normal.woff2', 800),
    font('Be Vietnam Pro', 'be-vietnam-pro-latin-600-normal.woff2', 600),
    font('Be Vietnam Pro', 'be-vietnam-pro-vietnamese-600-normal.woff2', 600),
  ])
).join('\n');
const tag = data.tagline.vi.replace(/^Ốc\b/, '<em>Ốc</em>');
const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><style>${faces}
  *{box-sizing:border-box;margin:0}
  body{width:1200px;height:630px;background:#0E2C52 url("${await art('day-den.svg')}") repeat-x center top/1200px 56px;color:#FFF8EF;font-family:'Be Vietnam Pro',sans-serif;position:relative;overflow:hidden}
  .pat{position:absolute;inset:64px 0 14px;background:url("${await art('hoa-tiet-dem.svg')}") 0 0/132px 120px;-webkit-mask-image:linear-gradient(to right,#000 0,#000 34%,transparent 46%);mask-image:linear-gradient(to right,#000 0,#000 34%,transparent 46%)}
  .snail{position:absolute;left:64px;top:196px;width:404px}
  .logo{position:absolute;left:520px;top:150px;width:590px}
  .tag{position:absolute;left:520px;top:290px;width:630px;font-family:'Baloo 2',sans-serif;font-size:56px;line-height:1.06;font-weight:800}
  .tag em{font-style:normal;color:#FF9A52}
  .sub{position:absolute;left:520px;top:470px;font-size:22px;letter-spacing:.16em;text-transform:uppercase;color:#FFC93C;font-weight:600}
  .band{position:absolute;left:0;right:0;bottom:0;height:14px;background:#F26A1B}
</style></head><body>
<div class="pat"></div>
<img class="snail" src="${await art('oc-nen-toi.svg')}" alt="">
<img class="logo" src="${await art('logo-ngang-nen-toi.svg')}" alt="">
<p class="tag">${tag}</p>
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
