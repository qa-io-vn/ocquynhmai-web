import { readFileSync } from 'node:fs';
import { posix } from 'node:path';

// Small helpers shared by all page templates. Everything that comes from data/site.json goes through esc().

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** JSON that is safe to place inside a <script type="application/json"> or ld+json block. */
export const safeJson = (o) =>
  JSON.stringify(o).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026').replace(/\u2028|\u2029/g, '');

/** The pages with their file in each language; the ones with nav: true stand in the header, in this order. */
export const PAGES = [
  { key: 'home', vi: 'index.html', en: 'en/index.html', nav: true },
  { key: 'menu', vi: 'thuc-don.html', en: 'en/menu.html', nav: true },
  { key: 'about', vi: 've-quan.html', en: 'en/about.html', nav: true },
  { key: 'find', vi: 'tim-quan.html', en: 'en/find-us.html', nav: true },
  { key: 'info', vi: 'thong-tin.html', en: 'en/information.html', nav: false },
];
export const LANGS = ['vi', 'en'];
export const otherLang = (lang) => (lang === 'vi' ? 'en' : 'vi');

/** From a page in `fromLang`, the relative path to the site root ("" or "../"). */
export const rootOf = (fromLang) => (fromLang === 'en' ? '../' : '');
/** Relative link from a page in `fromLang` to page `key` in `toLang` (default: the same language). */
export const href = (key, fromLang, toLang = fromLang) => posix.relative(fromLang === 'en' ? 'en' : '.', PAGES.find((p) => p.key === key)[toLang]);
/** Relative path from a page in `lang` to a file under dist/assets/. */
export const asset = (lang, file) => `${rootOf(lang)}assets/${file}`;
/** The published address of a page. */
export const pageUrl = (data, key, lang) => data.site.baseUrl + PAGES.find((p) => p.key === key)[lang].replace(/(^|\/)index\.html$/, '$1');

// ---- drawings and icons ----------------------------------------------------------------------------

const read = new Map();
const svgFile = (rel) => {
  if (!read.has(rel)) read.set(rel, readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8'));
  return read.get(rel);
};
/** An <img> of a drawing at `width` px wide, height from the drawing's own proportions. alt="" marks decoration. */
export function art(lang, file, width, { alt = '', cls = '', lazy = false } = {}) {
  const tag = /<svg[^>]*>/.exec(svgFile(`art/${file}`))[0];
  const [w, h] = ['width', 'height'].map((k) => Number(new RegExp(`\\s${k}="([\\d.]+)"`).exec(tag)?.[1]));
  if (!w || !h) throw new Error(`src/art/${file} needs width and height on its <svg>`);
  return `<img${cls ? ` class="${cls}"` : ''} src="${asset(lang, `art/${file}`)}" width="${width}" height="${Math.round((width * h) / w)}" alt="${esc(alt)}"${lazy ? ' loading="lazy"' : ''}>`;
}
/** The drawing of a dish, or nothing while it has none ("art": null). */
export const dishArt = (lang, it, width, opts) => (it.art ? art(lang, `mon-${it.art}.svg`, width, opts) : '');
/** An icon in the colour of the text around it. */
export const icon = (id) => `<svg class="bt" viewBox="0 0 64 64" aria-hidden="true"><path fill="currentColor" d="${/ d="([^"]+)"/.exec(svgFile(`icons/${id}.svg`))[1]}"/></svg>`;

// ---- facts -----------------------------------------------------------------------------------------

/**
 * A design place-holder such as [ĐỊA CHỈ THẬT] or [SĐT]: capitals, digits and spaces in square brackets.
 * Such a value counts as "not given yet", exactly like null: the page leaves the block out.
 */
export const PLACEHOLDER = /\[[\p{Lu}\d][\p{Lu}\d\s.…]*\]/u;
/** True when a value is set and holds no place-holder: null, undefined, '', '   ' and "[SĐT]" are all "not given". */
export const filled = (v) => v !== null && v !== undefined && typeof v !== 'object' && String(v).trim() !== '' && !PLACEHOLDER.test(String(v));

/** 95000 -> "95.000đ"; null -> null (the template then leaves the price out). */
export const formatPrice = (p) => (Number.isInteger(p) ? `${p.toLocaleString('de-DE')}đ` : null);
/** "2027-01-10" -> "10/01/2027", as dates are written in Viet Nam. */
export const formatDate = (iso) => iso.split('-').reverse().join('/');

/** A Vietnamese phone number as typed by the shop ("0912 345 678", "+84 912 345 678"), or null. */
export const PHONE_RE = /^(\+84|0)[0-9 .]{8,13}$/;
export const phoneDigits = (phone) => (filled(phone) && PHONE_RE.test(phone.trim()) ? phone.replace(/[ .]/g, '') : null);

/** A link that calls the shop: its number, or other words. The spaces in it never break. */
export const callLink = (phone, label = phone) => `<a href="tel:${phoneDigits(phone)}">${esc(label).replaceAll(' ', '&nbsp;')}</a>`;

/** The directions link: the shop's own Google Maps link, else a Maps search for the address, else null (no button). */
export function mapsUrl(contact) {
  if (filled(contact.mapsLink)) return contact.mapsLink;
  if (filled(contact.address)) return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(contact.address)}`;
  return null;
}

/** "Ốc hương" -> "mon-oc-huong": the dish's anchor on the menu page. */
export const dishId = (it) => `mon-${it.vi.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
/** Every dish of the menu, flat. */
export const allItems = (data) => data.menu.categories.flatMap((c) => c.items);
/** A text with "|" where the design breaks the line (the brand book's own way of writing it): as lines, or as one line. */
export const linesOf = (s) => s.split('|');
export const oneLine = (s) => s.replaceAll('|', ' ');

/** Which facts are known; a block of the page is shown only when its facts are (never a "coming soon" tag). */
export function known(data) {
  const c = data.contact;
  return {
    address: filled(c.address),
    phone: phoneDigits(c.phone) !== null,
    zalo: filled(c.zaloOa),
    facebook: filled(c.facebook),
    messenger: filled(c.messenger),
    parking: filled(c.parking),
    legalName: filled(c.legalName),
    // the hours say when the shop IS open: they stay off the page until the opening day is known
    hours: data.opening.date !== null && data.hours.rows.length > 0,
    story: !!(data.story && filled(data.story.vi)),
    menu: data.menu.confirmed === true && allItems(data).length > 0,
    mustTry: data.menu.confirmed === true && data.mustTry.length > 0,
    ordering: data.ordering.live === true,
  };
}
