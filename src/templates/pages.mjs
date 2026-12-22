// The four pages (each in Vietnamese and English) and the 404. A block whose facts are not in data/site.json yet is
// left out completely, never tagged "đang cập nhật"; where a whole page would otherwise be empty, one calm line says
// the shop will post it soon. The dish list needs menu.confirmed, table-QR ordering needs ordering.live.
import { esc, safeJson, PAGES, href, allItems, formatPrice, phoneDigits, mapsUrl, known, filled, dishId } from './lib.mjs';
import { art } from './layout.mjs';
import { S } from './strings.mjs';

// ---- shared pieces -------------------------------------------------------------------------------

const ext = (url, label) => `<a href="${esc(url)}" rel="noopener" target="_blank">${esc(label)}</a>`;
/** A { vi, en } text in `lang`, '' when it is not given. */
const pair = (v, lang) => (v && filled(v[lang]) ? v[lang] : v && filled(v.vi) ? v.vi : '');

/** The cooking styles of a dish; the favourite carries the Vàng Đèn dot (and words for screen readers). */
function chips(lang, it) {
  if (!it.ways?.length) return '';
  return `<ul class="chips" aria-label="${S[lang].waysLabel}">${it.ways
    .map((w) => (w === it.top ? `<li class="top">${esc(w)}<span class="sr-only"> (${S[lang].topWay})</span></li>` : `<li>${esc(w)}</li>`))
    .join('')}</ul>`;
}

/** A price if the shop has given it, else nothing at all. */
function price(lang, it, { per = false } = {}) {
  const t = S[lang];
  const p = formatPrice(it.price);
  if (!p) return '';
  const unit = it.unit === 'kg' ? t.perKg : it.unit === 'ly' ? t.perGlass : t.perPlate;
  return `<p class="price">${p}${it.unit || per ? ` <small>${unit}</small>` : ''}</p>`;
}

/** The menu's one-line note ("Giá tham khảo…"), or nothing. */
const menuNote = (data, lang, cls = 'menu-note') => {
  const s = pair(data.menu.note, lang);
  return s ? `<p class="${cls}">${esc(s)}</p>` : '';
};

/** The opening hours as a table (only called when the shop has given them). */
function hoursTable(data, lang) {
  const t = S[lang];
  const body = data.hours.rows.map((r) => `<tr><th scope="row">${esc(r[lang])}</th><td>${esc(r.open)} – ${esc(r.close)}</td></tr>`).join('');
  const hol = known(data).holidays ? `<tr class="hol"><td colspan="2"><b>${t.holidays}:</b> ${esc(pair(data.hours.holidays, lang))}</td></tr>` : '';
  return `<table class="hours"><caption class="sr-only">${t.hoursTitle}</caption><tbody>${body}${hol}</tbody></table>`;
}

/** The hours for the "open now" line (site.js reads it); only when the shop has given them. */
const hoursData = (data) => (data.hours.rows.length ? `<script type="application/json" id="hours-data">${safeJson(data.hours.rows.map(({ days, open, close }) => ({ days, open, close })))}</script>` : '');
const hoursStatus = (lang) => `<p class="open" data-hours-status data-open-until="${S[lang].openUntil}" data-closed-opens="${S[lang].closedOpensAt}" hidden><span class="dot" aria-hidden="true"></span><span data-text></span></p>`;

/** The drawn map with the Google Maps link on it (only when there is a map link or an address). */
function mapBox(data, lang, cls = '') {
  const t = S[lang];
  return `<div class="map${cls ? ` ${cls}` : ''}">${art(lang, 'ban-do-ve.svg', 600, { alt: t.mapAlt, lazy: true })}<a class="lbl" href="${esc(mapsUrl(data.contact))}" rel="noopener" target="_blank">${t.mapsButton}</a></div>`;
}

/** The cream signboard (the logo with its dish line) and the generic cooking styles: what an empty page shows beside its calm line. */
const signBoard = (data, lang) =>
  `<div class="sign-box">${art(lang, 'logo-dong-mon.svg', 360, { alt: `${data.site.name}, ${data.kicker[lang]}` })}<ul class="ways-strip" aria-label="${S[lang].waysLabel}">${data.menu.ways
    .slice(0, 5)
    .map((w) => `<li>${esc(w)}</li>`)
    .join('')}</ul></div>`;

const phoneLink = (data) => `<a href="tel:${phoneDigits(data.contact.phone)}">${esc(data.contact.phone)}</a>`;
const urlText = (url) => url.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '');
/** A link that shows its own address; it may break after each "/" (a browser would otherwise cut it inside a word). */
const urlLink = (url) => `<a href="${esc(url)}" rel="noopener" target="_blank">${esc(urlText(url)).replaceAll('/', '/<wbr>')}</a>`;

// ---- pages ----------------------------------------------------------------------------------------

/** A drawing with one version for the day theme and one for the evening (the stylesheet shows the one that fits). */
const dayNight = (lang, day, night, width, opts = {}) =>
  art(lang, day, width, { ...opts, cls: `${opts.cls ? `${opts.cls} ` : ''}l-day` }) + art(lang, night, width, { ...opts, cls: `${opts.cls ? `${opts.cls} ` : ''}l-night` });

/** The tagline with its first word ("Ốc") in the hero's highlight colour, as in the kit's hero. */
const heroTitle = (s) => {
  const m = /^(\S+?)([,\s].*)$/u.exec(s);
  return m && m[1] === 'Ốc' ? `<em>${esc(m[1])}</em>${esc(m[2])}` : esc(s);
};

function home(data, lang) {
  const t = S[lang];
  const k = known(data);
  const c = data.contact;
  const items = allItems(data);
  const maps = mapsUrl(c);
  const cta = [
    k.menu ? `<a class="btn light" href="${href('menu', lang)}">${t.seeMenu}</a>` : `<a class="btn light" href="${href('about', lang)}">${t.aboutCta}</a>`,
    maps ? `<a class="btn line" href="${esc(maps)}" rel="noopener" target="_blank">${t.directions}<span class="sr-only"> (Google Maps)</span></a>` : '',
  ].join('');
  const hero = `<section class="hero" aria-labelledby="hero-title"><div class="wrap">
  <div class="hero-text">
    <p class="kick">${esc(data.kicker[lang])}</p>
    <h1 id="hero-title">${heroTitle(data.tagline[lang])}</h1>
    <p class="lead">${t.heroBody}${k.ordering ? ` ${t.heroOrder}` : ''}</p>
    <div class="cta">${cta}</div>
    ${k.hours ? hoursStatus(lang) : ''}
  </div>
  <div class="art">
    ${dayNight(lang, 'oc-nen-cam.svg', 'oc-nen-toi.svg', 420, { cls: 'snail', alt: t.snailAlt })}
    <ul class="ways-strip" aria-label="${t.waysLabel}">${data.menu.ways.slice(0, 5).map((w) => `<li>${esc(w)}</li>`).join('')}</ul>
  </div>
</div></section>
${hoursData(data)}`;

  const must = data.mustTry.map((n) => items.find((i) => i.vi === n));
  const sig = k.mustTry
    ? `<section class="s" aria-labelledby="sig-title"><div class="wrap">
  <h2 id="sig-title">${t.sigTitle}</h2>
  <p class="sub">${t.sigSub}</p>
  <ul class="sig">${must
    .map(
      (it) => `<li class="dish">${art(lang, `dia-${it.art}.svg`, 128, { cls: 'plate', lazy: true })}<h3>${esc(lang === 'vi' ? it.vi : it.en)}</h3><p class="en" lang="${lang === 'vi' ? 'en' : 'vi'}">${esc(lang === 'vi' ? it.en : it.vi)}</p>${chips(lang, it)}${price(lang, it)}</li>`,
    )
    .join('')}</ul>
  ${menuNote(data, lang, 'menu-note sig-note')}
</div></section>`
    : '';

  const qr = k.ordering
    ? `<section class="s qr" id="goi-mon" aria-labelledby="qr-title"><div class="wrap">
  <div>
    <h2 id="qr-title">${t.qrTitle}</h2>
    <p class="sub">${t.qrSub}</p>
    <ol class="steps">${t.qrSteps.map(([a, b], i) => `<li><span class="n" aria-hidden="true">${i + 1}</span><span>${a}<small>${b}</small></span></li>`).join('')}</ol>
    <p class="note">${t.qrNote}</p>
  </div>
  <figure class="tent-fig">
    <div class="tent" role="img" aria-label="${esc(t.tentAlt)}">
      ${art(lang, 'logo-ngang-nen-toi.svg', 220, { lazy: true })}
      <p class="tb">${t.tentTable}<b>07</b></p>
      <div class="q">${art(lang, 'qr-mau.svg', 170, { lazy: true })}</div>
      <p class="scan">${t.tentScan}</p>
    </div>
    <figcaption>${t.tentCaption}</figcaption>
  </figure>
</div></section>`
    : '';

  // hours + address card, the map, and one small card per contact the shop has given
  const card = [];
  if (k.hours) card.push(`<h3>${t.hoursTitle}</h3>${hoursTable(data, lang)}`);
  if (k.address) card.push(`<p class="addr">${t.address}: ${esc(c.address)}</p>`);
  const info = card.length || maps ? `<div class="info${card.length && maps ? '' : ' one'}">${card.length ? `<div class="card">${card.join('')}</div>` : ''}${maps ? mapBox(data, lang) : ''}</div>` : '';
  const contacts = [
    k.phone ? [t.call, phoneLink(data)] : null,
    k.zalo ? [t.zalo, urlLink(c.zaloOa)] : null,
    k.facebook ? [t.facebook, urlLink(c.facebook)] : null,
    k.zalo ? [t.groups, t.groupsZalo] : null,
  ].filter(Boolean);
  const contactList = contacts.length ? `<ul class="contact contact-${contacts.length}">${contacts.map(([a, b]) => `<li class="card"><span class="k">${a}</span><span class="v">${b}</span></li>`).join('')}</ul>` : '';
  const visit =
    info || contactList
      ? `<section class="s" aria-labelledby="visit-title"><div class="wrap">
  <h2 id="visit-title">${t.visitTitle}</h2>
  ${info}
  ${contactList}
</div></section>`
      : '';
  return [hero, sig, qr, visit].filter(Boolean).join('\n');
}

function menu(data, lang) {
  const t = S[lang];
  const name = (o) => esc(lang === 'vi' ? o.vi : o.en);
  const other = (o) => esc(lang === 'vi' ? o.en : o.vi);
  const olang = lang === 'vi' ? 'en' : 'vi';
  if (!known(data).menu) {
    return `<div class="wrap">
  <div class="page-h"><h1>${t.menuTitle}</h1></div>
  <div class="soon-box"><div class="soon">${art(lang, 'dia-oc.svg', 96)}<p>${t.menuSoon}</p></div>${signBoard(data, lang)}</div>
</div>`;
  }
  const cats = data.menu.categories.filter((c) => c.items.length);
  return `<div class="wrap">
  <div class="page-h"><h1>${t.menuTitle}</h1><p>${t.menuIntro}</p>${menuNote(data, lang)}</div>
  <div class="menu-l">
    <nav class="side" aria-label="${t.categoriesLabel}"><ul>${cats.map((c) => `<li><a href="#${esc(c.id)}">${name(c)}</a></li>`).join('')}</ul></nav>
    <div>
      <p class="legend"><b>${t.waysLabel}:</b> ${data.menu.ways.map(esc).join(' · ')}. ${t.waysNote}</p>
      ${cats
        .map(
          (c) => `<section class="cat" id="${esc(c.id)}" aria-labelledby="${esc(c.id)}-h">
        <h2 id="${esc(c.id)}-h">${name(c)} <span class="en" lang="${olang}">${other(c)}</span></h2>
        <ul class="rows">${c.items
          .map(
            (it) =>
              `<li class="row" id="${dishId(it)}">${art(lang, `dia-${it.art}.svg`, 64, { cls: 'plate', lazy: true })}<div><h3>${name(it)}</h3><p class="en" lang="${olang}">${other(it)}</p>${chips(lang, it)}</div>${price(lang, it, { per: true })}</li>`,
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
  const k = known(data);
  const story = k.story
    ? pair(data.story, lang)
        .split(/\n\s*\n/)
        .map((p) => `<p>${esc(p.trim())}</p>`)
        .join('')
    : '';
  const values = k.ordering ? [t.values[0], t.valueOrder, t.values[1]] : t.values;
  return `<div class="wrap">
  <div class="about">
    <div class="about-logo">${art(lang, 'oc-khung.svg', 300, { alt: t.snailAlt })}</div>
    <div><h1>${t.aboutTitle}</h1><p>${t.aboutBody}</p>${story}</div>
  </div>
  <ul class="vals vals-${values.length}">${values.map(([a, h, p]) => `<li class="card">${art(lang, `dia-${a}.svg`, 72, { cls: 'plate', lazy: true })}<h2>${h}</h2><p>${p}</p></li>`).join('')}</ul>
</div>`;
}

function find(data, lang) {
  const t = S[lang];
  const k = known(data);
  const c = data.contact;
  const rows = [];
  if (k.address) rows.push(`<div><dt>${t.address}</dt><dd>${esc(c.address)}</dd></div>`);
  if (k.hours) rows.push(`<div><dt>${t.hoursTitle}</dt><dd>${data.hours.rows.map((r) => `${esc(r[lang])}: <span class="t">${esc(r.open)} – ${esc(r.close)}</span>`).join('<br>')}</dd></div>`);
  if (k.phone) rows.push(`<div><dt>${t.phone}</dt><dd>${phoneLink(data)}</dd></div>`);
  if (k.parking) rows.push(`<div><dt>${t.parking}</dt><dd>${esc(c.parking)}</dd></div>`);
  const maps = mapsUrl(c);
  const buttons = [
    maps ? `<a class="btn inv" href="${esc(maps)}" rel="noopener" target="_blank">${t.mapsButton}</a>` : '',
    k.phone ? `<a class="btn line" href="tel:${phoneDigits(c.phone)}">${t.call}</a>` : '',
    k.zalo ? `<a class="btn line" href="${esc(c.zaloOa)}" rel="noopener" target="_blank">${t.zalo}</a>` : '',
  ].filter(Boolean);
  if (!rows.length && !buttons.length) {
    return `<div class="wrap">
  <div class="page-h"><h1>${t.findTitle}</h1></div>
  <div class="soon-box"><div class="soon">${art(lang, 'bieu-tuong.svg', 96)}<div><p>${t.findSoon}</p>${k.menu ? `<a class="soon-link" href="${href('menu', lang)}">${t.seeMenu}</a>` : ''}</div></div>${signBoard(data, lang)}</div>
</div>`;
  }
  return `<div class="wrap">
  <div class="page-h"><h1>${t.findTitle}</h1>${k.address ? `<p>${t.findSub}</p>` : ''}</div>
  <div class="find${maps ? '' : ' sign'}">
    ${maps ? mapBox(data, lang, 'big') : ''}
    <div class="card">
      ${k.hours ? hoursStatus(lang) : ''}${rows.length ? `<dl>${rows.join('')}</dl>` : ''}${k.address ? '' : `<p class="find-note">${t.addressSoon}</p>`}
      ${buttons.length ? `<div class="btns">${buttons.join('')}</div>` : ''}
    </div>
    ${maps ? '' : signBoard(data, lang)}
  </div>
</div>
${k.hours ? hoursData(data) : ''}`;
}

const RENDER = { home, menu, about, find };

/** The page's title: the home title names table-QR ordering only once it is live. */
export const title = (data, key, lang) => (key === 'home' && known(data).ordering ? S[lang].titleHomeOrdering : S[lang].titles[key]);

/** The page's meta description and og:description, chosen from the data at build time: never a pending word. */
export function description(data, key, lang) {
  const t = S[lang];
  const k = known(data);
  if (key === 'home') return k.ordering ? t.descriptionHomeOrdering : t.descriptions.home;
  if (key === 'menu') return k.menu ? t.descriptions.menu : t.descriptionMenuSoon;
  if (key === 'find') {
    const parts = ['address', 'hours', 'phone', 'parking'].filter((p) => k[p]).map((p) => t.findParts[p]);
    if (!parts.length) return t.findDescriptionSoon;
    const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} ${t.and} ${parts.at(-1)}` : parts[0];
    return t.findDescription(list);
  }
  return t.descriptions[key];
}

/** Every page in both languages: { key, lang, file, title, description(data), render(data) }. */
export const PAGE_LIST = PAGES.flatMap((p) =>
  ['vi', 'en'].map((lang) => ({
    key: p.key,
    lang,
    file: p[lang],
    title: (data) => title(data, p.key, lang),
    description: (data) => description(data, p.key, lang),
    render: (data) => RENDER[p.key](data, lang),
  })),
);

/** 404.html: Vietnamese first with the English line under it; links resolve from <base href="site.basePath">. */
export function notFound(data) {
  const vi = S.vi;
  const en = S.en;
  return `<div class="wrap nf">
  ${dayNight('vi', 'oc.svg', 'oc-nen-toi.svg', 200)}
  <h1>${vi.notFoundTitle}</h1>
  <p>${vi.notFoundBody}</p>
  <p class="en" lang="en">${en.notFoundTitle}. ${en.notFoundBody}</p>
  <div class="cta"><a class="btn inv" href="index.html">${vi.notFoundHome}</a><a class="btn line" href="thuc-don.html">${vi.seeMenu}</a><a class="btn line" href="en/index.html" lang="en" hreflang="en">English</a></div>
</div>`;
}
