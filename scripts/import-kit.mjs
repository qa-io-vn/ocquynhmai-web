// Maintenance helper: copies the brand's drawings, colours, fonts and icons out of the design folders into src/ and data/.
//   design/identity: the logo "Xoắn Đèn" and the concept "Nở về đêm" (the owner's choice of 22/12/2026). The logo is never
//     altered: it is copied from the kit's exported files, in its own colours, and lies on Nâu Đêm everywhere on the site
//     (on a light page inside its brown plate). theme.json gives the colours; the pattern is drawn here from the same spiral.
//   design/kit-v2: the dish drawings, the string of lamps, the sample QR and the fonts, with the old blues exchanged for
//     the browns of the concept.
// The site itself never reads the design folders; run this only when the design changes, then commit the new files.
// usage: node scripts/import-kit.mjs [design folder]
//        (default: ../FNB/brands/ocquynhmai/design next to this repository)
import { copyFile, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const design = path.resolve(process.argv[2] || path.join(root, '..', 'FNB', 'brands', 'ocquynhmai', 'design'));
const kit = path.join(design, 'kit-v2');
const identity = path.join(design, 'identity');
const L = await import(pathToFileURL(path.join(kit, '_src', 'lib.mjs')).href);
const X = await import(pathToFileURL(path.join(identity, 'tools', 'xoan.mjs')).href);
const { C } = L;
const out = path.join(root, 'src', 'art');
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

const NS = 'xmlns="http://www.w3.org/2000/svg"';
const solo = (svg) => (svg.includes('xmlns=') ? svg : svg.replace('<svg ', `<svg ${NS} `));
// every <img> on the site carries its own alt text, so the files drop their role/aria-label
const plain = (svg) => solo(svg).replace(/\s(role|aria-label|aria-hidden)="[^"]*"/g, '');
const files = {};

// ---- the logo, from the identity kit's exported files ----
const logo = async (name) => plain(await readFile(path.join(identity, 'logo', 'svg', `${name}.svg`), 'utf8'));
files['logo.svg'] = await logo('oqm-logo'); // on the brown header, footer and table card
files['logo-tam-bien.svg'] = await logo('oqm-logo-tam-bien'); // on its brown plate, for the light pages
files['vong-xoan.svg'] = await logo('oqm-vong-xoan'); // the spiral alone, large on the brown hero
files['bieu-tuong.svg'] = await logo('oqm-bieu-tuong'); // the icon tile

// the concept's repeat pattern, very faint: small spirals, short waves and lamp dots in a 132 x 120 tile
const wave = (x, y, stroke, n = 2, sw = 2.4) => `<path d="M${x} ${y}${' q5 -6 10 0 t10 0'.repeat(n)}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round"/>`;
const spiralAt = (cx, cy, ink) => { const s = X.spiral({ cx, cy, P: 8 }); return `<path fill="${ink}" d="${s.band}${s.dot}"/>`; };
files['hoa-tiet.svg'] = `<svg ${NS} width="132" height="120" viewBox="0 0 132 120"><g opacity="0.075">${spiralAt(33, 29, C.kemMuoi)}${spiralAt(99, 89, C.kemMuoi)}${wave(74, 28, C.kemMuoi)}${wave(8, 88, C.kemMuoi)}</g><g opacity="0.4"><circle cx="60" cy="14" r="3.4" fill="${C.vangDen}"/><circle cx="126" cy="74" r="3.4" fill="${C.vangDen}"/></g></svg>`;
// the short wave under a section heading: Cam Cháy by day, Cam Chín in the evening
const waveDoc = (ink) => `<svg ${NS} width="64" height="12" viewBox="0 0 64 12">${wave(2, 8, ink, 3, 2.6)}</svg>`;
files['song.svg'] = waveDoc(C.camChay);
files['song-dem.svg'] = waveDoc(C.camChin);

// ---- from kit v2: the dishes, the drawn map, the sample QR, the string of lamps ----
/** kit v2 drew its outlines in the old blues: the same drawing in the browns of the concept. */
const BROWN = { [C.xanhKhoi]: X.NAU.nauDem, [C.xanhDem]: X.NAU.nauTham, [C.xanhSuong]: C.camSuong };
const warm = (svg) => Object.entries(BROWN).reduce((s, [a, b]) => s.replace(new RegExp(a, 'gi'), b), svg);
for (const k of Object.keys(L.DISH)) files[`dia-${k}.svg`] = plain(warm(L.dish(k, 128)));

// the drawn map (a picture of streets, not a real place) and the sample QR (not a working code, banded "MÃ MẪU")
files['ban-do-ve.svg'] = `<svg ${NS} width="600" height="400" viewBox="0 0 600 400" preserveAspectRatio="xMidYMid slice">
  <rect width="600" height="400" fill="#F6E7D8"/><path d="M0 290 C120 260 220 320 340 290 S520 240 600 270 V400 H0Z" fill="#EBCFB6"/>
  <g stroke="#FFFFFF" stroke-width="22" fill="none"><path d="M-10 160 L620 120"/><path d="M220 -10 L260 420"/></g>
  <g stroke="#FFF8EF" stroke-width="8" fill="none"><path d="M-10 60 L620 40"/><path d="M80 -10 L100 420"/><path d="M460 -10 L440 420"/></g>
  <g transform="translate(252 150)"><path d="M0 0 C-28 -32 -28 -66 0 -66 C28 -66 28 -32 0 0Z" fill="${C.camChay}" stroke="${X.NAU.nauDem}" stroke-width="3"/><circle cy="-43" r="10" fill="${C.vangDen}"/></g>
</svg>`;
files['qr-mau.svg'] = plain(warm(L.qr(340)));
// the string of lamps along the top of the hero (used from the stylesheet)
files['day-den.svg'] = L.lamps(1200, 56, 20).replace('stroke="#0E2C52" stroke-opacity=".5"', `stroke="${C.kemMuoi}" stroke-opacity=".35"`).replace(' aria-hidden="true"', '');

for (const [name, svg] of Object.entries(files)) await writeFile(path.join(out, name), svg.trim() + '\n');

// the colours of every page (light by day, dark in the evening)
await copyFile(path.join(identity, 'theme.json'), path.join(root, 'data', 'theme.json'));

// the fonts (woff2, latin + vietnamese) and their SIL Open Font License texts; the logo is outlines, it needs no font
const fonts = path.join(root, 'src', 'fonts');
await rm(fonts, { recursive: true, force: true });
await mkdir(fonts, { recursive: true });
for (const f of await readdir(path.join(kit, 'fonts'))) if (f.endsWith('.woff2')) await copyFile(path.join(kit, 'fonts', f), path.join(fonts, f));
await rm(path.join(root, 'licenses'), { recursive: true, force: true });
await mkdir(path.join(root, 'licenses'), { recursive: true });
for (const f of ['OFL-Baloo2.txt', 'OFL-BeVietnamPro.txt']) await copyFile(path.join(kit, 'fonts', f), path.join(root, 'licenses', f));

// the icons: the simpler spiral as the SVG favicon and the small PNG, because it is seen at 16 to 48 px; the square one
// (no rounded corners, phones round it themselves) for the home screen. The PNG files are the kit's 2000 px exports made smaller.
const stat = path.join(root, 'src', 'static');
await mkdir(stat, { recursive: true });
await writeFile(path.join(stat, 'favicon.svg'), (await logo('oqm-bieu-tuong-nho')).replace(/ width="\d+" height="\d+"/, ' width="48" height="48"').trim() + '\n');
const png = (name, size) => sharp(path.join(identity, 'logo', 'png', `${name}.png`)).resize(size, size, { kernel: 'lanczos3' }).png({ compressionLevel: 9, palette: true, colours: 64 }).toBuffer();
await writeFile(path.join(stat, 'favicon-48.png'), await png('oqm-bieu-tuong-nho', 48));
await writeFile(path.join(stat, 'apple-touch-icon.png'), await png('oqm-anh-dai-dien-vuong', 192));
await writeFile(path.join(stat, 'icon-512.png'), await png('oqm-anh-dai-dien-vuong', 512));
console.log(`Wrote ${Object.keys(files).length} drawings into src/art/, fonts into src/fonts/ and icons into src/static/ from ${design}`);
