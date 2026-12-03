// Maintenance helper: copies the brand's drawings out of the owner-approved design kit into src/art/ as standalone SVG
// files (the signboard, the marks, the stacked lockup, the food plates, the drawn map and the sample QR). The site
// itself never reads the kit; run this only when the kit changes, then commit the new files.
// usage: node scripts/import-kit.mjs [kit folder]
//        (default: ../FNB/brands/ocquynhmai/design/kit next to this repository)
import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const kit = path.resolve(process.argv[2] || path.join(root, '..', 'FNB', 'brands', 'ocquynhmai', 'design', 'kit'));
const L = await import(pathToFileURL(path.join(kit, '_src', 'lib.mjs')).href);
const { C } = L;
const out = path.join(root, 'src', 'art');
await mkdir(out, { recursive: true });

const NS = 'xmlns="http://www.w3.org/2000/svg"';
const solo = (svg) => (svg.includes('xmlns=') ? svg : svg.replace('<svg ', `<svg ${NS} `));
// every <img> on the site carries its own alt text, so the files drop their role/aria-label
const plain = (svg) => solo(svg).replace(/\s(role|aria-label)="[^"]*"/g, '');
const files = {};

files['bien-hieu.svg'] = plain(L.signboard(720, { tag: false }));
files['bien-hieu-dong-phu.svg'] = plain(L.signboard(720));
files['dau-hieu-neon.svg'] = plain(L.markNeon(512, 'n'));
files['dau-hieu.svg'] = plain(L.mark(512));
files['chu-nen-toi.svg'] = plain(L.wordmarkLetters({ fill: C.men, w: 680 }));
files['logo-dung.svg'] = plain(L.lockupStacked());

// the food drawings: one enamel plate (blue rim, white well) with the dish inside, as the kit's plate() shows them
const symbols = [...L.SYM.matchAll(/<symbol id="(s-[a-z]+)" viewBox="0 0 64 64">([\s\S]*?)<\/symbol>/g)];
for (const [, id, body] of symbols) {
  // s-dia is the plate itself; no beer drawing (no alcohol promotion until the owner has checked), no lone chilli
  if (['s-dia', 's-bia', 's-ot'].includes(id)) continue;
  // the plate is 64 units; the dish sits at 19 % in, 62 % wide (kit: .plate .pf)
  files[`dia-${id.slice(2)}.svg`] =
    `<svg ${NS} width="128" height="128" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="${C.vienMen}"/><circle cx="32" cy="32" r="26" fill="#FFFFFF"/>` +
    `<svg x="12.16" y="12.16" width="39.68" height="39.68" viewBox="0 0 64 64">${body}</svg></svg>`;
}

// the drawn map (a picture of streets, not a real place) and the sample QR (not a working code, banded "MÃ MẪU")
files['ban-do-ve.svg'] = `<svg ${NS} width="600" height="400" viewBox="0 0 600 400" preserveAspectRatio="xMidYMid slice">
  <rect width="600" height="400" fill="#E9E2D0"/>
  <g stroke="#FFFFFF" stroke-width="22" fill="none"><path d="M-10 250 L620 190"/><path d="M180 -10 L240 420"/><path d="M420 -10 L380 420"/></g>
  <g stroke="#D6CCB5" stroke-width="8" fill="none"><path d="M-10 90 L620 60"/><path d="M-10 350 L620 330"/><path d="M60 -10 L90 420"/><path d="M520 -10 L540 420"/></g>
  <path d="M0 0 H120 V60 H0Z M450 260 H600 V400 H450Z" fill="#CFDDB0"/>
  <g transform="translate(318 168)"><path d="M0 0 C-26 -30 -26 -62 0 -62 C26 -62 26 -30 0 0Z" fill="${C.ot}" stroke="${C.bang}" stroke-width="3"/><circle cx="0" cy="-40" r="9" fill="${C.men}"/></g>
</svg>
`;
files['qr-mau.svg'] = plain(L.qr(340));
// the chalk diamonds behind the hero (kit: CHALK in build-web.mjs)
files['chalk.svg'] = `<svg ${NS} width="40" height="40" viewBox="0 0 40 40"><path d="M0 20L20 0L40 20L20 40Z" fill="none" stroke="#F7F1E3" stroke-opacity=".06" stroke-width="2"/></svg>`;

for (const [name, svg] of Object.entries(files)) await writeFile(path.join(out, name), svg.trim() + '\n');

// the icons: the small mark as the SVG favicon, the guest app icon (square, red ground) as the PNG ones
const stat = path.join(root, 'src', 'static');
await mkdir(stat, { recursive: true });
await writeFile(path.join(stat, 'favicon.svg'), plain(L.mark(48)).trim() + '\n');
await copyFile(path.join(kit, 'logo', 'app-icon-khach-48.png'), path.join(stat, 'favicon-48.png'));
await copyFile(path.join(kit, 'logo', 'app-icon-khach-192.png'), path.join(stat, 'apple-touch-icon.png'));
console.log(`Wrote ${Object.keys(files).length} drawings into src/art/ and 3 icons into src/static/ from ${kit}`);
