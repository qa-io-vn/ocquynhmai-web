import { esc, safeJson, PAGES, LANGS, otherLang, href, pageUrl, asset, rootOf, mapsUrl, phoneDigits, known, allItems, formatPrice, dishId, art, icon, oneLine } from './lib.mjs';
import { S } from './strings.mjs';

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
  const k = known(data);
  const base = data.site.baseUrl;
  const out = {
    '@context': 'https://schema.org',
    '@type': 'Restaurant',
    name: data.site.name,
    slogan: oneLine(data.tagline[lang]),
    description: S[lang].descriptions.home,
    url: pageUrl(data, 'home', lang),
    image: base + data.site.ogImage,
    logo: `${base}assets/art/bieu-tuong.svg`,
    servesCuisine: lang === 'vi' ? ['Ốc', 'Hải sản'] : ['Snails', 'Seafood'],
  };
  if (k.menu) out.hasMenu = pageUrl(data, 'menu', lang);
  if (k.address) out.address = { '@type': 'PostalAddress', streetAddress: c.address, addressCountry: 'VN' };
  if (k.phone) out.telephone = phoneDigits(c.phone);
  if (mapsUrl(c)) out.hasMap = mapsUrl(c);
  if (k.hours) {
    const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    out.openingHoursSpecification = data.hours.rows.map((r) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: r.days.map((d) => `https://schema.org/${DAY[d]}`),
      opens: r.open,
      closes: r.close,
      validFrom: data.opening.date,
    }));
  }
  return out;
}

/** An outside link: a new tab that cannot reach back. */
export const ext = (url, label, cls = '') => `<a${cls ? ` class="${cls}"` : ''} href="${esc(url)}" rel="noopener" target="_blank">${label}</a>`;

/** The dish search: site.js fills the results from the #dish-index data. */
function searchPanel(data, page, lang) {
  const t = S[lang].search;
  const menuHref = page.key === 'menu' ? '' : href('menu', lang);
  const index = allItems(data).map((it) => ({
    vi: it.vi,
    en: it.en,
    p: formatPrice(it.price) ?? '',
    u: it.unit ? `/${S[lang].units[it.unit]}` : '',
    h: `${menuHref}#${dishId(it)}`,
    a: it.art ? asset(lang, `art/mon-${it.art}.svg`) : '',
  }));
  return `<div class="search-panel nen-tham" id="dish-search" role="search" hidden>
  <div class="wrap">
    <label class="nhan" for="dish-q">${t.label}</label>
    <input id="dish-q" type="search" autocomplete="off" spellcheck="false" placeholder="${esc(t.placeholder)}" aria-describedby="dish-hint">
    <p class="nho" id="dish-hint">${t.hint}</p>
    <p class="count" aria-live="polite" data-none="${esc(t.none)}" data-unit="${t.count}"></p>
    <ul class="hits"></ul>
  </div>
</div>
<script type="application/json" id="dish-index">${safeJson(index)}</script>`;
}

function header(data, page, lang) {
  const t = S[lang];
  const k = known(data);
  const other = otherLang(lang);
  const twin = page.notFound ? 'home' : page.key;
  const maps = mapsUrl(data.contact);
  const links = PAGES.filter((p) => p.nav).map((p) => `<li><a href="${href(p.key, lang)}"${p.key === page.key ? ' aria-current="page"' : ''}>${t.nav[p.key]}</a></li>`).join('');
  return `<header class="site-header nen-nau">
  <div class="day-den" aria-hidden="true"></div>
  <div class="wrap bar">
    <a class="logo" href="${href('home', lang)}">${art(lang, 'logo.svg', 270, { alt: t.home })}</a>
    <button class="menu-btn vuong" type="button" aria-expanded="false" aria-controls="site-nav" data-open="${t.openMenu}" data-close="${t.closeMenu}"><span class="sr-only">${t.openMenu}</span><svg viewBox="0 0 22 18" width="22" height="18" aria-hidden="true"><path d="M2 2H20M2 9H20M2 16H20"/></svg></button>
    <div class="nav-panel" id="site-nav">
      <nav aria-label="${t.navLabel}"><ul>${links}</ul></nav>
      <div class="tools">
        ${k.menu ? `<button class="search-btn vuong" type="button" aria-expanded="false" aria-controls="dish-search" data-open="${t.search.open}" data-close="${t.search.close}">${icon('tim')}<span class="sr-only">${t.search.open}</span></button>` : ''}
        <a class="lang vuong" href="${href(twin, lang, other)}" hreflang="${other}" lang="${other}"><span aria-hidden="true">${other.toUpperCase()}</span><span class="sr-only">${S[other].langName}</span></a>
        ${maps ? ext(maps, t.directions, 'nut phu') : ''}
      </div>
    </div>
  </div>
  ${k.menu ? searchPanel(data, page, lang) : ''}
</header>`;
}

/** The floating contact button: only the channels the shop has given; no button at all while there is none. */
function fab(data, lang) {
  const t = S[lang];
  const c = data.contact;
  const k = known(data);
  const items = [
    k.phone ? `<a href="tel:${phoneDigits(c.phone)}">${t.call}</a>` : '',
    k.zalo ? ext(c.zaloOa, 'Zalo') : '',
    k.messenger ? ext(c.messenger, 'Messenger') : '',
    mapsUrl(c) ? ext(mapsUrl(c), t.directions) : '',
  ].filter(Boolean);
  if (!items.length) return '';
  return `<details class="fab"><summary><span class="sr-only">${t.contact}</span><svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M4 5h16v11H9l-5 4zM8 9.500h8M8 12.500h5"/></svg></summary><ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul></details>`;
}

function footer(data, page, lang) {
  const t = S[lang];
  const c = data.contact;
  const k = known(data);
  // who runs the shop: one thing on a line, only the parts the shop has given
  const legal = [
    k.legalName ? `${t.legalName} ${esc(c.legalName.trim().replace(/^Hộ kinh doanh\s+/i, ''))}` : '',
    k.address ? esc(c.address) : '',
    k.phone ? `<a href="tel:${phoneDigits(c.phone)}">${esc(c.phone)}</a>` : '',
  ].filter(Boolean);
  const info = page.key === 'info' ? '' : href('info', lang);
  return `<footer class="site-footer nen-nau">
  <div class="wrap foot">
    ${art(lang, 'logo.svg', 270, { cls: 'logo', alt: data.site.name, lazy: true })}
    ${legal.length ? `<ul class="legal">${legal.map((l) => `<li>${l}</li>`).join('')}</ul>` : ''}
    <ul class="foot-links" aria-label="${t.footerNav}"><li><a href="${info}#giu-thong-tin">${t.privacyTitle}</a></li><li><a href="${info}#gop-y">${t.feedbackTitle}</a></li></ul>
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
  const url = page.notFound ? data.site.baseUrl : pageUrl(data, page.key, lang);
  const og = data.site.baseUrl + data.site.ogImage;
  const alternates = page.notFound
    ? ''
    : [...LANGS.map((l) => [l, l]), ['x-default', 'vi']].map(([code, l]) => `<link rel="alternate" hreflang="${code}" href="${pageUrl(data, page.key, l)}">`).join('\n');
  const r = rootOf(lang);
  const font = (f) => `<link rel="preload" href="${asset(lang, `fonts/${f}.woff2`)}" as="font" type="font/woff2" crossorigin>`;
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
${page.notFound ? `<base href="${esc(data.site.basePath)}">\n` : ''}<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>${esc(page.title)}</title>
<meta name="description" content="${esc(page.description)}">
${page.notFound ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${url}">\n${alternates}`}
<meta name="theme-color" content="${esc(data.site.themeColor)}">
<meta name="color-scheme" content="dark">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(data.site.name)}">
<meta property="og:locale" content="${lang === 'vi' ? 'vi_VN' : 'en_GB'}">
<meta property="og:title" content="${esc(page.title)}">
<meta property="og:description" content="${esc(page.description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${og}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(t.ogAlt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${og}">
<link rel="icon" href="${r}favicon.svg" type="image/svg+xml">
<link rel="icon" href="${r}favicon-48.png" sizes="48x48" type="image/png">
<link rel="icon" href="${r}icon-512.png" sizes="512x512" type="image/png">
<link rel="apple-touch-icon" href="${r}apple-touch-icon.png">
<link rel="manifest" href="${r}site.webmanifest">
${font('baloo-2-latin-800-normal')}
${font('baloo-2-vietnamese-800-normal')}
<link rel="stylesheet" href="${asset(lang, 'main.css')}">
<noscript><link rel="stylesheet" href="${asset(lang, 'noscript.css')}"></noscript>
<script type="module" src="${asset(lang, 'site.js')}"></script>
${page.notFound ? '' : `<script type="application/ld+json">${safeJson(restaurantJsonLd(data, lang))}</script>\n`}</head>
<body class="page-${page.key}">
${page.notFound ? '' : `<a class="skip" href="#main">${t.skip}</a>`}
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
