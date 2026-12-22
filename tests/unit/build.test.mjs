// The build's data checks and its output, driven through SITE_DATA / DIST_DIR (ISTQB: decision table on the data
// file, equivalence classes and boundaries per field, and the "never a made-up fact" rule on the output).
import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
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

describe('the committed data/site.json (sample menu confirmed; contact, hours and story still empty)', () => {
  let r;
  before(() => {
    r = build(clone());
  });
  test('builds 9 pages', () => {
    assert.equal(r.ok, true, r.out);
    assert.match(r.out, /Built 9 pages/);
    for (const f of ['index.html', 'thuc-don.html', 've-quan.html', 'tim-quan.html', 'en/index.html', 'en/menu.html', 'en/about.html', 'en/find-us.html', '404.html']) assert.ok(existsSync(path.join(r.dist, f)), f);
  });
  test('no page has a phone link or a map link while those facts are missing', () => {
    for (const f of htmlFiles(r.dist)) {
      const html = page(r.dist, f);
      assert.doesNotMatch(html, /href="tel:/, `${f}: a phone link`);
      assert.doesNotMatch(html, /google\.com\/maps|maps\.app\.goo\.gl/, `${f}: a map link`);
    }
  });
  test('the structured data says only what is known: a Restaurant with its menu and hours, no address, phone or map', () => {
    const ld = JSON.parse(/<script type="application\/ld\+json">([^<]+)<\/script>/.exec(page(r.dist, 'index.html'))[1]);
    assert.equal(ld['@type'], 'Restaurant');
    assert.equal(ld.name, 'Ốc Quỳnh Mai');
    assert.equal(ld.slogan, 'Ốc, sò, nghêu, cua ghẹ – nấu theo cách bạn chọn.');
    assert.deepEqual(ld.openingHoursSpecification, [
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((d) => `https://schema.org/${d}`),
        opens: '16:00',
        closes: '23:30',
      },
    ]);
    for (const k of ['address', 'telephone', 'hasMap', 'priceRange']) assert.equal(ld[k], undefined, k);
  });
  test('no order button or ordering address anywhere', () => {
    for (const f of htmlFiles(r.dist)) assert.doesNotMatch(page(r.dist, f), /Đặt món|order\.[a-z]|\/order|zalo\.me/i, f);
  });
  test('the hours script block carries only days, open and close, on the home and find-us pages only', () => {
    const block = '<script type="application/json" id="hours-data">[{"days":[0,1,2,3,4,5,6],"open":"16:00","close":"23:30"}]</script>';
    for (const f of htmlFiles(r.dist).map((x) => x.replace(/\\/g, '/'))) {
      const html = page(r.dist, f);
      if (['index.html', 'tim-quan.html', 'en/index.html', 'en/find-us.html'].includes(f)) assert.ok(html.includes(block), f);
      else assert.doesNotMatch(html, /id="hours-data"/, f);
    }
  });
  test('the previews (meta description, og:description) say nothing is pending', () => {
    for (const f of htmlFiles(r.dist)) for (const m of metas(page(r.dist, f))) assert.doesNotMatch(m, /cập nhật|coming soon/i, f);
    for (const m of metas(page(r.dist, 'tim-quan.html'))) {
      assert.match(m, /^Tìm Ốc Quỳnh Mai: giờ mở cửa của quán ốc\./);
      assert.doesNotMatch(m, /địa chỉ|đăng sớm/);
    }
    for (const m of metas(page(r.dist, 'thuc-don.html'))) assert.doesNotMatch(m, /đăng sớm/);
  });
});

describe('the previews follow the data (decision table: menu.confirmed, ordering.live; which find-us facts are known)', () => {
  test('menu not confirmed: the menu preview says it will be posted soon', () => {
    const d = complete();
    d.menu.confirmed = false;
    for (const c of d.menu.categories) for (const it of c.items) it.price = null;
    const r = build(d);
    assert.equal(r.ok, true, r.out);
    for (const m of metas(page(r.dist, 'thuc-don.html'))) assert.match(m, /quán sẽ đăng sớm\.$/);
    for (const m of metas(page(r.dist, 'en/menu.html'))) assert.match(m, /posted soon\.$/);
  });
  test('ordering live: the home title and preview name table-QR ordering; not live: they do not', () => {
    const d = complete();
    d.ordering = { live: true };
    const on = build(d);
    assert.equal(on.ok, true, on.out);
    assert.match(page(on.dist, 'index.html'), /<title>Ốc Quỳnh Mai · Quán ốc, gọi món tại bàn bằng QR<\/title>/);
    for (const m of metas(page(on.dist, 'index.html'))) assert.match(m, /quét mã QR trên bàn/);
    d.ordering.live = false;
    const off = build(d);
    assert.doesNotMatch(page(off.dist, 'index.html'), /<title>[^<]*QR/);
    for (const m of metas(page(off.dist, 'en/index.html'))) assert.doesNotMatch(m, /QR|scan/i);
  });
  const cases = [
    ['everything', (d) => d, /địa chỉ, giờ mở cửa, số điện thoại và chỗ gửi xe của quán ốc/],
    ['only the address', (d) => ((d.hours.rows = []), (d.contact.phone = null), (d.contact.parking = null), d), /Tìm Ốc Quỳnh Mai: địa chỉ của quán ốc\./],
    ['no address', (d) => ((d.contact.address = null), (d.contact.mapsLink = null), d), /giờ mở cửa, số điện thoại và chỗ gửi xe/],
    ['only the hours', (d) => ((d.contact = Object.fromEntries(Object.keys(d.contact).map((k) => [k, null]))), d), /^Tìm Ốc Quỳnh Mai: giờ mở cửa của quán ốc\./],
    ['nothing', (d) => ((d.contact = Object.fromEntries(Object.keys(d.contact).map((k) => [k, null]))), (d.hours.rows = []), d), /quán sẽ đăng sớm tại trang này\.$/],
  ];
  for (const [name, change, re] of cases) {
    test(`find-us preview, ${name} known: it names only what the page shows`, () => {
      const r = build(change(complete()));
      assert.equal(r.ok, true, r.out);
      for (const m of metas(page(r.dist, 'tim-quan.html'))) {
        assert.match(m, re, name);
        assert.ok(m.length > 60 && m.length < 200, `${name}: ${m.length}`);
      }
    });
  }
  // the find-us page itself: its calm line names only what is still missing (never "hours soon" beside the hours)
  const none = (d) => ((d.contact = Object.fromEntries(Object.keys(d.contact).map((k) => [k, null]))), d);
  const findCases = [
    ['nothing', (d) => ((d.hours.rows = []), none(d)), { soon: true, note: false, hours: false }],
    ['only the hours', none, { soon: false, note: true, hours: true }],
    ['only the address', (d) => ((d.hours.rows = []), (d.contact.phone = null), (d.contact.parking = null), d), { soon: false, note: false, hours: false }],
    ['everything', (d) => d, { soon: false, note: false, hours: true }],
  ];
  const FIND = [
    ['tim-quan.html', 'Địa chỉ và giờ mở cửa: quán sẽ đăng sớm.', 'Địa chỉ: quán sẽ đăng sớm.', '<dt>Giờ mở cửa</dt>'],
    ['en/find-us.html', 'The address and opening hours will be posted soon.', 'The address will be posted soon.', '<dt>Opening hours</dt>'],
  ];
  for (const [name, change, want] of findCases) {
    test(`find-us page, ${name} known: the "address and hours soon" line ${want.soon ? 'shown' : 'hidden'}, the "address soon" line ${want.note ? 'shown' : 'hidden'}`, () => {
      const r = build(change(complete()));
      assert.equal(r.ok, true, r.out);
      for (const [f, both, addr, hrs] of FIND) {
        const html = page(r.dist, f);
        assert.equal(html.includes(both), want.soon, `${name} ${f}: ${both}`);
        assert.equal(html.includes(`<p class="find-note">${addr}</p>`), want.note, `${name} ${f}: ${addr}`);
        assert.equal(html.includes(hrs), want.hours, `${name} ${f}: hours row`);
      }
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
  test('a drink is priced by the glass, in both languages, never by the plate', () => {
    assert.match(page(r.dist, 'thuc-don.html'), /<h3>Trà đá<\/h3>[^]*?<p class="price">5\.000đ <small>\/ ly<\/small><\/p>/);
    assert.match(page(r.dist, 'en/menu.html'), /<h3>Iced tea<\/h3>[^]*?<p class="price">5\.000đ <small>\/ glass<\/small><\/p>/);
  });
  test('phone, maps, Zalo and Facebook become links; the find page gets its buttons', () => {
    const html = page(r.dist, 'tim-quan.html');
    assert.match(html, /href="tel:0900000000"/);
    assert.match(html, /href="https:\/\/maps\.app\.goo\.gl\/mau123" rel="noopener" target="_blank">Chỉ đường Google Maps/);
    assert.doesNotMatch(html, /Nút chỉ đường và gọi quán sẽ hiện/);
    const home = page(r.dist, 'index.html');
    assert.match(home, /href="https:\/\/zalo\.me\/0000000000"/);
    assert.match(home, /Nhắn Zalo trước/);
    // a contact card shows the address of its link, with a place to break after each slash (never inside a word)
    assert.ok(home.includes('<span class="v"><a href="https://zalo.me/0000000000" rel="noopener" target="_blank">zalo.me/<wbr>0000000000</a></span>'));
    assert.ok(home.includes('<a href="https://facebook.com/trang-mau" rel="noopener" target="_blank">facebook.com/<wbr>trang-mau</a>'));
    // the find page: a time range is one piece that never breaks in two
    assert.match(html, /<dd>[^<]+: <span class="t">16:00 – 23:30<\/span>/);
  });
  test('the hours appear as a table and as data for the "open now" line', () => {
    const home = page(r.dist, 'index.html');
    assert.match(home, /<th scope="row">Thứ Hai – Thứ Năm<\/th><td>16:00 – 23:30<\/td>/);
    assert.match(home, /id="hours-data">\[\{"days":\[1,2,3,4\],"open":"16:00","close":"23:30"\}/);
    // the holiday note: one cell across the table, after the day rows, in both languages
    assert.match(home, /<tr class="hol"><td colspan="2"><b>Ngày lễ:<\/b> Báo trên Zalo OA<\/td><\/tr><\/tbody><\/table>/);
    assert.match(page(r.dist, 'en/index.html'), /<tr class="hol"><td colspan="2"><b>Holidays:<\/b> Posted on Zalo OA<\/td><\/tr><\/tbody><\/table>/);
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
    d.contact.facebook = 'https://facebook.com/a"><img src=x onerror=alert(2)>/b&c';
    d.hours.holidays = { vi: '<b onclick=alert(3)>x</b>', en: '<i>y</i>' };
    const rr = build(d);
    assert.equal(rr.ok, true, rr.out);
    const html = page(rr.dist, 'tim-quan.html');
    assert.doesNotMatch(html, /<script>alert/);
    assert.doesNotMatch(html, /<img src=x/);
    assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
    // inside the JSON-LD block too
    assert.doesNotMatch(page(rr.dist, 'index.html').split('application/ld+json')[1].split('</script>')[0], /<img/);
    // the contact card's link (its text is cut up with <wbr>) and the holiday cell stay text as well
    const home = page(rr.dist, 'index.html');
    assert.doesNotMatch(home, /<img src=x|<b onclick/);
    assert.ok(home.includes('>facebook.com/<wbr>a&quot;&gt;&lt;img src=x onerror=alert(2)&gt;/<wbr>b&amp;c</a>'), 'the link text is escaped');
    assert.ok(home.includes('href="https://facebook.com/a&quot;&gt;&lt;img src=x onerror=alert(2)&gt;/b&amp;c"'), 'the link address is escaped');
    assert.ok(home.includes('<td colspan="2"><b>Ngày lễ:</b> &lt;b onclick=alert(3)&gt;x&lt;/b&gt;</td>'), 'the holiday note is escaped');
  });
});

describe('the build refuses data that would show a wrong or made-up fact (decision table)', () => {
  const cases = [
    ['a price while the menu is not confirmed', (d) => (d.menu.confirmed = false), /menu\.confirmed is false/],
    ['a menu note without English', (d) => (d.menu.note = { vi: 'Giá tham khảo.' }), /menu.note/],
    ['ordering.live as text', (d) => (d.ordering = { live: 'true' }), /ordering.live/],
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

describe('kit v2: Messenger link, the form flags, fonts, manifest and the contact button', () => {
  test('contact.messenger: an m.me or messenger.com https link or null; anything else is refused', () => {
    for (const bad of ['http://m.me/x', 'https://evil.example/m.me/', 'javascript:alert(1)', 'https://m.me.evil.example/x', 42]) {
      const d = clone();
      d.contact.messenger = bad;
      refuses(d, /contact\.messenger/);
    }
    for (const good of [null, 'https://m.me/quan-mau', 'https://www.messenger.com/t/quan-mau']) {
      const d = clone();
      d.contact.messenger = good;
      assert.equal(build(d).ok, true, String(good));
    }
  });
  test('an older data file without contact.messenger still builds (treated as not given)', () => {
    const d = clone();
    delete d.contact.messenger;
    assert.equal(build(d).ok, true);
  });
  test('booking.live and recruitment.live: false or left out builds; true or a non-boolean is refused (no form collects personal data yet)', () => {
    for (const k of ['booking', 'recruitment']) {
      for (const bad of [{ live: true }, { live: 'false' }, { live: 1 }, null, {}]) {
        const d = clone();
        d[k] = bad;
        refuses(d, new RegExp(`${k}\.live`));
      }
      const d = clone();
      delete d[k];
      assert.equal(build(d).ok, true);
    }
  });
  test('the shipped data keeps every form flag off', () => {
    assert.equal(BASE.ordering.live, false);
    assert.equal(BASE.booking.live, false);
    assert.equal(BASE.recruitment.live, false);
  });
  test('the fonts the stylesheet names are copied (woff2, latin + vietnamese) and the licences are in the repository', () => {
    const r = build(clone());
    const css = readFileSync(path.join(r.dist, 'assets', 'main.css'), 'utf8');
    const named = [...css.matchAll(/url\("fonts\/([a-z0-9-]+\.woff2)"\)/g)].map((m) => m[1]);
    assert.ok(named.length >= 10);
    for (const f of named) assert.ok(existsSync(path.join(r.dist, 'assets', 'fonts', f)), f);
    assert.ok(named.some((f) => f.includes('vietnamese')));
    assert.doesNotMatch(css, /url\((["']?)(https?:)?\/\//, 'no font or image from outside');
    for (const f of ['OFL-Baloo2.txt', 'OFL-BeVietnamPro.txt']) assert.match(readFileSync(path.join(root, 'licenses', f), 'utf8'), /SIL OPEN FONT LICENSE/i);
  });
  test('the logo is the drawing the owner approved, to the last point, and no file of it has another colour', () => {
    const r = build(clone());
    const read = (f) => readFileSync(path.join(r.dist, 'assets', 'art', f), 'utf8');
    // the owner asked that the logo not be changed: only a new decision of the owner may change this fingerprint
    const paths = [...read('logo.svg').matchAll(/<path [^>]*>/g)].map((m) => m[0]).join('');
    assert.equal(createHash('sha256').update(paths).digest('hex').slice(0, 24), 'dd5c65da577e73855e84ef8c');
    const allowed = new Set(['#33201A', '#F26A1B', '#FFC93C', '#FFF8EF']);
    for (const f of ['logo.svg', 'logo-tam-bien.svg', 'vong-xoan.svg', 'bieu-tuong.svg']) for (const [, c] of read(f).matchAll(/fill="(#[0-9A-Fa-f]{6})"/g)) assert.ok(allowed.has(c.toUpperCase()), `${f}: ${c}`);
  });
  test('no blue of the earlier design is left in the stylesheet or in a drawing', () => {
    const r = build(clone());
    const files = ['assets/main.css', ...readdirSync(path.join(r.dist, 'assets', 'art')).map((f) => `assets/art/${f}`)];
    for (const f of files) {
      for (const [h] of readFileSync(path.join(r.dist, f), 'utf8').matchAll(/#[0-9a-fA-F]{6}\b/g)) {
        const [red, , blue] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
        assert.ok(blue <= red + 8 || /^#(1D6B3C|74D196|0F3020|E2F3E7|3E9B57|6CC07E)$/i.test(h), `${f}: ${h}`);
      }
    }
  });
  test('site.webmanifest: relative icons that exist, the brand colours', () => {
    const r = build(clone());
    const m = JSON.parse(readFileSync(path.join(r.dist, 'site.webmanifest'), 'utf8'));
    assert.equal(m.theme_color, '#33201A');
    assert.equal(m.background_color, '#FFF8EF');
    for (const i of m.icons) {
      assert.doesNotMatch(i.src, /^(https?:)?\/\/|^\//);
      assert.ok(existsSync(path.join(r.dist, i.src)), i.src);
    }
  });
  test('the contact button lists exactly the channels given (decision table: none, phone only, all four)', () => {
    const none = build(clone());
    for (const f of htmlFiles(none.dist)) assert.doesNotMatch(page(none.dist, f), /class="fab"/, f);
    const one = clone();
    one.contact.phone = '0900 000 000';
    const r1 = build(one);
    const fab1 = /<details class="fab">[\s\S]*?<\/details>/.exec(page(r1.dist, 'index.html'))[0];
    assert.match(fab1, /href="tel:0900000000"/);
    assert.doesNotMatch(fab1, /zalo\.me|m\.me|maps/);
    const all = filled();
    all.contact.messenger = 'https://m.me/quan-mau';
    const r4 = build(all);
    const fab4 = /<details class="fab">[\s\S]*?<\/details>/.exec(page(r4.dist, 'en/index.html'))[0];
    assert.equal((fab4.match(/<li>/g) || []).length, 4);
    for (const want of ['tel:', 'https://zalo.me/', 'https://m.me/quan-mau', 'https://maps.app.goo.gl/mau123']) assert.ok(fab4.includes(want), want);
    assert.match(fab4, /rel="noopener" target="_blank"/);
  });
  test('the dish search index lists every dish once, with its anchor on the menu page, and no markup', () => {
    const r = build(clone());
    const html = page(r.dist, 'index.html');
    const idx = JSON.parse(/<script type="application\/json" id="dish-index">([\s\S]*?)<\/script>/.exec(html)[1]);
    const dishes = BASE.menu.categories.flatMap((c) => c.items);
    assert.equal(idx.length, dishes.length);
    const menu = page(r.dist, 'thuc-don.html');
    for (const d of idx) {
      const id = d.h.split('#')[1];
      assert.match(d.h, /^thuc-don\.html#mon-[a-z0-9-]+$/);
      assert.ok(menu.includes(`id="${id}"`), id);
    }
    assert.equal(new Set(idx.map((d) => d.h)).size, idx.length, 'anchors are unique');
  });
  test('no menu yet: no search button, no search index', () => {
    const d = clone();
    d.menu.confirmed = false;
    for (const c of d.menu.categories) for (const it of c.items) it.price = null;
    const r = build(d);
    assert.equal(r.ok, true, r.out);
    assert.doesNotMatch(page(r.dist, 'index.html'), /search-btn|dish-index/);
  });
});
