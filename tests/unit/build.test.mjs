// The build's data checks and its output, driven through SITE_DATA / DIST_DIR (ISTQB: decision table on the data
// file, equivalence classes and boundaries per field, and the "never a made-up fact" rule on the output).
import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const BASE = JSON.parse(readFileSync(path.join(root, 'data', 'site.json'), 'utf8'));
const clone = () => structuredClone(BASE);
const tmp = mkdtempSync(path.join(tmpdir(), 'oqm-build-'));
let n = 0;

/** Builds with `data`; returns { ok, out, dist }. */
function build(data) {
  const file = path.join(tmp, `site-${++n}.json`);
  const dist = path.join(tmp, `dist-${n}`);
  writeFileSync(file, JSON.stringify(data));
  try {
    const out = execFileSync(process.execPath, ['scripts/build.mjs'], { cwd: root, env: { ...process.env, SITE_DATA: file, DIST_DIR: dist }, stdio: 'pipe' }).toString();
    return { ok: true, out, dist };
  } catch (e) {
    return { ok: false, out: e.stderr.toString(), dist };
  }
}
const refuses = (data, pattern) => {
  const r = build(data);
  assert.equal(r.ok, false, 'the build should refuse this data');
  assert.match(r.out, pattern);
};
const page = (dist, f) => readFileSync(path.join(dist, f), 'utf8');
/** Every .html file under dist (relative paths). */
const htmlFiles = (dist) => readdirSync(dist, { recursive: true }).map(String).filter((f) => f.endsWith('.html'));
/** The page's <meta name="description"> and og:description, which search and share previews show. */
const metas = (html) => [/<meta name="description" content="([^"]*)">/.exec(html)?.[1], /<meta property="og:description" content="([^"]*)">/.exec(html)?.[1]];

/** A fully filled, synthetic shop (none of these facts is real). */
function filled() {
  const d = clone();
  d.contact = {
    address: 'Số 1 Đường Mẫu, Phường Thử',
    mapsLink: 'https://maps.app.goo.gl/mau123',
    phone: '0900 000 000',
    zaloOa: 'https://zalo.me/0000000000',
    facebook: 'https://facebook.com/trang-mau',
    parking: 'Trước cửa quán',
    legalName: 'Hộ kinh doanh Mẫu',
  };
  d.hours.rows = [
    { days: [1, 2, 3, 4], vi: 'Thứ Hai – Thứ Năm', en: 'Mon – Thu', open: '16:00', close: '23:30' },
    { days: [5, 6, 0], vi: 'Thứ Sáu – Chủ Nhật', en: 'Fri – Sun', open: '16:00', close: '01:00' },
  ];
  d.hours.holidays = { vi: 'Báo trên Zalo OA', en: 'Posted on Zalo OA' };
  d.story = { vi: 'Câu chuyện mẫu.', en: 'A sample story.' };
  d.menu.confirmed = true;
  d.menu.categories[0].items[0].price = 95000;
  d.menu.categories[2].items[0].price = 180000;
  return d;
}
/** filled() with a price on every dish: no fact left pending anywhere. */
function complete() {
  const d = filled();
  for (const c of d.menu.categories) for (const it of c.items) it.price ??= 50000;
  return d;
}

describe('the committed data/site.json (every fact still pending)', () => {
  let r;
  before(() => {
    r = build(clone());
  });
  test('builds 9 pages', () => {
    assert.equal(r.ok, true, r.out);
    assert.match(r.out, /Built 9 pages/);
    for (const f of ['index.html', 'thuc-don.html', 've-quan.html', 'tim-quan.html', 'en/index.html', 'en/menu.html', 'en/about.html', 'en/find-us.html', '404.html']) assert.ok(existsSync(path.join(r.dist, f)), f);
  });
  test('no page shows a price, a phone link or a map link while the facts are pending', () => {
    for (const f of ['index.html', 'thuc-don.html', 'tim-quan.html', 'en/index.html', 'en/menu.html']) {
      const html = page(r.dist, f);
      assert.doesNotMatch(html, /\d{1,3}(\.\d{3})+đ/, `${f}: a price`);
      assert.doesNotMatch(html, /href="tel:/, `${f}: a phone link`);
      assert.doesNotMatch(html, /google\.com\/maps|maps\.app\.goo\.gl/, `${f}: a map link`);
      assert.match(html, /class="pending"/, `${f}: the marked place-holder`);
    }
  });
  test('the menu page carries the draft notice', () => {
    assert.match(page(r.dist, 'thuc-don.html'), /class="draft"[^>]*>Thực đơn và giá đang cập nhật/);
    assert.match(page(r.dist, 'en/menu.html'), /class="draft"[^>]*>Menu and prices are coming soon/);
  });
  test('the structured data says only what is known: a Restaurant with no address, phone, hours or menu', () => {
    const ld = JSON.parse(/<script type="application\/ld\+json">([^<]+)<\/script>/.exec(page(r.dist, 'index.html'))[1]);
    assert.equal(ld['@type'], 'Restaurant');
    assert.equal(ld.name, 'Ốc Quỳnh Mai');
    for (const k of ['address', 'telephone', 'openingHoursSpecification', 'hasMenu', 'hasMap', 'priceRange']) assert.equal(ld[k], undefined, k);
  });
  test('the home page explains table-QR ordering and has no order button or ordering address', () => {
    const html = page(r.dist, 'index.html');
    assert.match(html, /Quét mã QR trên bàn/);
    assert.match(html, /Website không nhận đơn/);
    assert.doesNotMatch(html, /Đặt món|Gọi món ngay|order\.|\/order|zalo\.me/i);
  });
  test('no hours script block while hours are pending (the "open now" line stays the place-holder)', () => {
    assert.doesNotMatch(page(r.dist, 'index.html'), /id="hours-data"/);
  });
  test('the must-try subtitle and the menu and find-us previews say the facts are pending', () => {
    assert.match(page(r.dist, 'index.html'), /class="sub">[^<]*Giá đang cập nhật/);
    assert.match(page(r.dist, 'en/index.html'), /class="sub">[^<]*Prices are coming soon/);
    for (const [f, re] of [
      ['thuc-don.html', /Giá đang cập nhật\.$/],
      ['en/menu.html', /Prices coming soon\.$/],
      ['tim-quan.html', /Thông tin đang cập nhật\.$/],
      ['en/find-us.html', /Details coming soon\.$/],
    ]) {
      for (const m of metas(page(r.dist, f))) assert.match(m, re, f);
    }
  });
});

describe('pending copy follows the data (decision table: menu.confirmed; address, hours, phone)', () => {
  const sub = (dist, f) => /<p class="sub">([^<]*)<\/p>/.exec(page(dist, f))[1];
  test('menu confirmed, prices set: the must-try subtitle and the menu previews drop the pending clause', () => {
    const r = build(complete());
    assert.equal(r.ok, true, r.out);
    assert.equal(sub(r.dist, 'index.html'), 'Những đĩa quán muốn bạn thử trước.');
    assert.equal(sub(r.dist, 'en/index.html'), 'The plates we want you to try first.');
    for (const f of ['thuc-don.html', 'en/menu.html']) for (const m of metas(page(r.dist, f))) assert.doesNotMatch(m, /cập nhật|coming soon/i, f);
  });
  test('menu not confirmed, every other fact set: the menu copy stays pending, the find-us previews do not', () => {
    const d = complete();
    d.menu.confirmed = false;
    for (const c of d.menu.categories) for (const it of c.items) it.price = null;
    const r = build(d);
    assert.equal(r.ok, true, r.out);
    assert.match(sub(r.dist, 'index.html'), /Giá đang cập nhật/);
    for (const m of metas(page(r.dist, 'en/menu.html'))) assert.match(m, /Prices coming soon\.$/);
    for (const m of metas(page(r.dist, 'tim-quan.html'))) assert.doesNotMatch(m, /cập nhật/);
    for (const m of metas(page(r.dist, 'en/find-us.html'))) assert.doesNotMatch(m, /coming soon/i);
  });
  for (const field of ['address', 'phone', 'hours']) {
    test(`only ${field} missing: the find-us previews stay pending`, () => {
      const d = complete();
      if (field === 'hours') d.hours.rows = [];
      else d.contact[field] = null;
      const r = build(d);
      assert.equal(r.ok, true, r.out);
      for (const m of metas(page(r.dist, 'tim-quan.html'))) assert.match(m, /Thông tin đang cập nhật\.$/, field);
      for (const m of metas(page(r.dist, 'en/find-us.html'))) assert.match(m, /Details coming soon\.$/, field);
    });
  }
});

describe('a filled data file (synthetic facts)', () => {
  let r;
  before(() => {
    r = build(filled());
  });
  test('builds', () => assert.equal(r.ok, true, r.out));
  test('prices are formatted in đồng; a dish by the kg says so', () => {
    const html = page(r.dist, 'thuc-don.html');
    assert.match(html, /95\.000đ/);
    assert.match(html, /180\.000đ <small>\/ kg<\/small>/);
    assert.doesNotMatch(html, /class="draft"/);
  });
  test('phone, maps, Zalo and Facebook become links; the find page gets its buttons', () => {
    const html = page(r.dist, 'tim-quan.html');
    assert.match(html, /href="tel:0900000000"/);
    assert.match(html, /href="https:\/\/maps\.app\.goo\.gl\/mau123" rel="noopener" target="_blank">Chỉ đường Google Maps/);
    assert.doesNotMatch(html, /Nút chỉ đường và gọi quán sẽ hiện/);
    const home = page(r.dist, 'index.html');
    assert.match(home, /href="https:\/\/zalo\.me\/0000000000"/);
    assert.match(home, /Nhắn Zalo trước/);
  });
  test('the hours appear as a table and as data for the "open now" line', () => {
    const home = page(r.dist, 'index.html');
    assert.match(home, /<th scope="row">Thứ Hai – Thứ Năm<\/th><td>16:00 – 23:30<\/td>/);
    assert.match(home, /id="hours-data">\[\{"days":\[1,2,3,4\],"open":"16:00","close":"23:30"\}/);
  });
  test('the structured data gains address, phone, map, hours and menu', () => {
    const ld = JSON.parse(/<script type="application\/ld\+json">([^<]+)<\/script>/.exec(page(r.dist, 'en/index.html'))[1]);
    assert.equal(ld.address.streetAddress, 'Số 1 Đường Mẫu, Phường Thử');
    assert.equal(ld.telephone, '0900000000');
    assert.equal(ld.openingHoursSpecification.length, 2);
    assert.deepEqual(ld.openingHoursSpecification[1].dayOfWeek, ['https://schema.org/Friday', 'https://schema.org/Saturday', 'https://schema.org/Sunday']);
    assert.equal(ld.hasMenu, 'https://qa-io-vn.github.io/ocquynhmai-web/en/menu.html');
  });
  test('with every fact set, no page says anything is pending, meta tags included', () => {
    const rr = build(complete());
    assert.equal(rr.ok, true, rr.out);
    const files = htmlFiles(rr.dist);
    assert.equal(files.length, 9);
    for (const f of files) {
      const html = page(rr.dist, f);
      assert.doesNotMatch(html, /đang cập nhật|coming soon/i, f);
      assert.doesNotMatch(html, /class="(pending|draft)"|is-pending/, f);
    }
  });
  test('text from the data file is escaped (a "<script>" in a fact stays text)', () => {
    const d = filled();
    d.contact.parking = '<script>alert(1)</script>';
    d.contact.address = '"><img src=x onerror=alert(1)>';
    const rr = build(d);
    assert.equal(rr.ok, true, rr.out);
    const html = page(rr.dist, 'tim-quan.html');
    assert.doesNotMatch(html, /<script>alert/);
    assert.doesNotMatch(html, /<img src=x/);
    assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
    // inside the JSON-LD block too
    assert.doesNotMatch(page(rr.dist, 'index.html').split('application/ld+json')[1].split('</script>')[0], /<img/);
  });
});

describe('the build refuses data that would show a wrong or made-up fact (decision table)', () => {
  const cases = [
    ['a price while the menu is not confirmed', (d) => (d.menu.categories[0].items[0].price = 95000), /menu\.confirmed is false/],
    ['a price that is not whole thousands', (d) => ((d.menu.confirmed = true), (d.menu.categories[0].items[0].price = 95500)), /whole number of đồng/],
    ['a price of 0', (d) => ((d.menu.confirmed = true), (d.menu.categories[0].items[0].price = 0)), /whole number of đồng/],
    ['a price as text', (d) => ((d.menu.confirmed = true), (d.menu.categories[0].items[0].price = '95k')), /whole number of đồng/],
    ['an unknown unit', (d) => (d.menu.categories[0].items[0].unit = 'con'), /unit can only be "kg"/],
    ['a way not in menu.ways', (d) => (d.menu.categories[0].items[0].ways = ['Chiên giòn']), /one of menu\.ways/],
    ['a favourite that is not one of its ways', (d) => (d.menu.categories[0].items[0].top = 'Luộc'), /top must be one of its ways/],
    ['a dish with no way but a favourite', (d) => (d.menu.categories[3].items[0].top = 'Luộc'), /top must be one of its ways/],
    ['a must-try dish missing from the menu', (d) => (d.mustTry = ['Tôm hùm']), /mustTry/],
    ['five must-try dishes', (d) => (d.mustTry = ['Ốc hương', 'Ốc len', 'Ốc mỡ', 'Nghêu', 'Ghẹ']), /mustTry/],
    ['two categories with one id', (d) => (d.menu.categories[1].id = 'oc'), /used twice/],
    ['a category id with capitals', (d) => (d.menu.categories[0].id = 'Oc'), /needs an id/],
    ['a phone that is not a number', (d) => (d.contact.phone = 'gọi quán'), /contact\.phone/],
    ['a phone too short (7 digits after 0)', (d) => (d.contact.phone = '0123456'), /contact\.phone/],
    ['a map link that is not Google Maps', (d) => (d.contact.mapsLink = 'https://example.com/map'), /mapsLink/],
    ['an http map link', (d) => (d.contact.mapsLink = 'http://maps.app.goo.gl/x'), /mapsLink/],
    ['a Zalo link elsewhere', (d) => (d.contact.zaloOa = 'https://zalo.example/x'), /zaloOa/],
    ['a Facebook link elsewhere', (d) => (d.contact.facebook = 'https://fb.example/x'), /facebook/],
    ['an empty address text (use null)', (d) => (d.contact.address = '  '), /contact\.address/],
    ['a missing contact field', (d) => delete d.contact.parking, /contact\.parking must be present/],
    ['hours at 24:00', (d) => (d.hours.rows = [{ days: [1], vi: 'T2', en: 'Mon', open: '16:00', close: '24:00' }]), /HH:MM/],
    ['hours on day 7', (d) => (d.hours.rows = [{ days: [7], vi: 'x', en: 'x', open: '16:00', close: '23:00' }]), /days 0/],
    ['a day in two rows', (d) => (d.hours.rows = [{ days: [1], vi: 'a', en: 'a', open: '16:00', close: '23:00' }, { days: [1, 2], vi: 'b', en: 'b', open: '10:00', close: '12:00' }]), /two rows/],
    ['opening and closing at the same time', (d) => (d.hours.rows = [{ days: [1], vi: 'a', en: 'a', open: '16:00', close: '16:00' }]), /same time/],
    ['an hours row without an English label', (d) => (d.hours.rows = [{ days: [1], vi: 'a', open: '16:00', close: '23:00' }]), /labels/],
    ['a base URL without https', (d) => (d.site.baseUrl = 'http://x.github.io/ocquynhmai-web/'), /baseUrl/],
    ['a base path that does not match the base URL', (d) => (d.site.basePath = '/khac/'), /end with site\.basePath/],
    ['a dark-theme time that is not HH:MM', (d) => (d.site.darkFrom = '5pm'), /darkFrom/],
    ['a tagline without English', (d) => delete d.tagline.en, /tagline/],
  ];
  for (const [name, change, msg] of cases) {
    test(name, () => {
      const d = clone();
      change(d);
      refuses(d, msg);
    });
  }
  test('boundary: phones accepted with 0 and +84, spaces and dots', () => {
    for (const phone of ['0900 000 000', '+84 900 000 000', '0900.000.000', '02400000000']) {
      const d = clone();
      d.contact.phone = phone;
      assert.equal(build(d).ok, true, phone);
    }
  });
  test('boundary: hours 00:00 and 23:59 are accepted, an overnight row is accepted', () => {
    const d = clone();
    d.hours.rows = [{ days: [1], vi: 'a', en: 'a', open: '00:00', close: '23:59' }, { days: [2], vi: 'b', en: 'b', open: '16:00', close: '01:00' }];
    assert.equal(build(d).ok, true);
  });
});
