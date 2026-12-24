// One-off helper: draws the share image (1200x630) from the site's own drawings into src/static/og.png, after the brand
// book: the logo as it is, "Quán ốc" large on the same left edge, two shells holding the words between them. Some chats
// show only the square in the middle: the name and the words stand inside it. Run again when the drawings change.
import { chromium } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const src = (rel) => new URL(`../src/${rel}`, import.meta.url);
const b64 = async (rel, type) => `data:${type};base64,${(await readFile(src(rel))).toString('base64')}`;
const art = (f) => b64(`art/${f}`, 'image/svg+xml');
// the stylesheet's own @font-face rules, with the files put in: each letter comes from the file the site takes it from
const rules = (await readFile(src('css/main.css'), 'utf8')).match(/@font-face\{[^}]*\}/g);
const fonts = await Promise.all(rules.map(async (r) => r.replace(/url\("(fonts\/[^"]+)"\)/, `url(${await b64(/fonts\/[^"]+/.exec(r)[0], 'font/woff2')})`)));
const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><style>${fonts.join('\n')}
  *{box-sizing:border-box;margin:0}
  body{width:1200px;height:630px;position:relative;overflow:hidden;background:#33201A;color:#FFF8EF}
  img{position:absolute}
  .ban{position:absolute;left:289px;bottom:58px}
  .ban b{display:block;font:800 104px/1 'Baloo 2';letter-spacing:-.012em}
  .ban p{font:700 41px/1.2 'Be Vietnam Pro';margin-top:2px;white-space:nowrap}
</style></head><body>
<img style="left:-34px;top:352px;width:300px" src="${await art('mon-so-diep.svg')}" alt=""><img style="left:748px;top:206px;width:600px" src="${await art('mon-oc-huong.svg')}" alt="">
<img style="left:62px;top:56px;width:830px" src="${await art('logo.svg')}" alt="">
<div class="ban"><b>Quán ốc</b><p>Sò · Nghêu · Cua ghẹ</p></div>
</body></html>`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html);
await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())]));
const png = await sharp(await page.screenshot({ type: 'png' })).png({ palette: true, colours: 128, compressionLevel: 9, effort: 10 }).toBuffer();
await writeFile(fileURLToPath(src('static/og.png')), png);
await browser.close();
console.log(`og.png written (${png.length} bytes)`);
