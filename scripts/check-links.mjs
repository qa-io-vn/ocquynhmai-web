// Link checker for the built site (dist/): every internal link, asset, #fragment, CSS url(), sitemap entry, canonical,
// hreflang, Open Graph URL and address of this site in the description for crawlers (JSON-LD) must resolve to a real
// file (and a real id) inside the output folder. External links are
// only checked for shape (https), never fetched. Every file in dist/ must be used by something (no orphans).
// usage: node scripts/check-links.mjs [dist folder]        exit code 1 on any problem
import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PAGES } from '../src/templates/lib.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.resolve(process.argv[2] || path.join(root, 'dist'));
const site = JSON.parse(await readFile(path.join(root, 'data', 'site.json'), 'utf8')).site;

const problems = [];
let checked = 0;
const idCache = new Map();
const referenced = new Set();

const isFile = async (p) => stat(p).then((s) => s.isFile(), () => false);
const rel = (f) => path.relative(dist, f).split(path.sep).join('/');
async function idsOf(file) {
  if (!idCache.has(file)) {
    const html = await readFile(file, 'utf8');
    idCache.set(file, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
  }
  return idCache.get(file);
}

/** The file inside dist a reference points at, or null when it is external (or a tel:/mailto:/data: link). */
function resolveRef(ref, fromFile, baseHref) {
  if (/^(mailto:|tel:|data:)/.test(ref)) return null;
  if (/^https?:\/\//.test(ref)) {
    if (!ref.startsWith(site.baseUrl)) return null;
    const [p, hash] = ref.slice(site.baseUrl.length).split('#');
    return { file: path.join(dist, p === '' || p.endsWith('/') ? `${p}index.html` : p), hash };
  }
  if (ref.startsWith('//')) return null;
  if (ref.startsWith('/')) {
    problems.push(`${rel(fromFile)}: root-absolute reference "${ref}" (breaks under a sub-path)`);
    return null;
  }
  const [pathPart, hash] = ref.split('#');
  const from = baseHref ? path.join(dist, 'x') : fromFile; // <base href="basePath"> makes links resolve from the root
  const file = pathPart === '' ? fromFile : path.resolve(path.dirname(from), pathPart.split('?')[0]);
  return { file, hash };
}

async function check(ref, fromFile, what, baseHref = false) {
  const r = resolveRef(ref, fromFile, baseHref);
  if (!r) {
    if (/^http:\/\//.test(ref)) problems.push(`${rel(fromFile)}: insecure http link "${ref}"`);
    return;
  }
  checked++;
  if (!r.file.startsWith(dist + path.sep)) return problems.push(`${rel(fromFile)}: ${what} "${ref}" escapes the output folder`);
  referenced.add(rel(r.file));
  if (!(await isFile(r.file))) return problems.push(`${rel(fromFile)}: ${what} "${ref}" -> missing file ${rel(r.file)}`);
  if (r.hash && r.file.endsWith('.html') && !(await idsOf(r.file)).has(r.hash)) problems.push(`${rel(fromFile)}: ${what} "${ref}" -> no id "${r.hash}" in ${rel(r.file)}`);
}

const files = (await readdir(dist, { recursive: true })).map((f) => f.split(path.sep).join('/'));
const htmlFiles = files.filter((f) => f.endsWith('.html'));
const wanted = PAGES.length * 2 + 1; // every page in two languages, and the 404
if (htmlFiles.length !== wanted) problems.push(`expected ${wanted} html pages, found ${htmlFiles.length}`);

for (const f of htmlFiles) {
  const file = path.join(dist, f);
  const raw = await readFile(file, 'utf8');
  // 404.html carries <base href="<site.basePath>"> (the one root-absolute URL, so it works from any depth).
  const baseTag = raw.match(/<base href="([^"]*)">/);
  if (baseTag && baseTag[1] !== site.basePath) problems.push(`${f}: <base href> ${baseTag[1]} differs from site.basePath ${site.basePath}`);
  if (baseTag && f !== '404.html') problems.push(`${f}: <base> is only allowed on 404.html`);
  if (!baseTag && f === '404.html') problems.push('404.html needs <base href> so its links work from any depth');
  const html = raw.replace(/<base [^>]*>/, '');
  for (const m of html.matchAll(/\s(href|src)="([^"]*)"/g)) {
    if (m[2] === '') problems.push(`${f}: empty ${m[1]}`);
    else await check(m[2], file, m[1], !!baseTag);
  }
  for (const m of html.matchAll(/<meta[^>]+(?:property="og:(?:url|image)"|name="twitter:image")[^>]+content="([^"]+)"/g)) await check(m[1], file, 'meta');
  // the description for crawlers: every address of this site in it (the page, the menu, the share image, the logo)
  for (const m of html.matchAll(/<script type="application\/ld\+json">([^]*?)<\/script>/g)) {
    let doc = null;
    try {
      doc = JSON.parse(m[1]);
    } catch {
      problems.push(`${f}: the JSON-LD block is not valid JSON`);
    }
    const walk = async (v) => {
      if (typeof v === 'string') {
        if (v.startsWith(site.baseUrl)) await check(v, file, 'JSON-LD');
      } else if (v && typeof v === 'object') for (const x of Object.values(v)) await walk(x);
    };
    await walk(doc);
  }
  for (const m of html.matchAll(/<img\b[^>]*>/g)) {
    if (!/\salt="/.test(m[0])) problems.push(`${f}: <img> without alt: ${m[0].slice(0, 80)}`);
    if (!/\swidth="\d+"/.test(m[0]) || !/\sheight="\d+"/.test(m[0])) problems.push(`${f}: <img> without width/height: ${m[0].slice(0, 80)}`);
  }
  for (const m of html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)) if (!/rel="[^"]*noopener/.test(m[0])) problems.push(`${f}: target=_blank without rel=noopener`);
}

for (const f of files.filter((x) => x.endsWith('.css'))) {
  const file = path.join(dist, f);
  const css = await readFile(file, 'utf8');
  for (const m of css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) await check(m[1], file, 'css url()');
}

for (const f of files.filter((x) => x.endsWith('.js'))) {
  const file = path.join(dist, f);
  for (const m of (await readFile(file, 'utf8')).matchAll(/^import .* from '([^']+)';$/gm)) await check(m[1], file, 'import');
}

const sm = await readFile(path.join(dist, 'sitemap.xml'), 'utf8');
const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
for (const l of locs) await check(l, path.join(dist, 'sitemap.xml'), 'sitemap loc');
if (locs.length !== htmlFiles.length - 1) problems.push(`sitemap lists ${locs.length} urls but there are ${htmlFiles.length - 1} indexable pages`);
const robots = await readFile(path.join(dist, 'robots.txt'), 'utf8');
if (!robots.includes(`Sitemap: ${site.baseUrl}sitemap.xml`)) problems.push('robots.txt does not point at the sitemap');

const wellKnown = new Set(['sitemap.xml', 'robots.txt', '.nojekyll', '404.html', 'CNAME']);
for (const f of files) {
  if (wellKnown.has(f) || !path.extname(f) || f.endsWith('.html')) continue;
  if (!referenced.has(f)) problems.push(`orphan file never referenced: ${f}`);
}

if (problems.length) {
  console.error(`Link check FAILED (${problems.length} problems, ${checked} references checked):`);
  for (const p of problems) console.error(` - ${p}`);
  process.exit(1);
}
console.log(`Link check OK: ${htmlFiles.length} pages, ${checked} references resolved, no orphans.`);
