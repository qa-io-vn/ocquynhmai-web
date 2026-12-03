// One-off helper: renders the share image (1200x630) from the site's own drawings into src/static/og.png:
// the hero's chalkboard, the neon mark, the signboard and the tagline. Run again when the drawings or tagline change.
import { chromium } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const data = JSON.parse(await readFile(new URL('../data/site.json', import.meta.url), 'utf8'));
const art = async (f) => `data:image/svg+xml;base64,${(await readFile(new URL(`../src/art/${f}`, import.meta.url))).toString('base64')}`;
const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><style>
  *{box-sizing:border-box;margin:0}
  body{width:1200px;height:630px;background:#1F2A24 url("${await art('chalk.svg')}");color:#F7F1E3;font-family:system-ui,"Segoe UI",Roboto,Arial,sans-serif;position:relative;overflow:hidden}
  .neon{position:absolute;left:70px;top:90px;width:300px}
  .sign{position:absolute;left:420px;top:120px;width:720px}
  .tag{position:absolute;left:420px;top:420px;font-size:52px;font-weight:900;letter-spacing:-.01em}
  .sub{position:absolute;left:420px;top:500px;font-size:28px;color:#F2D16B;font-weight:700}
</style></head><body>
<img class="neon" src="${await art('dau-hieu-neon.svg')}" alt="">
<img class="sign" src="${await art('bien-hieu-dong-phu.svg')}" alt="">
<p class="tag">${data.tagline.vi}</p>
<p class="sub">Quét mã QR trên bàn để gọi món</p>
</body></html>`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html);
await page.waitForTimeout(300);
const png = await sharp(await page.screenshot({ type: 'png' })).png({ palette: true, colours: 128, compressionLevel: 9, effort: 10 }).toBuffer();
await writeFile(fileURLToPath(new URL('../src/static/og.png', import.meta.url)), png);
await browser.close();
console.log(`og.png written (${png.length} bytes)`);
