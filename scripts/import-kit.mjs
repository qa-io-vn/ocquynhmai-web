// Maintenance helper: copies the drawings, the icons and the string of lamps out of the brand book into src/.
// The site itself never reads the brand folder; run this only when the drawings change, then commit the new files.
// The logo files (src/art/logo.svg, logo-tam-bien.svg, vong-xoan.svg, bieu-tuong.svg) are NOT written here: they are
// the owner's final logo and stay byte for byte as they are (tests/unit/logo.test.mjs keeps their fingerprints).
// usage: node scripts/import-kit.mjs [brand book folder]
//        (default: ../FNB/brands/ocquynhmai/design/brand-book next to this repository)
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const book = path.resolve(process.argv[2] || path.join(root, '..', 'FNB', 'brands', 'ocquynhmai', 'design', 'brand-book'));
const art = path.join(root, 'src', 'art');
const icons = path.join(root, 'src', 'icons');
const site = JSON.parse(await readFile(path.join(root, 'data', 'site.json'), 'utf8'));
const LOGO = ['logo.svg', 'logo-tam-bien.svg', 'vong-xoan.svg', 'bieu-tuong.svg'];

/** Above this size a drawing's points are rounded to whole units of its 1000-unit box: nobody can see it, and it is a third lighter. */
const HEAVY = 30_000;

/** The drawing as an <img> needs it: its own size, no role, label or title (the page gives the alt text). */
function plain(svg) {
  const [, w, h] = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg);
  let s = svg.replace(/<title>[^<]*<\/title>/, '').replace(/<!--[^]*?-->/g, '');
  s = s.replace(/<svg [^>]*>/, (tag) => tag.replace(/\s(role|aria-label|width|height)="[^"]*"/g, '').replace(/>$/, ` width="${w}" height="${h}">`));
  if (Buffer.byteLength(s) > HEAVY) s = s.replace(/ d="([MCZ\d\s.,-]*)"/g, (_, d) => ` d="${d.replace(/-?\d*\.\d+/g, (n) => String(Math.round(Number(n))))}"`);
  return `${s.trim()}\n`;
}

for (const f of await readdir(art)) if (!LOGO.includes(f)) await rm(path.join(art, f));
await rm(icons, { recursive: true, force: true });
await mkdir(icons, { recursive: true });

const copy = async (from, to) => writeFile(to, plain(await readFile(path.join(book, from), 'utf8')));
// one drawing per dish, named after the dish
for (const it of site.menu.categories.flatMap((c) => c.items)) await copy(`he-thong/hinh-ve/${it.art}.svg`, path.join(art, `mon-${it.art}.svg`));
// how to eat a snail, three close pictures
for (const n of [1, 2, 3]) await copy(`do-hoa/nguon/hinh/kheu-${n}.svg`, path.join(art, `kheu-${n}.svg`));
// the string of lamps: one loop, repeated along the top edge
await copy('he-thong/hoa-tiet/oqm-dai-den.svg', path.join(art, 'day-den.svg'));
// one icon per way to cook, and the few the pages use
for (const id of [...site.menu.ways.map((w) => w.id), 'tim', 'di-ung', 'can']) await copy(`he-thong/bieu-tuong/${id}.svg`, path.join(icons, `${id}.svg`));

console.log(`Copied the drawings and icons from ${book}`);
