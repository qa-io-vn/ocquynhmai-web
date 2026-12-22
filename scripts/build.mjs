// Builds the static site into dist/. No framework: plain Node, template literals, copied assets.
// usage: node scripts/build.mjs            (output: dist/)
// SITE_DATA and DIST_DIR are only for tests; normal builds read data/site.json and write dist/.
import { readFile, writeFile, mkdir, rm, cp, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { layout } from '../src/templates/layout.mjs';
import { PAGE_LIST, notFound } from '../src/templates/pages.mjs';
import { PHONE_RE, allItems } from '../src/templates/lib.mjs';
import { S } from '../src/templates/strings.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.resolve(process.env.DIST_DIR || path.join(root, 'dist'));
const data = JSON.parse(await readFile(path.resolve(process.env.SITE_DATA || path.join(root, 'data', 'site.json')), 'utf8'));
const theme = JSON.parse(await readFile(path.join(root, 'data', 'theme.json'), 'utf8'));

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const isText = (s) => typeof s === 'string' && s.trim() !== '';
const isPair = (o) => o && isText(o.vi) && isText(o.en);
const optText = (v) => v === null || isText(v);
const fail = (msg) => {
  throw new Error(`data/site.json: ${msg}`);
};

/** Refuses data that would put a wrong or made-up fact on the page (the tests drive it through SITE_DATA). */
function validate(d) {
  for (const k of ['site', 'tagline', 'kicker', 'contact', 'hours', 'menu', 'mustTry']) if (d[k] === undefined) fail(`missing "${k}"`);
  if (!/^https:\/\/[^/]+\/(.*\/)?$/.test(d.site.baseUrl)) fail('site.baseUrl must be an https URL ending with /');
  if (!/^\/(.*\/)?$/.test(d.site.basePath)) fail('site.basePath must start and end with /');
  if (!new URL(d.site.baseUrl).pathname.endsWith(d.site.basePath)) fail('site.baseUrl must end with site.basePath');
  if (!HHMM.test(d.site.darkFrom) || !HHMM.test(d.site.darkTo)) fail('site.darkFrom and site.darkTo must be HH:MM');
  for (const k of ['tagline', 'kicker']) if (!isPair(d[k])) fail(`${k} needs "vi" and "en" texts`);

  const c = d.contact;
  if (c.messenger === undefined) c.messenger = null; // optional: older data files have no Messenger link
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
  for (const [i, r] of d.hours.rows.entries()) {
    if (!isPair(r)) fail(`hours.rows[${i}] needs "vi" and "en" labels`);
    if (!Array.isArray(r.days) || !r.days.length || !r.days.every((x) => Number.isInteger(x) && x >= 0 && x <= 6)) fail(`hours.rows[${i}].days must list days 0 (Sunday) to 6`);
    if (!HHMM.test(r.open) || !HHMM.test(r.close)) fail(`hours.rows[${i}] open and close must be HH:MM`);
    if (r.open === r.close) fail(`hours.rows[${i}] opens and closes at the same time`);
  }
  const seen = new Set();
  for (const r of d.hours.rows) for (const x of r.days) {
    if (seen.has(x)) fail(`hours.rows: day ${x} appears in two rows`);
    seen.add(x);
  }
  if (d.hours.holidays !== null && !isPair(d.hours.holidays)) fail('hours.holidays must be null or { vi, en }');
  if (d.story !== null && d.story !== undefined && !isPair(d.story)) fail('story must be null or { vi, en }');

  if (d.ordering !== undefined && (typeof d.ordering !== 'object' || d.ordering === null || typeof d.ordering.live !== 'boolean')) fail('ordering.live must be true or false (true only once table-QR ordering really works at the shop)');
  // booking and recruitment forms collect personal data: they stay off until a back end and a privacy notice exist
  for (const k of ['booking', 'recruitment']) {
    if (d[k] === undefined) continue;
    if (typeof d[k] !== 'object' || d[k] === null || typeof d[k].live !== 'boolean') fail(`${k}.live must be true or false`);
    if (d[k].live) fail(`${k}.live can only be false: the site has no ${k} form yet (it needs a back end and a privacy notice first)`);
  }
  if (d.menu.note !== undefined && d.menu.note !== null && !isPair(d.menu.note)) fail('menu.note must be null or { vi, en }');
  if (typeof d.menu.confirmed !== 'boolean') fail('menu.confirmed must be true or false');
  if (!Array.isArray(d.menu.ways) || !d.menu.ways.every(isText)) fail('menu.ways must be a list of texts');
  const ids = new Set();
  for (const cat of d.menu.categories) {
    if (!isPair(cat) || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(cat.id ?? '')) fail('every menu category needs an id (small letters, digits, hyphens), vi and en');
    if (ids.has(cat.id)) fail(`menu category id "${cat.id}" is used twice`);
    ids.add(cat.id);
    for (const it of cat.items) {
      if (!isPair(it)) fail(`a dish in "${cat.id}" needs vi and en names`);
      if (!/^[a-z]+$/.test(it.art ?? '')) fail(`dish "${it.vi}": art must name a drawing (dia-<art>.svg)`);
      if (it.price !== null && !(Number.isInteger(it.price) && it.price > 0 && it.price % 1000 === 0)) fail(`dish "${it.vi}": price must be null or a whole number of đồng in thousands`);
      if (it.price !== null && !d.menu.confirmed) fail(`dish "${it.vi}" has a price but menu.confirmed is false: confirm the menu first`);
      if (it.unit !== undefined && it.unit !== 'kg' && it.unit !== 'ly') fail(`dish "${it.vi}": unit can only be "kg" or "ly" (a glass), or left out for a plate`);
      if (!Array.isArray(it.ways) || !it.ways.every((w) => d.menu.ways.includes(w))) fail(`dish "${it.vi}": every way must be one of menu.ways`);
      if (it.ways.length ? !it.ways.includes(it.top) : it.top !== null) fail(`dish "${it.vi}": top must be one of its ways (null when it has none)`);
    }
  }
  const names = allItems(d).map((i) => i.vi);
  if (!Array.isArray(d.mustTry) || d.mustTry.length > 4 || !d.mustTry.every((n) => names.includes(n))) fail('mustTry must list up to 4 dish names from the menu');
}
validate(data);

// the colours: data/theme.json is the kit's theme (light and dark); the build turns it into CSS custom properties.
// The header is Nâu Đêm at every hour, because the logo lies on it: it takes the dark set by day too.
const vars = (o) => Object.entries(o).map(([k, v]) => `--${k.replace(/_/g, '-')}:${v}`).join(';');
const themeCss = `/* from data/theme.json (the design kit's theme) */\n:root{${vars(theme.light)}}\n[data-theme=dark],.site-header{${vars(theme.dark)}}\n`;

await rm(dist, { recursive: true, force: true });
await mkdir(path.join(dist, 'assets', 'art'), { recursive: true });
await mkdir(path.join(dist, 'en'), { recursive: true });

const used = new Set();
const pages = [];
for (const p of PAGE_LIST) {
  const html = layout(data, { ...p, title: p.title(data), description: p.description(data) }, p.render(data));
  pages.push([p.file, html]);
}
const nf = layout(data, { key: 'notfound', lang: 'vi', file: '404.html', title: `${S.vi.notFoundTitle} · ${data.site.name}`, description: S.vi.notFoundBody, notFound: true }, notFound(data));
pages.push(['404.html', nf]);
for (const [file, html] of pages) {
  await writeFile(path.join(dist, file), html);
  for (const m of html.matchAll(/assets\/art\/([a-z0-9-]+\.svg)/g)) used.add(m[1]);
}

// assets: only the drawings a page or the stylesheet uses (the link check refuses orphans)
const css = await readFile(path.join(root, 'src', 'css', 'main.css'), 'utf8');
for (const m of css.matchAll(/url\("art\/([a-z0-9-]+\.svg)"\)/g)) used.add(m[1]);
// the fonts: every woff2 the stylesheet names (self-hosted, font-src 'self')
await mkdir(path.join(dist, 'assets', 'fonts'), { recursive: true });
for (const m of css.matchAll(/url\("fonts\/([a-z0-9-]+\.woff2)"\)/g)) await cp(path.join(root, 'src', 'fonts', m[1]), path.join(dist, 'assets', 'fonts', m[1]));
for (const f of await readdir(path.join(root, 'src', 'art'))) if (used.has(f)) await cp(path.join(root, 'src', 'art', f), path.join(dist, 'assets', 'art', f));
await writeFile(path.join(dist, 'assets', 'main.css'), themeCss + css);
for (const f of ['theme.js', 'site.js']) await cp(path.join(root, 'src', 'js', f), path.join(dist, 'assets', f));
for (const f of await readdir(path.join(root, 'src', 'static'))) {
  await cp(path.join(root, 'src', 'static', f), f === 'og.png' ? path.join(dist, 'assets', f) : path.join(dist, f));
}
await writeFile(path.join(dist, '.nojekyll'), '');
// the web app manifest (icons for "add to home screen"; relative paths so it works under any basePath)
await writeFile(
  path.join(dist, 'site.webmanifest'),
  JSON.stringify({ name: data.site.name, short_name: data.site.name, start_url: './', display: 'browser', background_color: theme.light.surface, theme_color: data.site.themeColor, icons: [{ src: 'apple-touch-icon.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }] }, null, 2) + '\n',
);

// sitemap + robots (absolute URLs come from site.baseUrl)
const base = data.site.baseUrl;
const urls = PAGE_LIST.map((p) => base + p.file.replace(/(^|\/)index\.html$/, '$1'));
await writeFile(
  path.join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`,
);
await writeFile(path.join(dist, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${base}sitemap.xml\n`);

console.log(`Built ${pages.length} pages into ${path.relative(root, dist) || '.'}/`);
