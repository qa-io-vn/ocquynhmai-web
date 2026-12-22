import { readFileSync } from 'node:fs';
import { esc, safeJson, PAGES, LANGS, href, asset, rootOf, mapsUrl, phoneDigits, filled, known, allItems, formatPrice, dishId } from './lib.mjs';
import { description } from './pages.mjs';
import { S } from './strings.mjs';

/** The width and height written in each drawing in src/art/, so every <img> gets its real proportions. */
const sizeCache = new Map();
export function artSize(file) {
  if (!sizeCache.has(file)) {
    const svg = readFileSync(new URL(`../art/${file}`, import.meta.url), 'utf8');
    const w = Number(/<svg[^>]*\swidth="([\d.]+)"/.exec(svg)?.[1]);
    const h = Number(/<svg[^>]*\sheight="([\d.]+)"/.exec(svg)?.[1]);
    if (!w || !h) throw new Error(`src/art/${file} needs width and height on its <svg>`);
    sizeCache.set(file, { w, h });
  }
  return sizeCache.get(file);
}
/** An <img> of a drawing at `width` px wide, height from the drawing's own proportions. alt="" marks decoration. */
export function art(lang, file, width, { alt = '', cls = '', lazy = false } = {}) {
  const { w, h } = artSize(file);
  return `<img${cls ? ` class="${cls}"` : ''} src="${asset(lang, `art/${file}`)}" width="${width}" height="${Math.round((width * h) / w)}" alt="${esc(alt)}"${lazy ? ' loading="lazy"' : ''}>`;
}

/** The page's Content-Security-Policy: nothing is loaded from outside the site, nothing is sent anywhere. */
export const CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self'",
  "font-src 'self'",
  "manifest-src 'self'",
  "connect-src 'none'",
  "form-action 'none'",
  "base-uri 'self'",
  "object-src 'none'",
].join('; ');

/** schema.org description of the restaurant for crawlers: only what data/site.json already says, never a guess. */
export function restaurantJsonLd(data, lang) {
  const c = data.contact;
  const base = data.site.baseUrl;
  const page = (key) => base + PAGES.find((p) => p.key === key)[lang].replace(/(^|\/)index\.html$/, '$1');
  const out = {
    '@context': 'https://schema.org',
    '@type': 'Restaurant',
    name: data.site.name,
    slogan: data.tagline[lang],
    description: description(data, 'home', lang),
    url: page('home'),
    image: base + data.site.ogImage,
    logo: base + 'assets/art/bieu-tuong.svg',
    servesCuisine: lang === 'vi' ? ['Ốc', 'Hải sản'] : ['Snails', 'Seafood'],
    inLanguage: lang,
  };
  if (data.menu.confirmed) out.hasMenu = page('menu');
  if (c.address) out.address = { '@type': 'PostalAddress', streetAddress: c.address, addressCountry: 'VN' };
  const phone = phoneDigits(c.phone);
  if (phone) out.telephone = phone;
  const maps = mapsUrl(c);
  if (maps) out.hasMap = maps;
  if (data.hours.rows.length) {
    const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    out.openingHoursSpecification = data.hours.rows.map((r) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: r.days.map((d) => `https://schema.org/${DAY[d]}`),
      opens: r.open,
      closes: r.close,
    }));
  }
  return out;
}

function langSwitch(page, lang) {
  return `<div class="lang" role="group" aria-label="${S[lang].langLabel}">${LANGS.map(
    (l) =>
      `<a href="${href(page.key, lang, l)}" hreflang="${l}" lang="${l}"${l === lang ? ' aria-current="true"' : ''}><span class="sr-only">${S[l].langName}</span><span aria-hidden="true">${l.toUpperCase()}</span></a>`,
  ).join('')}</div>`;
}

/** "Chỉ đường": the shop's map, or nothing at all while there is neither a map link nor an address. */
function directions(data, lang, cls) {
  const maps = mapsUrl(data.contact);
  return maps ? `<a class="${cls}" href="${esc(maps)}" rel="noopener" target="_blank">${S[lang].directions}<span class="sr-only"> (Google Maps)</span></a>` : '';
}

/** The dish search: a button in the header and a panel; site.js fills the results from the #dish-index data. */
function search(data, lang) {
  if (!known(data).menu) return '';
  const t = S[lang].search;
  return `<button class="search-btn" type="button" aria-expanded="false" aria-controls="dish-search" data-open="${t.open}" data-close="${t.close}"><span class="sr-only">${t.open}</span><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg></button>`;
}
function searchPanel(data, page, lang) {
  if (!known(data).menu) return '';
  const t = S[lang].search;
  const menuHref = href('menu', lang);
  const index = allItems(data).map((it) => ({ vi: it.vi, en: it.en, p: formatPrice(it.price), u: it.unit === 'kg' ? S[lang].perKg : it.unit === 'ly' ? S[lang].perGlass : '', h: `${page.key === 'menu' && !page.notFound ? '' : menuHref}#${dishId(it)}`, a: asset(lang, `art/dia-${it.art}.svg`) }));
  return `<div class="search-panel" id="dish-search" role="search" hidden>
  <div class="wrap"><label class="sr-only" for="dish-q">${t.label}</label><input id="dish-q" type="search" autocomplete="off" spellcheck="false" placeholder="${esc(t.placeholder)}" aria-describedby="dish-hint"><p class="hint" id="dish-hint">${t.hint}</p>
  <p class="count" aria-live="polite" data-none="${esc(t.none)}" data-unit="${t.count}"></p><ul class="hits"></ul></div>
</div>
<script type="application/json" id="dish-index">${safeJson(index)}</script>`;
}

/** The floating contact button: only the channels the shop has given; no button at all while there is none. */
function fab(data, lang) {
  const t = S[lang].fab;
  const c = data.contact;
  const k = known(data);
  const phone = phoneDigits(c.phone);
  const maps = mapsUrl(c);
  const ext = (u, label) => `<li><a href="${esc(u)}" rel="noopener" target="_blank">${label}</a></li>`;
  const items = [
    phone ? `<li><a href="tel:${phone}">${t.call}</a></li>` : '',
    k.zalo ? ext(c.zaloOa, t.zalo) : '',
    k.messenger ? ext(c.messenger, t.messenger) : '',
    maps ? ext(maps, t.directions) : '',
  ].filter(Boolean);
  if (!items.length) return '';
  return `<details class="fab"><summary><span class="sr-only">${t.open}</span><svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/><path d="M8 10h8M8 13h5"/></svg></summary><ul aria-label="${t.label}">${items.join('')}</ul></details>`;
}

function header(data, page, lang) {
  const t = S[lang];
  const links = PAGES.map((p) => `<li><a href="${href(p.key, lang)}"${p.key === page.key ? ' aria-current="page"' : ''}>${t.nav[p.key]}</a></li>`).join('');
  return `<header class="site-header">
  <div class="wrap bar">
    <a class="logo" href="${href('home', lang)}">${art(lang, 'logo-ngang.svg', 230, { alt: t.home, cls: 'l-day' })}${art(lang, 'logo-ngang-nen-toi.svg', 230, { alt: t.home, cls: 'l-night' })}</a>
    ${search(data, lang)}
    <button class="menu-btn" type="button" aria-expanded="false" aria-controls="site-nav" data-open="${t.openMenu}" data-close="${t.closeMenu}"><span class="sr-only">${t.openMenu}</span><span class="bars" aria-hidden="true"></span></button>
    <div class="nav-panel" id="site-nav">
      <nav aria-label="${t.navLabel}"><ul>${links}</ul></nav>
      <div class="r">${langSwitch(page.notFound ? { key: 'home' } : page, lang)}${directions(data, lang, 'btn inv')}</div>
    </div>
  </div>
  ${searchPanel(data, page, lang)}
</header>`;
}

function footer(data, page, lang) {
  const t = S[lang];
  const c = data.contact;
  const links = PAGES.map((p) => `<li><a href="${href(p.key, lang)}">${t.nav[p.key]}</a></li>`).join('');
  const phone = phoneDigits(c.phone);
  // the legal line: only the parts the shop has given, nothing at all while none is
  const legal = [
    filled(c.legalName) ? `${t.legalName} ${esc(c.legalName.trim().replace(/^Hộ kinh doanh\s+/i, ''))}` : '',
    filled(c.address) ? `${t.address}: ${esc(c.address)}` : '',
    phone ? `${t.phone}: <a href="tel:${phone}">${esc(c.phone)}</a>` : '',
  ].filter(Boolean);
  return `<footer class="site-footer">
  <div class="wrap foot">
    <div class="foot-brand">${art(lang, 'logo-ngang-nen-toi.svg', 280, { alt: data.site.name, lazy: true })}<p>${esc(data.tagline[lang])}</p></div>
    <ul class="foot-links" aria-label="${t.footerNav}">${links}</ul>
    ${legal.length ? `<p class="legal">${legal.join(' · ')}</p>` : ''}
  </div>
</footer>`;
}

/**
 * The full document. page: { key, file, lang, title, description, notFound }
 * 404.html has a <base> at site.basePath so its relative links work from any depth.
 */
export function layout(data, page, body) {
  const { lang } = page;
  const t = S[lang];
  const base = data.site.baseUrl;
  const url = page.notFound ? base : base + page.file.replace(/(^|\/)index\.html$/, '$1');
  const og = base + data.site.ogImage;
  const alternates = page.notFound
    ? ''
    : LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${base + PAGES.find((p) => p.key === page.key)[l].replace(/(^|\/)index\.html$/, '$1')}">`).join('\n') +
      `\n<link rel="alternate" hreflang="x-default" href="${base + PAGES.find((p) => p.key === page.key).vi.replace(/(^|\/)index\.html$/, '$1')}">`;
  const r = rootOf(lang);
  return `<!DOCTYPE html>
<html lang="${lang}" data-dark-from="${esc(data.site.darkFrom)}" data-dark-to="${esc(data.site.darkTo)}">
<head>
<meta charset="utf-8">
${page.notFound ? `<base href="${esc(data.site.basePath)}">\n` : ''}<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>${esc(page.title)}</title>
<meta name="description" content="${esc(page.description)}">
${page.notFound ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${url}">\n${alternates}`}
<meta name="theme-color" content="${esc(data.site.themeColor)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(data.site.name)}">
<meta property="og:locale" content="${lang === 'vi' ? 'vi_VN' : 'en_GB'}">
<meta property="og:title" content="${esc(page.title)}">
<meta property="og:description" content="${esc(page.description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${og}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(t.logoAlt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${og}">
<link rel="icon" href="${r}favicon.svg" type="image/svg+xml">
<link rel="icon" href="${r}favicon-48.png" sizes="48x48" type="image/png">
<link rel="icon" href="${r}icon-512.png" sizes="512x512" type="image/png">
<link rel="apple-touch-icon" href="${r}apple-touch-icon.png">
<link rel="manifest" href="${r}site.webmanifest">
<link rel="stylesheet" href="${asset(lang, 'main.css')}">
<script src="${asset(lang, 'theme.js')}"></script>
<script src="${asset(lang, 'site.js')}" defer></script>
${page.notFound ? '' : `<script type="application/ld+json">${safeJson(restaurantJsonLd(data, lang))}</script>\n`}</head>
<body class="page-${page.key}">
<a class="skip" href="#main">${t.skip}</a>
${header(data, page, lang)}
<main id="main" tabindex="-1">
${body}
</main>
${footer(data, page, lang)}
${fab(data, lang)}
</body>
</html>
`;
}
