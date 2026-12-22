// Maintenance helper: copies the brand's drawings, fonts and icons out of the design folders into src/.
//   design/identity: the logo "Q là con ốc" (the owner's pick of 22/12/2026). Its exported files give the header and
//     footer logo, the logo with the dish line, the icon and the snail; the drawings only the website needs (the snail
//     on the orange band, the pattern tiles) are drawn here with the same module the kit draws its logo with.
//   design/kit-v2 ("Đèn Biển"): the dish drawings, the string of lamps, the sample QR and the fonts.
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
const O = await import(pathToFileURL(path.join(identity, 'tools', 'ocq.mjs')).href);
const F = (await import(pathToFileURL(path.join(identity, 'tools', 'logos.mjs')).href)).family('q');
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
files['logo-ngang.svg'] = await logo('oqm-logo-chinh');
files['logo-ngang-nen-toi.svg'] = await logo('oqm-logo-chinh-nen-toi');
files['logo-dong-mon.svg'] = await logo('oqm-logo-dong-mon');
files['bieu-tuong.svg'] = await logo('oqm-bieu-tuong');
files['oc.svg'] = await logo('oqm-con-oc');
files['oc-nen-toi.svg'] = await logo('oqm-con-oc-nen-toi');
// the snail in its tile of Xanh Khơi (the guide's "hình chính"), for the about page
files['oc-khung.svg'] = plain(F.hero());

/** The snail alone, tight to its ink like the kit's "con ốc" files, in other colours. */
function snailDoc(cols, R = 50, pad = 1) {
  const at = O.snail({ R });
  const s = O.snail({ cx: pad - at.box.x0, cy: pad - at.box.y0, R });
  const w = Math.ceil(s.box.x1 + pad);
  const h = Math.ceil(s.box.y1 + pad);
  return `<svg ${NS} width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${O.paintSnail(s, cols)}</svg>`;
}
// on the Cam Lửa band of the day hero: shell Xanh Khơi, body Kem Muối (the guide's logo for an orange ground)
files['oc-nen-cam.svg'] = snailDoc({ shell: C.xanhKhoi, body: C.kemMuoi });

// the guide's repeat pattern (two shells, two short waves, two lamp dots in a 132 x 120 tile), as tiles for the stylesheet
const wave = (x, y, stroke, n = 2, sw = 2.4) => `<path d="M${x} ${y}${' q5 -6 10 0 t10 0'.repeat(n)}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round"/>`;
const shellAt = (cx, cy, ink) => `<path fill="${ink}" fill-rule="evenodd" d="${O.shell({ cx, cy, R: 21 })}"/>`;
const tile = (ink, op, dot, dotOp) =>
  `<svg ${NS} width="132" height="120" viewBox="0 0 132 120"><g opacity="${op}">${shellAt(33, 29, ink)}${shellAt(99, 89, ink)}${wave(74, 28, ink)}${wave(8, 88, ink)}</g><g opacity="${dotOp}"><circle cx="60" cy="14" r="3.4" fill="${dot}"/><circle cx="126" cy="74" r="3.4" fill="${dot}"/></g></svg>`;
files['hoa-tiet-cam.svg'] = tile(C.camChay, 0.2, C.vangDen, 0.75);
files['hoa-tiet-dem.svg'] = tile(C.kemMuoi, 0.075, C.vangDen, 0.4);
// the short wave under a section heading: Xanh Biển by day, Cam Chín in the evening
const waveDoc = (ink) => `<svg ${NS} width="64" height="12" viewBox="0 0 64 12">${wave(2, 8, ink, 3, 2.6)}</svg>`;
files['song.svg'] = waveDoc(C.xanhBien);
files['song-dem.svg'] = waveDoc(C.camChin);

// ---- from kit v2: the dishes, the drawn map, the sample QR, the string of lamps ----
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

// the fonts (woff2, latin + vietnamese) and their SIL Open Font License texts; the logo is outlines, it needs no font
const fonts = path.join(root, 'src', 'fonts');
await rm(fonts, { recursive: true, force: true });
await mkdir(fonts, { recursive: true });
for (const f of await readdir(path.join(kit, 'fonts'))) if (f.endsWith('.woff2')) await copyFile(path.join(kit, 'fonts', f), path.join(fonts, f));
await rm(path.join(root, 'licenses'), { recursive: true, force: true });
await mkdir(path.join(root, 'licenses'), { recursive: true });
for (const f of ['OFL-Baloo2.txt', 'OFL-BeVietnamPro.txt']) await copyFile(path.join(kit, 'fonts', f), path.join(root, 'licenses', f));

// the icons: the snail icon as the SVG favicon and the small PNG; the square one (no rounded corners, phones round it
// themselves) for the home screen. The PNG files are the kit's 2000 px exports made smaller.
const stat = path.join(root, 'src', 'static');
await mkdir(stat, { recursive: true });
await writeFile(path.join(stat, 'favicon.svg'), files['bieu-tuong.svg'].replace(/ width="\d+" height="\d+"/, ' width="48" height="48"').trim() + '\n');
const png = (name, size) => sharp(path.join(identity, 'logo', 'png', `${name}.png`)).resize(size, size, { kernel: 'lanczos3' }).png({ compressionLevel: 9, palette: true, colours: 64 }).toBuffer();
await writeFile(path.join(stat, 'favicon-48.png'), await png('oqm-bieu-tuong', 48));
await writeFile(path.join(stat, 'apple-touch-icon.png'), await png('oqm-bieu-tuong-vuong', 192));
await writeFile(path.join(stat, 'icon-512.png'), await png('oqm-bieu-tuong-vuong', 512));
console.log(`Wrote ${Object.keys(files).length} drawings into src/art/, fonts into src/fonts/ and icons into src/static/ from ${design}`);
