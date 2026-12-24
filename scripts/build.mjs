// Builds the static site into dist/. No framework: plain Node, template literals, copied assets.
// usage: node scripts/build.mjs            (output: dist/)
// SITE_DATA, DIST_DIR and BUILD_NOW are only for tests; normal builds read data/site.json, write dist/ and use the clock.
import { readFile, writeFile, mkdir, rm, cp, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { layout } from '../src/templates/layout.mjs';
import { PAGE_LIST, notFound } from '../src/templates/pages.mjs';
import { PHONE_RE, allItems, oneLine, pageUrl } from '../src/templates/lib.mjs';
import { S } from '../src/templates/strings.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.resolve(process.env.DIST_DIR || path.join(root, 'dist'));
const data = JSON.parse(await readFile(path.resolve(process.env.SITE_DATA || path.join(root, 'data', 'site.json')), 'utf8'));
const now = process.env.BUILD_NOW ? Date.parse(process.env.BUILD_NOW) : Date.now();

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const isText = (s) => typeof s === 'string' && s.trim() !== '';
const isPair = (o) => o && isText(o.vi) && isText(o.en);
const optText = (v) => v === null || isText(v);
/** "2027-01-10" and a day that exists (not 30 February). */
const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s);
const fail = (msg) => {
  throw new Error(`data/site.json: ${msg}`);
};

/** Refuses data that would put a wrong or made-up fact on the page (the tests drive it through SITE_DATA). */
function validate(d) {
  for (const k of ['site', 'tagline', 'opening', 'contact', 'hours', 'menu', 'mustTry']) if (d[k] === undefined) fail(`missing "${k}"`);
  if (!/^https:\/\/[^/]+\/(.*\/)?$/.test(d.site.baseUrl)) fail('site.baseUrl must be an https URL ending with /');
  if (!/^\/(.*\/)?$/.test(d.site.basePath)) fail('site.basePath must start and end with /');
  if (!new URL(d.site.baseUrl).pathname.endsWith(d.site.basePath)) fail('site.baseUrl must end with site.basePath');
  if (!isPair(d.tagline)) fail('tagline needs "vi" and "en" texts');
  if (d.opening.date !== null && !isDate(d.opening.date)) fail('opening.date must be null or the opening day as YYYY-MM-DD, such as 2027-01-10');

  const c = d.contact;
  for (const k of ['address', 'mapsLink', 'phone', 'zaloOa', 'facebook', 'messenger', 'parking', 'legalName']) {
    if (!(k in c)) fail(`contact.${k} must be present (null until the shop gives it)`);
    if (!optText(c[k])) fail(`contact.${k} must be a text or null`);
  }
  if (c.phone !== null && !PHONE_RE.test(c.phone.trim())) fail('contact.phone must look like a Vietnamese number (0… or +84…) or be null');
  if (c.mapsLink !== null && !/^https:\/\/(maps\.app\.goo\.gl|(www\.)?google\.[a-z.]+\/maps|goo\.gl\/maps)\//.test(c.mapsLink)) fail('contact.mapsLink must be a Google Maps https link or null');
  if (c.zaloOa !== null && !/^https:\/\/zalo\.me\//.test(c.zaloOa)) fail('contact.zaloOa must start with https://zalo.me/ or be null');
  if (c.messenger !== null && !/^https:\/\/(m\.me|(www\.)?messenger\.com)\//.test(c.messenger)) fail('contact.messenger must be a https://m.me/ link or null');
  if (c.facebook !== null && !/^https:\/\/(www\.|m\.)?facebook\.com\//.test(c.facebook)) fail('contact.facebook must be a https://facebook.com/ link or null');

  if (!Array.isArray(d.hours.rows)) fail('hours.rows must be a list (empty until the shop gives its hours)');
  const seen = new Set();
  for (const [i, r] of d.hours.rows.entries()) {
    if (!isPair(r)) fail(`hours.rows[${i}] needs "vi" and "en" labels`);
    if (!Array.isArray(r.days) || !r.days.length || !r.days.every((x) => Number.isInteger(x) && x >= 0 && x <= 6)) fail(`hours.rows[${i}].days must list days 0 (Sunday) to 6`);
    if (!HHMM.test(r.open) || !HHMM.test(r.close)) fail(`hours.rows[${i}] open and close must be HH:MM`);
    if (r.open === r.close) fail(`hours.rows[${i}] opens and closes at the same time`);
    for (const x of r.days) {
      if (seen.has(x)) fail(`hours.rows: day ${x} appears in two rows`);
      seen.add(x);
    }
  }
  if (d.hours.holidays !== null && !isPair(d.hours.holidays)) fail('hours.holidays must be null or { vi, en }');
  if (d.story !== null && !isPair(d.story)) fail('story must be null or { vi, en }');

  if (typeof d.ordering?.live !== 'boolean') fail('ordering.live must be true or false (true only once table-QR ordering really works at the shop)');
  // booking and recruitment forms collect personal data: they stay off until a back end and a privacy notice exist
  for (const k of ['booking', 'recruitment']) if (d[k] !== undefined && d[k]?.live !== false) fail(`${k}.live can only be false: the site has no ${k} form (it needs a back end and a privacy notice first)`);

  if (typeof d.menu.confirmed !== 'boolean') fail('menu.confirmed must be true or false');
  if (typeof d.menu.sample !== 'boolean') fail('menu.sample must be true (prices are samples) or false (real prices)');
  if (!Array.isArray(d.menu.ways) || !d.menu.ways.every((w) => isPair(w) && SLUG.test(w.id ?? ''))) fail('every one of menu.ways needs an id, vi and en');
  for (const w of d.menu.ways) if (!existsSync(path.join(root, 'src', 'icons', `${w.id}.svg`))) fail(`way "${w.vi}": there is no icon src/icons/${w.id}.svg`);
  const wayIds = d.menu.ways.map((w) => w.id);
  const ids = new Set();
  const drawings = new Set();
  for (const cat of d.menu.categories) {
    if (!isPair(cat) || !SLUG.test(cat.id ?? '')) fail('every menu category needs an id (small letters, digits, hyphens), vi and en');
    if (ids.has(cat.id)) fail(`menu category id "${cat.id}" is used twice`);
    ids.add(cat.id);
    for (const it of cat.items) {
      if (!isPair(it)) fail(`a dish in "${cat.id}" needs vi and en names`);
      if (it.art !== null && (!SLUG.test(it.art ?? '') || !existsSync(path.join(root, 'src', 'art', `mon-${it.art}.svg`)))) fail(`dish "${it.vi}": art must name a drawing (src/art/mon-<art>.svg) or be null`);
      if (it.art !== null && drawings.has(it.art)) fail(`dish "${it.vi}": the drawing "${it.art}" already belongs to another dish`);
      drawings.add(it.art);
      if (it.price !== null && !(Number.isInteger(it.price) && it.price > 0 && it.price % 1000 === 0)) fail(`dish "${it.vi}": price must be null or a whole number of đồng in thousands`);
      if (it.price !== null && !d.menu.confirmed) fail(`dish "${it.vi}" has a price but menu.confirmed is false: confirm the menu first`);
      if (it.unit !== undefined && !Object.hasOwn(S.vi.units, it.unit)) fail(`dish "${it.vi}": unit can only be ${Object.keys(S.vi.units).map((u) => `"${u}"`).join(', ')}, or left out for a plate`);
      if (!Array.isArray(it.ways) || !it.ways.every((w) => wayIds.includes(w))) fail(`dish "${it.vi}": every way must be the id of one of menu.ways`);
      if (it.ways.length ? !it.ways.includes(it.top) : it.top !== null) fail(`dish "${it.vi}": top must be one of its ways (null when it has none)`);
    }
  }
  const names = allItems(d).map((i) => i.vi);
  if (new Set(names).size !== names.length) fail('two dishes have the same name');
  if (!Array.isArray(d.mustTry) || d.mustTry.length > 4 || !d.mustTry.every((n) => names.includes(n))) fail('mustTry must list up to 4 dish names from the menu');
}
validate(data);

await rm(dist, { recursive: true, force: true });
for (const dir of ['assets/art', 'assets/fonts', 'en']) await mkdir(path.join(dist, dir), { recursive: true });

const pages = PAGE_LIST.map((p) => [p.file, layout(data, { ...p, description: p.description(data, now) }, p.render(data, now))]);
const nf = { key: 'notfound', lang: 'vi', title: `${oneLine(S.vi.notFoundTitle)} · ${data.site.name}`, description: S.vi.notFoundBody, notFound: true };
pages.push(['404.html', layout(data, nf, notFound())]);
const css = await readFile(path.join(root, 'src', 'css', 'main.css'), 'utf8');
const used = new Set();
for (const [file, html] of pages) {
  await writeFile(path.join(dist, file), html);
  for (const m of html.matchAll(/assets\/(art\/[a-z0-9-]+\.svg)/g)) used.add(m[1]);
}
// only the drawings and fonts a page or the stylesheet names (the link check refuses orphans)
for (const m of css.matchAll(/url\("((?:art|fonts)\/[a-z0-9.-]+)"\)/g)) used.add(m[1]);
for (const f of used) await cp(path.join(root, 'src', f), path.join(dist, 'assets', f));
for (const f of ['css/main.css', 'css/noscript.css', 'js/site.js', 'js/opening.js']) await cp(path.join(root, 'src', f), path.join(dist, 'assets', path.basename(f)));
for (const f of await readdir(path.join(root, 'src', 'static'))) await cp(path.join(root, 'src', 'static', f), path.join(dist, f === 'og.png' ? 'assets' : '', f));
await writeFile(path.join(dist, '.nojekyll'), '');
// the web app manifest (icons for "add to home screen"; relative paths so it works under any basePath)
const color = data.site.themeColor;
const icons = [['apple-touch-icon.png', 192], ['icon-512.png', 512]].map(([src, n]) => ({ src, sizes: `${n}x${n}`, type: 'image/png' }));
await writeFile(path.join(dist, 'site.webmanifest'), `${JSON.stringify({ name: data.site.name, short_name: data.site.name, start_url: './', display: 'browser', background_color: color, theme_color: color, icons }, null, 2)}\n`);

// sitemap + robots (absolute URLs come from site.baseUrl)
const urls = PAGE_LIST.map((p) => `  <url><loc>${pageUrl(data, p.key, p.lang)}</loc></url>`).join('\n');
await writeFile(path.join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
await writeFile(path.join(dist, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${data.site.baseUrl}sitemap.xml\n`);

console.log(`Built ${pages.length} pages into ${path.relative(root, dist) || '.'}/`);
