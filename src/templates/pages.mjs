// The pages (each in Vietnamese and English) and the 404, after the home page drawn in the shop's brand book.
// A block whose facts are not in data/site.json yet is left out completely. The dish list needs menu.confirmed,
// ordering at the table needs ordering.live, hours and "open" need opening.date.
import { esc, PAGES, href, allItems, formatPrice, formatDate, phoneDigits, mapsUrl, known, filled, dishId, dishArt, art, icon, linesOf } from './lib.mjs';
import { ext } from './layout.mjs';
import { S } from './strings.mjs';
import { countdown } from '../js/opening.js';

// ---- shared pieces -------------------------------------------------------------------------------

/** The lamp that ends a headline. */
const LAMP = '<i class="den"></i>';
const br = (s) => linesOf(s).map(esc).join('<br>');
/** A headline: the first half quiet, the second orange, the lamp at the end; a question has no lamp. One half only: all orange. */
function headline(tag, text, { cls = '', id = '', split = 1 } = {}) {
  const lines = linesOf(text.replace(/\.$/, '')).map(esc);
  const at = lines.length > split ? split : 0;
  const quiet = at ? `<span class="kem">${lines.slice(0, at).join('<br>')}</span><br>` : '';
  const last = lines.at(-1);
  const end = last.endsWith('?') ? last : last.replace(/\S+$/, (w) => `<span class="lien">${w}${LAMP}</span>`);
  return `<${tag} class="tieu-de${cls ? ` ${cls}` : ''}"${id ? ` id="${id}"` : ''}>${quiet}${[...lines.slice(at, -1), end].join('<br>')}</${tag}>`;
}
const name = (o, lang) => esc(o[lang]);
const other = (o, lang) => `<small lang="${lang === 'vi' ? 'en' : 'vi'}">${esc(o[lang === 'vi' ? 'en' : 'vi'])}</small>`;
const sampleTag = (data, lang) => (data.menu.sample ? `<b class="the-mau">${S[lang].sample}</b>` : '');
const paragraphs = (s) => s.split(/\n\s*\n/).map((p) => `<p>${esc(p.trim())}</p>`).join('');

/** "120.000đ", "150.000đ/kg", or nothing while the dish has no price. */
function price(it, lang, tag = 'b') {
  const p = formatPrice(it.price);
  return p ? `<${tag} class="gia">${p}${it.unit ? `<small>/${S[lang].units[it.unit]}</small>` : ''}</${tag}>` : '';
}
/** The ways a dish can be cooked, always in the order of the board. */
const waysOf = (data, it) => data.menu.ways.filter((w) => it.ways.includes(w.id));
const wayName = (data, id, lang) => esc(data.menu.ways.find((w) => w.id === id)[lang]);

/** What the dots mean. The yellow lamp says one thing on this site: try this. */
const key = (lang) => `<p class="khoa nho"><span><i class="o vang"></i>${S[lang].keyTry}</span><span><i class="o kem"></i>${S[lang].keyCan}</span></p>`;

/** A dish list as rows: a brown tile with the drawing, the name with a small line under it, the price. */
const dishRows = (items, lang, small) =>
  `<ul class="mon-hang mon-hang-${items.length}">${items.map((it) => `<li id="${small.id ? dishId(it) : `thu-${dishId(it)}`}"><span class="o-hinh">${dishArt(lang, it, 74, { lazy: true })}</span><p class="ten">${name(it, lang)}${small.line(it)}</p>${price(it, lang)}</li>`).join('')}</ul>`;

/** "Nên thử": the dishes the shop would like you to try, each with the way to try it. */
function mustTry(data, lang) {
  if (!known(data).mustTry) return '';
  const t = S[lang];
  const items = data.mustTry.map((n) => allItems(data).find((i) => i.vi === n));
  return `<section class="phan nen-kem" aria-labelledby="nen-thu"><div class="wrap">
  ${headline('h2', t.tryTitle, { id: 'nen-thu' })}
  ${dishRows(items, lang, { line: (it) => (it.top ? `<small>${wayName(data, it.top, lang)}</small>` : '') })}
  <p class="nho dong-gia">${t.priceNote} ${sampleTag(data, lang)}</p>
</div></section>`;
}

/** The board of dots: a row is a dish, a column a way to cook. Each name leads to the dish on the menu page. */
function board(data, lang, { corner, caption, lazy = true, to }) {
  const t = S[lang];
  const ways = data.menu.ways;
  const groups = data.menu.categories.map((c) => ({ ...c, items: c.items.filter((it) => it.ways.length) })).filter((c) => c.items.length);
  const head = ways
    .map((w) => {
      // two lines on a wide screen: "Xào" over "bơ tỏi", "Salt-" over "roasted"
      const [, first, rest] = /^([^\s-]+[\s-]?)(.*)$/.exec(w[lang]);
      return `<th scope="col">${icon(w.id)}<span>${esc(first)}${rest ? `<b>${esc(rest)}</b>` : ''}</span></th>`;
    })
    .join('');
  const cell = (it, w) => (w.id === it.top ? `<td><i class="o vang"></i><span class="sr-only">${t.cellTry}</span></td>` : it.ways.includes(w.id) ? `<td><i class="o kem"></i><span class="sr-only">${t.cellCan}</span></td>` : '<td><i class="o"></i></td>');
  const row = (it) =>
    `<tr><th scope="row" class="ten"><a href="${to}#${dishId(it)}">${data.mustTry.includes(it.vi) ? `<i class="den sang"></i><span class="sr-only">${t.keyTry}: </span>` : ''}${dishArt(lang, it, 68, { lazy })}<span class="chu">${name(it, lang)}${lang === 'en' ? other(it, lang) : ''}</span> ${price(it, lang)}</a></th>${ways.map((w) => cell(it, w)).join('')}</tr>`;
  return `<table class="bang-dom"><caption class="sr-only">${caption}</caption><colgroup><col class="c-ten"><col span="${ways.length}"></colgroup>
<thead><tr><td class="goc">${corner}</td>${head}</tr></thead>
${groups.map((g) => `<tbody><tr class="nhom"><th scope="rowgroup" colspan="${ways.length + 1}">${name(g, lang)}</th></tr>\n${g.items.map(row).join('\n')}</tbody>`).join('\n')}
</table>`;
}

/** The opening hours as a table. */
function hoursTable(data, lang) {
  const h = data.hours;
  const rows = h.rows.map((r) => `<tr><th scope="row">${esc(r[lang])}</th><td>${esc(r.open)}–${esc(r.close)}</td></tr>`).join('');
  return `<table class="gio"><caption>${S[lang].hours}</caption><tbody>${rows}</tbody></table>${h.holidays ? `<p class="nho">${S[lang].holidays}: ${esc(h.holidays[lang])}</p>` : ''}`;
}

/** Seven lamps in a row; site.js sets how many burn. */
const lamps = (lang, lit) =>
  `<div class="bay-den" role="img" aria-label="${lit ? S[lang].lampsLit.replace('#', lit) : S[lang].lampsNone}" data-none="${S[lang].lampsNone}" data-lit="${S[lang].lampsLit}">${Array.from({ length: 7 }, (_, i) => `<i${i < lit ? ' class="sang"' : ''}></i>`).join('')}</div>`;

/**
 * "Sắp mở" with the seven lamps while the shop is not open; the hours from the opening day on. With a date both are in
 * the page and site.js shows the right one for the day of the visit; without a date there is only "Sắp mở".
 */
function opening(data, lang, { tag, now, more }) {
  const t = S[lang];
  const k = known(data);
  const { date } = data.opening;
  const { open, lit } = countdown(date, now);
  const before = `<div class="truoc"${open ? ' hidden' : ''}>${headline(tag, t.soonTitle, { cls: 'rat-to' })}<div>${lamps(lang, lit)}<p class="loi-den">${br(t.lampsLine)}</p>${date ? `<p class="nho">${t.openingDate(formatDate(date))}</p>` : ''}${more}</div></div>`;
  if (!date) return `<div class="mo-cua">${before}</div>`;
  const after = `<div class="sau"${open ? '' : ' hidden'}>${headline(tag, t.openTitle, { cls: 'rat-to' })}<div>${k.hours ? hoursTable(data, lang) : `<p class="loi-den">${t.openLine}</p>`}${more}</div></div>`;
  return `<div class="mo-cua" data-opening="${date}">${before}${after}</div>`;
}

/** Three steps with their number on an orange disc, with a picture each when there are pictures. */
const steps = (list, pictures = []) => `<ol class="buoc">${list.map((s, i) => `<li>${pictures[i] ?? ''}<p><b class="so-buoc" aria-hidden="true">${i + 1}</b>${s}</p></li>`).join('')}</ol>`;

const phoneLink = (data) => `<a href="tel:${phoneDigits(data.contact.phone)}">${esc(data.contact.phone)}</a>`;
/** A link that shows its own address; it may break after each "/" (a browser would otherwise cut it inside a word). */
const urlLink = (url) => ext(url, esc(url.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '')).replaceAll('/', '/<wbr>'));
/** The ways to reach the shop that it has given: [label, link]. */
function channels(data, lang) {
  const c = data.contact;
  const k = known(data);
  return [k.phone && [S[lang].phone, phoneLink(data)], k.zalo && ['Zalo', urlLink(c.zaloOa)], k.facebook && ['Facebook', urlLink(c.facebook)], k.messenger && ['Messenger', urlLink(c.messenger)]].filter(Boolean);
}
const factList = (rows) => `<dl class="su-that">${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;

// ---- pages ----------------------------------------------------------------------------------------

function home(data, lang, now) {
  const t = S[lang];
  const k = known(data);
  // the headline turns orange after its colon: first what, then how
  const split = linesOf(data.tagline[lang]).findIndex((l) => l.endsWith(':')) + 1;
  const hero = `<section class="mo-dau nen-nau" aria-labelledby="dau-trang"><div class="wrap">
  <div class="loi-mo">
    ${headline('h1', data.tagline[lang], { id: 'dau-trang', split })}
    <p class="loi">${br(t.heroLead)}</p>
    <a class="nut" href="${href(k.menu ? 'menu' : 'about', lang)}">${k.menu ? t.seeMenu : t.nav.about}</a>
  </div>
  <div class="vo">${art(lang, 'mon-so-diep.svg', 206, { cls: 'so' })}${art(lang, 'mon-oc-huong.svg', 300, { cls: 'oc' })}</div>
</div></section>`;
  const dots = k.menu
    ? `<section class="phan nen-nau bang" aria-labelledby="bang-dom"><div class="wrap">
  ${headline('h2', t.boardTitle, { id: 'bang-dom' })}
  ${key(lang)}
  ${board(data, lang, { corner: `<p class="nho">${br(t.waysPrice(data.menu.ways.length))}</p>`, caption: t.boardName, to: href('menu', lang) })}
</div></section>`
    : '';
  const order = k.ordering
    ? `<section class="phan nen-kem" aria-labelledby="goi-mon"><div class="wrap">
  ${headline('h2', t.orderTitle, { id: 'goi-mon' })}
  <p>${t.orderLead}</p>
  ${steps(t.orderSteps)}
  <p class="nho">${t.orderNote}</p>
</div></section>`
    : '';
  const soon = `<section class="phan nen-tham"><div class="wrap">${opening(data, lang, { tag: 'h2', now, more: k.address ? `<p class="nho">${esc(data.contact.address)}</p>` : '' })}</div></section>`;
  return [hero, mustTry(data, lang), dots, order, soon].filter(Boolean).join('\n');
}

function menu(data, lang) {
  const t = S[lang];
  if (!known(data).menu) {
    return `<section class="phan dau nen-nau"><div class="wrap mot-cot">${headline('h1', t.menuTitle)}<p class="loi">${t.menuSoon}</p></div></section>`;
  }
  const cooked = data.menu.categories.map((c) => ({ ...c, items: c.items.filter((it) => it.ways.length) })).filter((c) => c.items.length);
  const plain = data.menu.categories.map((c) => ({ ...c, items: c.items.filter((it) => !it.ways.length) })).filter((c) => c.items.length);
  const ways = (it) => `<ul class="cach" aria-label="${t.waysLabel}">${waysOf(data, it).map((w) => (w.id === it.top ? `<li class="hay">${name(w, lang)}<span class="sr-only"> (${t.cellTry})</span></li>` : `<li>${name(w, lang)}</li>`)).join('')}</ul>`;
  const card = (it) =>
    `<li id="${dishId(it)}">${dishArt(lang, it, 148, { lazy: true })}<h4>${data.mustTry.includes(it.vi) ? `<i class="den sang"></i><span class="sr-only">${t.keyTry}: </span>` : ''}${name(it, lang)}${other(it, lang)}</h4>${price(it, lang)}${ways(it)}</li>`;
  const byWeight = (c) => (c.items.some((it) => it.unit === 'kg') ? `<li class="can">${icon('can')}<p>${t.byWeight}</p></li>` : '');
  return `<section class="phan dau nen-nau bang" aria-labelledby="chon-mon"><div class="wrap">
  <p class="nhan">${t.nav.menu}</p>
  ${headline('h1', t.menuTitle, { id: 'chon-mon' })}
  ${key(lang)}
  ${board(data, lang, { corner: `${sampleTag(data, lang)}<p class="nho">${br(t.waysPrice(data.menu.ways.length))}</p>`, caption: t.boardName, lazy: false, to: '' })}
</div></section>
<section class="phan nen-tham" aria-labelledby="tung-mon"><div class="wrap">
  ${headline('h2', t.dishesTitle, { id: 'tung-mon' })}
  <p class="khoa nho"><span><i class="o vang"></i>${t.keyTry}</span>${sampleTag(data, lang)}</p>
  ${cooked.map((c) => `<section id="${esc(c.id)}" aria-labelledby="${esc(c.id)}-h"><h3 class="tieu-de vua" id="${esc(c.id)}-h">${name(c, lang)}</h3><ul class="sach-hinh">${c.items.map(card).join('')}${byWeight(c)}</ul></section>`).join('\n  ')}
  <p class="nho">${br(t.sameLine)}</p>
</div></section>
<section class="phan nen-kem"><div class="wrap hai-cot">
  ${plain.map((c) => `<div id="${esc(c.id)}">${headline('h2', c[lang])}${dishRows(c.items, lang, { id: true, line: (it) => other(it, lang) })}<p class="nho dong-gia">${t.priceNote} ${sampleTag(data, lang)}</p></div>`).join('\n  ')}
  <div class="di-ung">${icon('di-ung')}<div><h2>${t.allergyTitle}</h2><p>${t.allergy}</p></div></div>
</div></section>`;
}

function about(data, lang) {
  const t = S[lang];
  const k = known(data);
  return `<section class="phan dau nen-nau"><div class="wrap co-xoan">
  <div><p class="nhan">${t.nav.about}</p>
  ${headline('h1', t.aboutTitle)}
  <p class="loi">${t.aboutLead}</p><p class="loi">${t.aboutIdea}</p></div>
  ${art(lang, 'vong-xoan.svg', 300, { cls: 'xoan', alt: t.spiralAlt })}
</div></section>
${k.story ? `<section class="phan nen-tham"><div class="wrap mot-cot loi">${paragraphs(filled(data.story[lang]) ? data.story[lang] : data.story.vi)}</div></section>\n` : ''}<section class="phan nen-kem" aria-labelledby="an-oc"><div class="wrap">
  ${headline('h2', t.eatTitle, { id: 'an-oc', split: 2 })}
  ${steps(t.eatSteps, t.eatAlts.map((alt, i) => art(lang, `kheu-${i + 1}.svg`, 350, { alt, lazy: true })))}
</div></section>
<section class="phan nen-cam" aria-labelledby="luoc-hay-xao"><div class="wrap hai-cot">
  <div>${headline('h2', t.likeTitle, { id: 'luoc-hay-xao', split: 2 })}<p>${t.likeLine}</p></div>
  <ul class="tam-cach">${data.menu.ways.map((w) => `<li>${icon(w.id)}${name(w, lang)}</li>`).join('')}</ul>
</div></section>`;
}

function find(data, lang, now) {
  const t = S[lang];
  const k = known(data);
  const c = data.contact;
  const maps = mapsUrl(c);
  const rows = [k.address && [t.address, esc(c.address)], ...channels(data, lang), k.parking && [t.parking, esc(c.parking)]].filter(Boolean);
  const more = rows.length ? '' : `<p class="nho">${t.findSoon}</p>`;
  const facts = rows.length
    ? `<section class="phan nen-kem" aria-labelledby="duong-toi"><div class="wrap">${headline('h2', t.findFacts, { id: 'duong-toi' })}
  ${factList(rows)}
  ${maps ? ext(maps, `${t.mapsButton}<span class="sr-only"> (Google Maps)</span>`, 'nut') : ''}
</div></section>`
    : mustTry(data, lang);
  return `<section class="phan dau nen-nau"><div class="wrap co-xoan">
  <div><p class="nhan">${t.nav.find}</p>${opening(data, lang, { tag: 'h1', now, more })}</div>
  ${art(lang, 'vong-xoan.svg', 300, { cls: 'xoan', alt: t.spiralAlt })}
</div></section>
${facts}`;
}

function info(data, lang) {
  const t = S[lang];
  const reach = channels(data, lang);
  return `<section class="phan dau nen-nau"><div class="wrap">${headline('h1', t.infoTitle)}</div></section>
<section class="phan nen-kem"><div class="wrap hai-cot chu-dai">
  <div id="giu-thong-tin"><h2 class="tieu-de vua">${t.privacyTitle}</h2>${t.privacy.map((p) => `<p>${p}</p>`).join('')}</div>
  <div id="gop-y"><h2 class="tieu-de vua">${t.feedbackTitle}</h2>${reach.length ? `<p>${t.feedback}</p>${factList(reach)}` : `<p>${t.feedbackSoon}</p>`}</div>
</div></section>`;
}

const RENDER = { home, menu, about, find, info };

/** The page's meta description and og:description, chosen from the data at build time. */
export function description(data, key, lang, now) {
  const t = S[lang];
  const k = known(data);
  const open = countdown(data.opening.date, now).open;
  if (key === 'home') return open ? t.descriptions.home : t.descriptions.homeSoon;
  if (key === 'menu') return k.menu ? t.descriptions.menu : t.descriptions.menuSoon;
  if (key === 'find') {
    const parts = ['address', 'hours', 'phone', 'parking'].filter((p) => k[p]).map((p) => t.findParts[p]);
    if (!parts.length) return t.findDescriptionSoon;
    return t.findDescription(parts.length > 1 ? `${parts.slice(0, -1).join(', ')} ${t.and} ${parts.at(-1)}` : parts[0]);
  }
  return t.descriptions[key];
}

/** Every page in both languages: { key, lang, file, title, description(data, now), render(data, now) }. */
export const PAGE_LIST = PAGES.flatMap((p) =>
  ['vi', 'en'].map((lang) => ({
    key: p.key,
    lang,
    file: p[lang],
    title: S[lang].titles[p.key],
    description: (data, now) => description(data, p.key, lang, now),
    render: (data, now) => RENDER[p.key](data, lang, now),
  })),
);

/** 404.html: Vietnamese first with the English line under it; links resolve from <base href="site.basePath">. */
export function notFound() {
  const vi = S.vi;
  const en = S.en;
  return `<section class="phan dau nen-nau"><div class="wrap co-xoan">
  <div>${headline('h1', vi.notFoundTitle)}
  <p class="loi">${vi.notFoundBody}</p>
  <p class="nut-hang"><a class="nut" href="index.html">${vi.notFoundHome}</a><a class="nut phu" href="thuc-don.html">${vi.seeMenu}</a></p>
  <p class="nho" lang="en">${linesOf(en.notFoundTitle).join(' ')}. ${en.notFoundBody} <a href="en/index.html" hreflang="en">English site</a></p></div>
  ${art('vi', 'vong-xoan.svg', 300, { cls: 'xoan', alt: vi.spiralAlt })}
</div></section>`;
}
