import { esc, safeJson, PAGES, href, allItems, formatPrice, phoneDigits, mapsUrl, pending, fact } from './lib.mjs';
import { art } from './layout.mjs';
import { S } from './strings.mjs';

// ---- shared pieces -------------------------------------------------------------------------------

/** The cooking styles of a dish; the favourite carries the Vỏ chanh dot (and words for screen readers). */
function chips(lang, it) {
  if (!it.ways?.length) return '';
  return `<ul class="chips" aria-label="${S[lang].waysLabel}">${it.ways
    .map((w) => (w === it.top ? `<li class="top">${esc(w)}<span class="sr-only"> (${S[lang].topWay})</span></li>` : `<li>${esc(w)}</li>`))
    .join('')}</ul>`;
}

/** A price if the shop has confirmed it, else the marked place-holder. Never a made-up number. */
function price(data, lang, it, { per = false } = {}) {
  const t = S[lang];
  const p = formatPrice(it.price);
  const unit = it.unit === 'kg' ? t.perKg : t.perPlate;
  if (!p) return `<p class="price is-pending">${t.priceLabel}: ${pending(data, lang)}</p>`;
  return `<p class="price">${p}${it.unit === 'kg' || per ? ` <small>${unit}</small>` : ''}</p>`;
}

/** The opening hours as a table, or the place-holder. */
function hoursTable(data, lang) {
  const t = S[lang];
  const rows = data.hours.rows;
  if (!rows.length) return `<p class="hours-pending">${t.hoursTitle}: ${pending(data, lang)}</p>`;
  const body = rows.map((r) => `<tr><th scope="row">${esc(r[lang])}</th><td>${esc(r.open)} – ${esc(r.close)}</td></tr>`).join('');
  const hol = data.hours.holidays ? `<tr><th scope="row">${t.holidays}</th><td>${esc(data.hours.holidays[lang])}</td></tr>` : '';
  return `<table class="hours"><caption class="sr-only">${t.hoursTitle}</caption><tbody>${body}${hol}</tbody></table>`;
}

/** The hours for the "open now" line (site.js reads it); only when the shop has given them. */
const hoursData = (data) => (data.hours.rows.length ? `<script type="application/json" id="hours-data">${safeJson(data.hours.rows.map(({ days, open, close }) => ({ days, open, close })))}</script>` : '');

function mapBox(data, lang, cls = '') {
  const t = S[lang];
  const maps = mapsUrl(data.contact);
  const label = maps ? `<a class="lbl" href="${esc(maps)}" rel="noopener" target="_blank">${t.mapsButton}</a>` : `<span class="lbl">${t.mapLabel}</span>`;
  return `<div class="map${cls ? ` ${cls}` : ''}">${art(lang, 'ban-do-ve.svg', 600, { alt: t.mapAlt, lazy: true })}${label}</div>`;
}

const phoneLink = (data, lang, cls = '') => {
  const d = phoneDigits(data.contact.phone);
  return d ? `<a${cls ? ` class="${cls}"` : ''} href="tel:${d}">${esc(data.contact.phone)}</a>` : pending(data, lang);
};
const extLink = (data, lang, url) => (url ? `<a href="${esc(url)}" rel="noopener" target="_blank">${esc(url.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, ''))}</a>` : pending(data, lang));

// ---- pages ----------------------------------------------------------------------------------------

function home(data, lang) {
  const t = S[lang];
  const items = allItems(data);
  const must = data.mustTry.map((n) => items.find((i) => i.vi === n));
  const status = data.hours.rows.length
    ? `<p class="open" data-hours-status data-open-until="${t.openUntil}" data-closed-opens="${t.closedOpensAt}" hidden><span class="dot" aria-hidden="true"></span><span data-text></span></p>`
    : `<p class="open is-pending"><span class="dot" aria-hidden="true"></span>${t.hoursPending}: ${pending(data, lang)}</p>`;
  return `<section class="hero" aria-labelledby="hero-title"><div class="wrap">
  <div class="hero-text">
    <p class="kick">${esc(data.kicker[lang])}</p>
    <h1 id="hero-title">${esc(data.tagline[lang])}</h1>
    <p class="lead">${t.heroBody}</p>
    <div class="cta"><a class="btn light" href="${href('menu', lang)}">${t.seeMenu}</a>${
      mapsUrl(data.contact)
        ? `<a class="btn line" href="${esc(mapsUrl(data.contact))}" rel="noopener" target="_blank">${t.directions}<span class="sr-only"> (Google Maps)</span></a>`
        : `<a class="btn line" href="${href('find', lang)}">${t.directions}</a>`
    }</div>
    ${status}
  </div>
  <div class="art">
    ${art(lang, 'dau-hieu-neon.svg', 230, { cls: 'neon' })}
    ${art(lang, 'bien-hieu-dong-phu.svg', 440, { cls: 'sign', alt: `${data.site.name}, ${data.kicker[lang]}` })}
    <ul class="ways-strip" aria-label="${t.waysLabel}">${data.menu.ways.slice(0, 5).map((w) => `<li>${esc(w)}</li>`).join('')}</ul>
  </div>
</div></section>
${hoursData(data)}
<section class="s" aria-labelledby="sig-title"><div class="wrap">
  <h2 id="sig-title">${t.sigTitle}</h2>
  <p class="sub">${data.menu.confirmed ? t.sigSub : t.sigSubPending}</p>
  <ul class="sig">${must
    .map(
      (it) => `<li class="dish">${art(lang, `dia-${it.art}.svg`, 110, { cls: 'plate', lazy: true })}<h3>${esc(lang === 'vi' ? it.vi : it.en)}</h3><p class="en" lang="${lang === 'vi' ? 'en' : 'vi'}">${esc(lang === 'vi' ? it.en : it.vi)}</p>${chips(lang, it)}${price(data, lang, it)}</li>`,
    )
    .join('')}</ul>
</div></section>
<section class="s qr" id="goi-mon" aria-labelledby="qr-title"><div class="wrap">
  <div>
    <h2 id="qr-title">${t.qrTitle}</h2>
    <p class="sub">${t.qrSub}</p>
    <ol class="steps">${t.qrSteps.map(([a, b], i) => `<li><span class="n" aria-hidden="true">${i + 1}</span><span>${a}<small>${b}</small></span></li>`).join('')}</ol>
    <p class="note">${t.qrNote}</p>
  </div>
  <figure class="tent-fig">
    <div class="tent" role="img" aria-label="${esc(t.tentAlt)}">
      ${art(lang, 'bien-hieu.svg', 250, { lazy: true })}
      <p class="tb">${t.tentTable}<b>07</b></p>
      <div class="q">${art(lang, 'qr-mau.svg', 170, { lazy: true })}</div>
      <p class="scan">${t.tentScan}</p>
    </div>
    <figcaption>${t.tentCaption}</figcaption>
  </figure>
</div></section>
<section class="s" aria-labelledby="hours-title"><div class="wrap">
  <div class="info">
    <div class="card">
      <h2 id="hours-title">${t.hoursTitle}</h2>
      ${hoursTable(data, lang)}
      <p class="addr">${t.address}: ${fact(data, lang, data.contact.address)}</p>
    </div>
    ${mapBox(data, lang)}
  </div>
  <ul class="contact">
    <li class="card"><span class="k">${t.call}</span><span class="v">${phoneLink(data, lang)}</span></li>
    <li class="card"><span class="k">${t.zalo}</span><span class="v">${extLink(data, lang, data.contact.zaloOa)}</span></li>
    <li class="card"><span class="k">${t.facebook}</span><span class="v">${extLink(data, lang, data.contact.facebook)}</span></li>
    <li class="card"><span class="k">${t.groups}</span><span class="v">${data.contact.zaloOa ? t.groupsZalo : pending(data, lang)}</span></li>
  </ul>
</div></section>`;
}

function menu(data, lang) {
  const t = S[lang];
  const name = (o) => esc(lang === 'vi' ? o.vi : o.en);
  const other = (o) => esc(lang === 'vi' ? o.en : o.vi);
  const olang = lang === 'vi' ? 'en' : 'vi';
  return `<div class="wrap">
  <div class="page-h"><h1>${t.menuTitle}</h1><p>${t.menuIntro}</p></div>
  ${data.menu.confirmed ? '' : `<p class="draft" role="note">${t.menuDraft}</p>`}
  <div class="menu-l">
    <nav class="side" aria-label="${t.categoriesLabel}"><ul>${data.menu.categories.map((c) => `<li><a href="#${esc(c.id)}">${name(c)}</a></li>`).join('')}</ul></nav>
    <div>
      <p class="legend"><b>${t.waysLabel}:</b> ${data.menu.ways.map(esc).join(' · ')}. ${t.waysNote}</p>
      ${data.menu.categories
        .map(
          (c) => `<section class="cat" id="${esc(c.id)}" aria-labelledby="${esc(c.id)}-h">
        <h2 id="${esc(c.id)}-h">${name(c)} <span class="en" lang="${olang}">${other(c)}</span></h2>
        <ul class="rows">${c.items
          .map(
            (it) =>
              `<li class="row">${art(lang, `dia-${it.art}.svg`, 52, { cls: 'plate', lazy: true })}<div><h3>${name(it)}</h3><p class="en" lang="${olang}">${other(it)}</p>${chips(lang, it)}</div>${price(data, lang, it, { per: true })}</li>`,
          )
          .join('')}</ul>
      </section>`,
        )
        .join('\n')}
    </div>
  </div>
</div>`;
}

function about(data, lang) {
  const t = S[lang];
  const story = data.story ? `<p>${esc(data.story[lang])}</p>` : `<p>${t.storyLabel}: ${pending(data, lang)}</p>`;
  return `<div class="wrap">
  <div class="about">
    <div class="about-logo">${art(lang, 'logo-dung.svg', 300, { alt: t.logoAlt })}</div>
    <div><h1>${t.aboutTitle}</h1><p>${t.aboutBody}</p>${story}</div>
  </div>
  <ul class="vals">${t.values.map(([a, h, p]) => `<li class="card">${art(lang, `dia-${a}.svg`, 72, { cls: 'plate', lazy: true })}<h2>${h}</h2><p>${p}</p></li>`).join('')}</ul>
</div>`;
}

function find(data, lang) {
  const t = S[lang];
  const c = data.contact;
  const hours = data.hours.rows.length ? data.hours.rows.map((r) => `${esc(r[lang])}: ${esc(r.open)} – ${esc(r.close)}`).join('<br>') : pending(data, lang);
  const maps = mapsUrl(c);
  const phone = phoneDigits(c.phone);
  const buttons = [
    maps ? `<a class="btn inv" href="${esc(maps)}" rel="noopener" target="_blank">${t.mapsButton}</a>` : '',
    phone ? `<a class="btn line" href="tel:${phone}">${t.call}</a>` : '',
  ].join('');
  return `<div class="wrap">
  <div class="page-h"><h1>${t.findTitle}</h1><p>${t.findSub}</p></div>
  <div class="find">
    ${mapBox(data, lang, 'big')}
    <div class="card">
      <dl>
        <div><dt>${t.address}</dt><dd>${fact(data, lang, c.address)}</dd></div>
        <div><dt>${t.hoursTitle}</dt><dd>${hours}</dd></div>
        <div><dt>${t.phone}</dt><dd>${phoneLink(data, lang)}</dd></div>
        <div><dt>${t.parking}</dt><dd>${fact(data, lang, c.parking)}</dd></div>
      </dl>
      ${buttons ? `<div class="btns">${buttons}</div>` : `<p class="note">${t.findPendingNote}</p>`}
    </div>
  </div>
</div>`;
}

const RENDER = { home, menu, about, find };

/** Which pages' search and share snippets still wait on a fact (they say so until it is filled in). */
const STILL_PENDING = {
  menu: (data) => !data.menu.confirmed,
  find: (data) => !data.contact.address || !phoneDigits(data.contact.phone) || !data.hours.rows.length,
};

/** The page's meta description and og:description, chosen from the data at build time. */
export const description = (data, key, lang) => (STILL_PENDING[key]?.(data) ? S[lang].descriptionsPending[key] : S[lang].descriptions[key]);

/** Every page in both languages: { key, lang, file, title, description(data), render(data) }. */
export const PAGE_LIST = PAGES.flatMap((p) =>
  ['vi', 'en'].map((lang) => ({
    key: p.key,
    lang,
    file: p[lang],
    title: S[lang].titles[p.key],
    description: (data) => description(data, p.key, lang),
    render: (data) => RENDER[p.key](data, lang),
  })),
);

/** 404.html: Vietnamese first with the English line under it; links resolve from <base href="site.basePath">. */
export function notFound(data) {
  const vi = S.vi;
  const en = S.en;
  return `<div class="wrap nf">
  ${art('vi', 'dau-hieu.svg', 160, { alt: '' })}
  <h1>${vi.notFoundTitle}</h1>
  <p>${vi.notFoundBody}</p>
  <p class="en" lang="en">${en.notFoundTitle}. ${en.notFoundBody}</p>
  <div class="cta"><a class="btn inv" href="index.html">${vi.notFoundHome}</a><a class="btn line" href="thuc-don.html">${vi.seeMenu}</a><a class="btn line" href="en/index.html" lang="en" hreflang="en">English</a></div>
</div>`;
}
