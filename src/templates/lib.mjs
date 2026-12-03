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

/** The marked place-holder for a fact the shop has not given yet: never a made-up value. */
export const pending = (data, lang) => `<span class="pending">${esc(data.pending[lang])}</span>`;
/** A fact if it is known, else the place-holder. */
export const fact = (data, lang, value) => (value === null || value === undefined || value === '' ? pending(data, lang) : esc(value));

/** 95000 -> "95.000đ"; null -> null (the caller shows the place-holder). */
export const formatPrice = (p) => (Number.isInteger(p) ? `${p.toLocaleString('de-DE')}đ` : null);

/** A Vietnamese phone number as typed by the shop ("0912 345 678", "+84 912 345 678"), or null. */
export const PHONE_RE = /^(\+84|0)[0-9 .]{8,13}$/;
export const phoneDigits = (phone) => (typeof phone === 'string' && PHONE_RE.test(phone.trim()) ? phone.replace(/[ .]/g, '') : null);

/** The directions link: the shop's own Google Maps link, else a Maps search for the address, else null. */
export function mapsUrl(contact) {
  if (contact.mapsLink) return contact.mapsLink;
  if (contact.address) return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(contact.address)}`;
  return null;
}

/** Every dish of the menu, flat. */
export const allItems = (data) => data.menu.categories.flatMap((c) => c.items);
