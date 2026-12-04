import { posix } from 'node:path';

// Small helpers shared by all page templates. Everything that comes from data/site.json goes through esc().

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** JSON that is safe to place inside a <script type="application/json"> or ld+json block. */
export const safeJson = (o) =>
  JSON.stringify(o).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026').replace(/\u2028|\u2029/g, '');

/** The pages, in nav order, with their file in each language. */
export const PAGES = [
  { key: 'home', vi: 'index.html', en: 'en/index.html' },
  { key: 'menu', vi: 'thuc-don.html', en: 'en/menu.html' },
  { key: 'about', vi: 've-quan.html', en: 'en/about.html' },
  { key: 'find', vi: 'tim-quan.html', en: 'en/find-us.html' },
];
export const LANGS = ['vi', 'en'];

/** From a page in `fromLang`, the relative path to the site root ("" or "../"). */
export const rootOf = (fromLang) => (fromLang === 'en' ? '../' : '');
/** Relative link from a page in `fromLang` to page `key` in `toLang` (default: the same language). */
export const href = (key, fromLang, toLang = fromLang) => posix.relative(fromLang === 'en' ? 'en' : '.', PAGES.find((p) => p.key === key)[toLang]);
/** Relative path from a page in `lang` to a file under dist/assets/. */
export const asset = (lang, file) => `${rootOf(lang)}assets/${file}`;

/**
 * A design place-holder such as [ĐỊA CHỈ THẬT] or [SĐT]: capitals, digits and spaces in square brackets.
 * Such a value counts as "not given yet", exactly like null: the page leaves the block out.
 */
export const PLACEHOLDER = /\[[\p{Lu}\d][\p{Lu}\d\s.…]*\]/u;
/** True when a value is set and holds no place-holder: null, undefined, '', '   ' and "[SĐT]" are all "not given". */
export const filled = (v) => v !== null && v !== undefined && typeof v !== 'object' && String(v).trim() !== '' && !PLACEHOLDER.test(String(v));

/** 95000 -> "95.000đ"; null -> null (the template then leaves the price out). */
export const formatPrice = (p) => (Number.isInteger(p) ? `${p.toLocaleString('de-DE')}đ` : null);

/** A Vietnamese phone number as typed by the shop ("0912 345 678", "+84 912 345 678"), or null. */
export const PHONE_RE = /^(\+84|0)[0-9 .]{8,13}$/;
export const phoneDigits = (phone) => (filled(phone) && PHONE_RE.test(phone.trim()) ? phone.replace(/[ .]/g, '') : null);

/** The directions link: the shop's own Google Maps link, else a Maps search for the address, else null (no button). */
export function mapsUrl(contact) {
  if (filled(contact.mapsLink)) return contact.mapsLink;
  if (filled(contact.address)) return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(contact.address)}`;
  return null;
}

/** "Ốc hương" -> "oc-huong": the dish's anchor on the menu page (accents and đ folded, like the dish search). */
export const fold = (str) => String(str).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
export const dishId = (it) => `mon-${fold(it.vi).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;

/** Every dish of the menu, flat. */
export const allItems = (data) => data.menu.categories.flatMap((c) => c.items);

/** Is table-QR ordering live? Off unless data/site.json says "ordering": { "live": true }. */
export const orderingLive = (data) => data.ordering?.live === true;

/** Which facts are known; a block of the page is shown only when its facts are (never a "coming soon" tag). */
export function known(data) {
  const c = data.contact;
  return {
    address: filled(c.address),
    maps: mapsUrl(c) !== null,
    phone: phoneDigits(c.phone) !== null,
    zalo: filled(c.zaloOa),
    facebook: filled(c.facebook),
    messenger: filled(c.messenger),
    parking: filled(c.parking),
    legalName: filled(c.legalName),
    hours: data.hours.rows.length > 0,
    holidays: !!(data.hours.holidays && filled(data.hours.holidays.vi)),
    story: !!(data.story && filled(data.story.vi)),
    menu: data.menu.confirmed === true && allItems(data).length > 0,
    mustTry: data.menu.confirmed === true && data.mustTry.length > 0,
    ordering: orderingLive(data),
  };
}
