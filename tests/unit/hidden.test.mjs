// The owner's standard: a fact the shop has not given is HIDDEN, never tagged "đang cập nhật" / "coming soon", and
// nothing invented (the draft dish list, table-QR ordering that is not live yet, "ngồi tới khuya") reaches the page.
// ISTQB: equivalence classes "every fact empty" and "every fact filled" (both flags on), a decision table on the two
// flags (menu.confirmed, ordering.live), and error guessing on every place a pending word could leak (meta tags too).
import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const BASE = JSON.parse(readFileSync(path.join(root, 'data', 'site.json'), 'utf8'));
const tmp = mkdtempSync(path.join(tmpdir(), 'oqm-hidden-'));
let n = 0;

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
const read = (dist, f) => readFileSync(path.join(dist, f), 'utf8');
const htmlFiles = (dist) => readdirSync(dist, { recursive: true }).map(String).filter((f) => f.endsWith('.html')).map((f) => f.replace(/\\/g, '/'));
const PAGES = { vi: ['index.html', 'thuc-don.html', 've-quan.html', 'tim-quan.html'], en: ['en/index.html', 'en/menu.html', 'en/about.html', 'en/find-us.html'] };
const langOf = (f) => (f.startsWith('en/') ? 'en' : 'vi');
const main = (html) => html.split('<main')[1].split('</main>')[0];

/** Every word that would tag a fact as missing instead of hiding it. */
const PENDING = /đang cập nhật|coming soon|\bpending\b|\[[\p{Lu}\d][\p{Lu}\d\s.…]*\]/iu;
/** Claims the shop has not confirmed (late hours, ordering by table QR). */
const LATE = /tới khuya|till late|open late/i;
const QR_ORDER = /Gọi món tại bàn bằng QR|Order at your table with a QR|quét mã[^.<]*gọi|scan the (QR )?code on your table|Quét để gọi món|Scan to order|Gọi món ngay tại bàn|Order right at your table|qr-mau\.svg|id="goi-mon"/i;

/** The draft dishes' names, minus the generic group words the kicker already says ("Nghêu", "Clams"). */
function draftNames(data, lang) {
  const generic = `${data.kicker[lang]} ${data.tagline[lang]}`.toLowerCase();
  return data.menu.categories.flatMap((c) => c.items).flatMap((i) => [i.vi, i.en]).filter((s) => !generic.includes(s.toLowerCase()));
}

/** The shipped data with the menu taken back to an unconfirmed draft: every fact empty, nothing to show. */
function empty() {
  const d = structuredClone(BASE);
  d.menu.confirmed = false;
  for (const c of d.menu.categories) for (const it of c.items) it.price = null;
  d.contact = Object.fromEntries(Object.keys(d.contact).map((k) => [k, null]));
  d.hours = { rows: [], holidays: null };
  d.story = null;
  return d;
}

/** Every fact filled (synthetic, none real), the menu confirmed with a price on each dish, table-QR ordering live. */
function full() {
  const d = structuredClone(BASE);
  d.contact = {
    address: 'Số 1 Đường Mẫu, Phường Thử',
    mapsLink: 'https://maps.app.goo.gl/mau123',
    phone: '0900 000 000',
    zaloOa: 'https://zalo.me/0000000000',
    facebook: 'https://facebook.com/trang-mau',
    parking: 'Trước cửa quán',
    legalName: 'Hộ kinh doanh Mẫu',
  };
  d.hours.rows = [{ days: [1, 2, 3, 4, 5, 6, 0], vi: 'Mỗi ngày', en: 'Every day', open: '16:00', close: '23:00' }];
  d.hours.holidays = { vi: 'Báo trên Zalo OA', en: 'Posted on Zalo OA' };
  d.story = { vi: 'Câu chuyện thử.', en: 'A test story.' };
  d.menu.confirmed = true;
  for (const c of d.menu.categories) for (const it of c.items) it.price = 50000;
  d.ordering = { live: true };
  return d;
}

describe('the shipped data/site.json: the sample menu with its note and the sample hours; every other missing fact hidden', () => {
  let r;
  before(() => {
    r = build(structuredClone(BASE));
  });
  test('builds', () => assert.equal(r.ok, true, r.out));
  test('ordering is not live; the menu is confirmed with a price on every dish; sample hours every day; contact facts are still empty', () => {
    assert.equal(BASE.ordering?.live, false);
    assert.equal(BASE.menu.confirmed, true);
    for (const c of BASE.menu.categories) for (const it of c.items) assert.ok(Number.isInteger(it.price), it.vi);
    for (const [k, v] of Object.entries(BASE.contact)) assert.equal(v, null, k);
    assert.deepEqual(BASE.hours.rows, [{ days: [0, 1, 2, 3, 4, 5, 6], vi: 'Thứ Hai – Chủ Nhật', en: 'Mon – Sun', open: '16:00', close: '23:30' }]);
    assert.equal(BASE.hours.holidays, null);
    assert.equal(BASE.story, null);
  });
  test('the menu page lists every dish with its price and the note line', () => {
    const m = main(read(r.dist, 'thuc-don.html'));
    assert.equal((m.match(/class="row"/g) || []).length, 14);
    assert.match(m, /<h3>Ốc hương<\/h3>[^]*?<p class="price">120\.000đ <small>\/ đĩa<\/small><\/p>/);
    assert.match(m, /<h3>Ghẹ<\/h3>[^]*?<p class="price">150\.000đ <small>\/ kg<\/small><\/p>/);
    assert.match(m, /<p class="menu-note">Giá tham khảo, có thể thay đổi theo mùa\.<\/p>/);
    assert.match(main(read(r.dist, 'en/menu.html')), /<p class="menu-note">Indicative prices; they may change with the season\.<\/p>/);
    assert.doesNotMatch(m, /class="soon"/);
  });
  test('the home page shows the four must-try dishes with prices and the note under them', () => {
    const html = read(r.dist, 'index.html');
    assert.equal((html.match(/<li class="dish">/g) || []).length, 4);
    assert.match(html, /<\/ul>\s*<p class="menu-note sig-note">Giá tham khảo, có thể thay đổi theo mùa\.<\/p>/);
    assert.match(html, /href="thuc-don\.html">Xem thực đơn</);
  });
  test('no pending word, QR ordering, open-late claim, contact block, directions or legal line', () => {
    for (const f of htmlFiles(r.dist)) {
      const html = read(r.dist, f);
      assert.doesNotMatch(html, PENDING, f);
      assert.doesNotMatch(html, QR_ORDER, f);
      assert.doesNotMatch(html, LATE, f);
      assert.doesNotMatch(html, /class="contact|class="map|class="legal"|href="tel:|>(Chỉ đường|Directions)</, f);
    }
  });
  test('home: the hours chip and the hours card appear, with no address, contact or map card beside them', () => {
    for (const [f, label] of [['index.html', 'Thứ Hai – Chủ Nhật'], ['en/index.html', 'Mon – Sun']]) {
      const html = main(read(r.dist, f));
      assert.match(html, /<p class="open" data-hours-status [^>]*hidden>/, f);
      assert.ok(html.includes(`<th scope="row">${label}</th><td>16:00 – 23:30</td>`), f);
      assert.match(html, /<div class="info one"><div class="card"><h3>[^<]+<\/h3><table class="hours">[^]*?<\/table><\/div><\/div>/, f);
    }
  });
  test('the find-us page shows the hours and says only the address is coming, not the hours', () => {
    for (const [f, row, note, old] of [
      ['tim-quan.html', 'Thứ Hai – Chủ Nhật: 16:00 – 23:30', 'Địa chỉ: quán sẽ đăng sớm.', 'giờ mở cửa: quán sẽ đăng sớm'],
      ['en/find-us.html', 'Mon – Sun: 16:00 – 23:30', 'The address will be posted soon.', 'opening hours will be posted soon'],
    ]) {
      const m = main(read(r.dist, f));
      assert.ok(m.includes(`<dd>${row.replace(/: (.+)$/, ': <span class="t">$1</span>')}</dd>`), f);
      assert.ok(m.includes(`<p class="find-note">${note}</p>`), f);
      assert.ok(!m.includes(old), f);
      assert.match(m, /data-hours-status/, f);
      assert.equal((m.match(/<dt>/g) || []).length, 1, `${f}: only the hours row`);
      assert.doesNotMatch(m, /class="btn|class="map/, f);
    }
  });
  test('the structured data names the menu and the hours, nothing else unknown', () => {
    const ld = JSON.parse(/<script type="application\/ld\+json">([^<]+)<\/script>/.exec(read(r.dist, 'index.html'))[1]);
    assert.equal(ld.hasMenu, 'https://qa-io-vn.github.io/ocquynhmai-web/thuc-don.html');
    assert.equal(ld.openingHoursSpecification.length, 1);
    assert.equal(ld.openingHoursSpecification[0].dayOfWeek.length, 7);
    for (const k of ['address', 'telephone', 'hasMap']) assert.equal(ld[k], undefined, k);
  });
});

describe('every fact empty, menu not confirmed, ordering not live (fixture): hidden, not tagged', () => {
  let r;
  before(() => {
    r = build(empty());
  });
  test('builds', () => assert.equal(r.ok, true, r.out));
  test('no page carries a pending word or tag, meta tags and structured data included', () => {
    for (const f of htmlFiles(r.dist)) {
      const html = read(r.dist, f);
      assert.doesNotMatch(html, PENDING, f);
      assert.doesNotMatch(html, /class="[^"]*\b(pending|is-pending|draft|hours-pending)\b/, f);
    }
  });
  test('no dish from the draft list appears anywhere (menu rows, must-try cards, dish chips)', () => {
    for (const f of htmlFiles(r.dist)) {
      const html = read(r.dist, f);
      for (const name of draftNames(BASE, langOf(f))) assert.ok(!html.includes(name), `${f}: draft dish "${name}"`);
      assert.doesNotMatch(html, /class="(sig|rows|row|chips|legend|side)"|class="dish"|id="sig-title"/, f);
    }
  });
  test('the generic cooking styles stay in the hero as a style statement', () => {
    assert.match(read(r.dist, 'index.html'), /<ul class="ways-strip"[^>]*><li>Luộc<\/li><li>Hấp sả<\/li><li>Xào me<\/li><li>Xào bơ tỏi<\/li><li>Nướng mỡ hành<\/li><\/ul>/);
  });
  test('no table-QR ordering: no section, no hero sentence, no sample table card, no claim in titles or about', () => {
    for (const f of htmlFiles(r.dist)) assert.doesNotMatch(read(r.dist, f), QR_ORDER, f);
    for (const f of [...PAGES.vi, ...PAGES.en]) assert.doesNotMatch(/<title>([^<]*)<\/title>/.exec(read(r.dist, f))[1], /QR/, f);
  });
  test('no unconfirmed "open late" claim; the neutral tagline instead', () => {
    for (const f of htmlFiles(r.dist)) assert.doesNotMatch(read(r.dist, f), LATE, f);
    assert.match(read(r.dist, 'index.html'), /<h1 id="hero-title"><em>Ốc<\/em>, sò, nghêu, cua ghẹ – nấu theo cách bạn chọn\.<\/h1>/);
    assert.match(read(r.dist, 'en/index.html'), /<h1 id="hero-title">Snails, cockles, clams and crab – cooked the way you like\.<\/h1>/);
  });
  test('home: no hours chip, no must-try, no hours card, no contact cards, no map, no directions button', () => {
    for (const f of ['index.html', 'en/index.html']) {
      const html = read(r.dist, f);
      assert.doesNotMatch(html, /class="open|data-hours-status|id="hours-data"/, f);
      assert.doesNotMatch(html, /class="contact"|class="info|class="map|<table class="hours"|id="hours-title"/, f);
      assert.doesNotMatch(html, />(Chỉ đường|Directions)</, f);
    }
  });
  test('header: no "Chỉ đường" button while there is no map or address', () => {
    for (const f of htmlFiles(r.dist)) assert.doesNotMatch(read(r.dist, f).split('</header>')[0], /Chỉ đường|Directions/, f);
  });
  test('footer: no legal line at all while its three facts are missing', () => {
    for (const f of htmlFiles(r.dist)) assert.doesNotMatch(read(r.dist, f).split('<footer')[1], /class="legal"|Hộ kinh doanh|Household business/, f);
  });
  test('menu page: one calm line and a drawing, no draft notice', () => {
    for (const [f, line] of [['thuc-don.html', 'Thực đơn và giá: quán sẽ đăng sớm.'], ['en/menu.html', 'The menu and prices will be posted soon.']]) {
      const m = main(read(r.dist, f));
      assert.match(m, new RegExp(`<p>${line.replace(/[.]/g, '\\.')}</p>`), f);
      assert.match(m, /class="soon"/, f);
      assert.match(m, /<img[^>]+assets\/art\//, f);
    }
  });
  test('find page: one calm line and a drawing, no empty fields, no buttons', () => {
    for (const [f, line] of [['tim-quan.html', 'Địa chỉ và giờ mở cửa: quán sẽ đăng sớm.'], ['en/find-us.html', 'The address and opening hours will be posted soon.']]) {
      const m = main(read(r.dist, f));
      assert.match(m, new RegExp(`<p>${line.replace(/[.]/g, '\\.')}</p>`), f);
      assert.doesNotMatch(m, /<dl|<dt|class="btn|class="map|class="note"/, f);
    }
  });
  test('no menu: the home button leads to the About page, and the price note is not shown anywhere', () => {
    assert.match(read(r.dist, 'index.html'), /class="btn light" href="ve-quan.html">Về quán</);
    for (const f of htmlFiles(r.dist)) assert.doesNotMatch(read(r.dist, f), /menu-note|Giá tham khảo|Indicative prices/, f);
  });
  test('about page: no story heading or line while the story is missing', () => {
    assert.doesNotMatch(main(read(r.dist, 've-quan.html')), /Câu chuyện của quán/);
    assert.doesNotMatch(main(read(r.dist, 'en/about.html')), /Our story/);
  });
  test('structured data: no address, phone, hours, map or menu', () => {
    const ld = JSON.parse(/<script type="application\/ld\+json">([^<]+)<\/script>/.exec(read(r.dist, 'index.html'))[1]);
    for (const k of ['address', 'telephone', 'openingHoursSpecification', 'hasMenu', 'hasMap']) assert.equal(ld[k], undefined, k);
    assert.doesNotMatch(JSON.stringify(ld), PENDING);
    assert.doesNotMatch(JSON.stringify(ld), LATE);
  });
});

describe('every fact filled, menu confirmed, ordering live (synthetic fixture): everything is shown', () => {
  let r;
  const d = full();
  before(() => {
    r = build(d);
  });
  test('builds', () => assert.equal(r.ok, true, r.out));
  test('still no pending word anywhere', () => {
    for (const f of htmlFiles(r.dist)) assert.doesNotMatch(read(r.dist, f), PENDING, f);
  });
  test('menu: every dish, its chips and its price; no "posted soon" line', () => {
    for (const lang of ['vi', 'en']) {
      const f = lang === 'vi' ? 'thuc-don.html' : 'en/menu.html';
      const html = read(r.dist, f);
      for (const name of draftNames(d, lang)) assert.ok(html.includes(name), `${f}: ${name}`);
      assert.match(html, /class="chips"/);
      assert.match(html, /50\.000đ/);
      assert.doesNotMatch(html, /class="soon"/);
      assert.equal((html.match(/class="row"/g) || []).length, 14);
    }
  });
  test('home: must-try cards with chips and prices', () => {
    const html = read(r.dist, 'index.html');
    assert.match(html, /id="sig-title">Món phải thử</);
    assert.equal((html.match(/<li class="dish">/g) || []).length, 4);
    for (const name of d.mustTry) assert.ok(html.includes(`<h3>${name}</h3>`), name);
  });
  test('home: table-QR section, hero sentence and sample table card come back', () => {
    const html = read(r.dist, 'index.html');
    assert.match(html, /id="goi-mon"/);
    assert.match(html, /Gọi món tại bàn bằng QR/);
    assert.match(html, /quét mã trên bàn là gọi được món/);
    assert.match(html, /class="tent"/);
    assert.match(read(r.dist, 'en/index.html'), /scan the code on your table to order/);
  });
  test('home: hours chip, hours table, address, map, contact cards, directions', () => {
    const html = read(r.dist, 'index.html');
    assert.match(html, /data-hours-status/);
    assert.match(html, /<th scope="row">Mỗi ngày<\/th><td>16:00 – 23:00<\/td>/);
    assert.match(html, /Số 1 Đường Mẫu, Phường Thử/);
    assert.match(html, /class="map/);
    assert.match(html, /href="tel:0900000000"/);
    assert.match(html, /href="https:\/\/zalo\.me\/0000000000"/);
    assert.match(html, /href="https:\/\/facebook\.com\/trang-mau"/);
    assert.match(html, /Nhắn Zalo trước/);
    assert.match(html.split('</header>')[0], /href="https:\/\/maps\.app\.goo\.gl\/mau123"[^>]*>Chỉ đường/);
  });
  test('find: address, hours, phone, parking and both buttons', () => {
    const html = main(read(r.dist, 'tim-quan.html'));
    for (const s of ['Số 1 Đường Mẫu, Phường Thử', '16:00 – 23:00', '0900 000 000', 'Trước cửa quán', 'Chỉ đường Google Maps', 'href="tel:0900000000"']) assert.ok(html.includes(s), s);
    assert.doesNotMatch(html, /class="soon"/);
  });
  test('footer legal line has all three facts', () => {
    const foot = read(r.dist, 'index.html').split('<footer')[1];
    assert.match(foot, /class="legal"[^>]*>[^]*Hộ kinh doanh Mẫu[^]*Số 1 Đường Mẫu[^]*0900 000 000/);
  });
  test('about: the story is shown', () => assert.match(read(r.dist, 've-quan.html'), /Câu chuyện thử\./));
  test('structured data gains address, phone, hours, map and menu', () => {
    const ld = JSON.parse(/<script type="application\/ld\+json">([^<]+)<\/script>/.exec(read(r.dist, 'index.html'))[1]);
    for (const k of ['address', 'telephone', 'openingHoursSpecification', 'hasMenu', 'hasMap']) assert.ok(ld[k], k);
  });
});

describe('decision table on the two flags', () => {
  const cases = [
    // [menu.confirmed, ordering.live] -> menu shown, QR shown
    [false, false],
    [false, true],
    [true, false],
    [true, true],
  ];
  for (const [confirmed, live] of cases) {
    test(`menu.confirmed=${confirmed}, ordering.live=${live}`, () => {
      const d = full();
      d.menu.confirmed = confirmed;
      if (!confirmed) for (const c of d.menu.categories) for (const it of c.items) it.price = null;
      d.ordering.live = live;
      const r = build(d);
      assert.equal(r.ok, true, r.out);
      const home = read(r.dist, 'index.html');
      const menu = read(r.dist, 'thuc-don.html');
      assert.equal(/id="sig-title"/.test(home), confirmed, 'must-try');
      assert.equal(/class="row"/.test(menu), confirmed, 'menu rows');
      assert.equal(/class="soon"/.test(menu), !confirmed, 'calm line');
      assert.equal(/id="goi-mon"/.test(home), live, 'QR section');
      assert.equal(QR_ORDER.test(read(r.dist, 've-quan.html')), live, 'QR on the about page');
    });
  }
  test('an empty menu note is hidden', () => {
    const d = structuredClone(BASE);
    d.menu.note = null;
    const r = build(d);
    assert.equal(r.ok, true, r.out);
    assert.doesNotMatch(read(r.dist, 'thuc-don.html'), /menu-note/);
    assert.doesNotMatch(read(r.dist, 'index.html'), /menu-note/);
  });
  test('ordering.live must be true or false', () => {
    const d = structuredClone(BASE);
    d.ordering = { live: 'yes' };
    const r = build(d);
    assert.equal(r.ok, false);
    assert.match(r.out, /ordering\.live/);
  });
});
