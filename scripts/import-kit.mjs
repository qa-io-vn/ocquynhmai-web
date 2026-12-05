// Maintenance helper: copies the brand's drawings, fonts and icons out of the design kit v2 ("Đèn Biển") into src/.
// The site itself never reads the kit; run this only when the kit changes, then commit the new files.
// usage: node scripts/import-kit.mjs [kit folder]
//        (default: ../FNB/brands/ocquynhmai/design/kit-v2 next to this repository)
import { copyFile, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const kit = path.resolve(process.argv[2] || path.join(root, '..', 'FNB', 'brands', 'ocquynhmai', 'design', 'kit-v2'));
const L = await import(pathToFileURL(path.join(kit, '_src', 'lib.mjs')).href);
const { C } = L;
const out = path.join(root, 'src', 'art');
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

const NS = 'xmlns="http://www.w3.org/2000/svg"';
const solo = (svg) => (svg.includes('xmlns=') ? svg : svg.replace('<svg ', `<svg ${NS} `));
// every <img> on the site carries its own alt text, so the files drop their role/aria-label
const plain = (svg) => solo(svg).replace(/\s(role|aria-label|aria-hidden)="[^"]*"/g, '');
const sq = (inner, size = 512) => `<svg ${NS} width="${size}" height="${size}" viewBox="0 0 512 512">${inner}</svg>`;
const files = {};

files['logo-ngang.svg'] = plain(L.lockupHeader());
files['logo-ngang-nen-toi.svg'] = plain(L.lockupHeader({ dark: true }));
// the footer prints the tagline as text right under it, so its logo is the name alone
files['logo-chan-trang.svg'] = plain(L.wordmark({ variant: 'reverse', tag: false }));
files['logo-dung.svg'] = plain(L.lockupS());
files['dau-hieu.svg'] = plain(L.mark(512));
files['dau-hieu-nen-toi.svg'] = sq(L.markInner(L.revOpts()));
for (const k of Object.keys(L.DISH)) files[`dia-${k}.svg`] = plain(L.dish(k, 128));

// the drawn map (a picture of streets, not a real place) and the sample QR (not a working code, banded "MÃ MẪU")
files['ban-do-ve.svg'] = `<svg ${NS} width="600" height="400" viewBox="0 0 600 400" preserveAspectRatio="xMidYMid slice">
  <rect width="600" height="400" fill="${C.xanhSuong}"/><path d="M0 290 C120 260 220 320 340 290 S520 240 600 270 V400 H0Z" fill="#CFE0F3"/>
  <g stroke="#FFFFFF" stroke-width="22" fill="none"><path d="M-10 160 L620 120"/><path d="M220 -10 L260 420"/></g>
  <g stroke="#DCE6F1" stroke-width="8" fill="none"><path d="M-10 60 L620 40"/><path d="M80 -10 L100 420"/><path d="M460 -10 L440 420"/></g>
  <g transform="translate(252 150)"><path d="M0 0 C-28 -32 -28 -66 0 -66 C28 -66 28 -32 0 0Z" fill="${C.camChay}" stroke="${C.xanhKhoi}" stroke-width="3"/><circle cy="-43" r="10" fill="${C.vangDen}"/></g>
</svg>`;
files['qr-mau.svg'] = plain(L.qr(340));
// the string of lamps along the top of the hero (used from the stylesheet)
files['day-den.svg'] = L.lamps(1200, 56, 20).replace('stroke="#0E2C52" stroke-opacity=".5"', `stroke="${C.kemMuoi}" stroke-opacity=".35"`).replace(' aria-hidden="true"', '');

for (const [name, svg] of Object.entries(files)) await writeFile(path.join(out, name), svg.trim() + '\n');

// the fonts (woff2, latin + vietnamese) and their SIL Open Font License texts
const fonts = path.join(root, 'src', 'fonts');
await rm(fonts, { recursive: true, force: true });
await mkdir(fonts, { recursive: true });
for (const f of await readdir(path.join(kit, 'fonts'))) if (f.endsWith('.woff2')) await copyFile(path.join(kit, 'fonts', f), path.join(fonts, f));
await mkdir(path.join(root, 'licenses'), { recursive: true });
for (const f of ['OFL-Baloo2.txt', 'OFL-BeVietnamPro.txt', 'OFL-PaytoneOne.txt']) await copyFile(path.join(kit, 'fonts', f), path.join(root, 'licenses', f));

// the icons: the small mark as the SVG favicon, the guest app icon (square, deep-blue ground) as the PNG ones
const stat = path.join(root, 'src', 'static');
await mkdir(stat, { recursive: true });
await writeFile(path.join(stat, 'favicon.svg'), plain(L.mark(48)).trim() + '\n');
await copyFile(path.join(kit, 'logo', 'app-icon-khach-48.png'), path.join(stat, 'favicon-48.png'));
await copyFile(path.join(kit, 'logo', 'app-icon-khach-192.png'), path.join(stat, 'apple-touch-icon.png'));
await copyFile(path.join(kit, 'logo', 'app-icon-khach-512.png'), path.join(stat, 'icon-512.png'));
console.log(`Wrote ${Object.keys(files).length} drawings into src/art/, fonts into src/fonts/ and icons into src/static/ from ${kit}`);
