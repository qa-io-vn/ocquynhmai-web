// What the build writes (ISTQB: equivalence classes "as shipped" and "every fact filled", each fact known and unknown on its
// own, a decision table on the two switches, and the rule "never a made-up fact" on every page).
import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { build, filled, html, jsonLd, main, root, shipped } from '../shop.mjs';

const dishes = (d) => d.menu.categories.flatMap((c) => c.items);
/** The page's <meta name="description"> and og:description, which search and share previews show. */
const metas = (page) => [/<meta name="description" content="([^"]*)">/.exec(page)[1], /<meta property="og:description" content="([^"]*)">/.exec(page)[1]];

describe('the site as shipped (sample menu; no address, phone, hours or opening day)', () => {
  const data = shipped();
  let r;
  before(() => {
    r = build(data);
  });
  test('builds every page in two languages and the 404', () => {
    assert.equal(r.ok, true, r.out);
    assert.deepEqual(html(r).sort(), ['404.html', 'en/about.html', 'en/find-us.html', 'en/index.html', 'en/information.html', 'en/menu.html', 'index.html', 'thong-tin.html', 'thuc-don.html', 'tim-quan.html', 've-quan.html']);
  });
  test('the facts nobody has given are null or empty in the data', () => {
    assert.equal(data.opening.date, null);
    assert.deepEqual(data.hours, { rows: [], holidays: null });
    for (const [k, v] of Object.entries(data.contact)) assert.equal(v, null, k);
    assert.equal(data.story, null);
    for (const k of ['ordering', 'booking', 'recruitment']) assert.equal(data[k].live, false, k);
    assert.equal(data.menu.sample, true);
  });
  test('no page carries a square-bracket place-holder, a pending word, an hour, a phone, a map or the words for being open now', () => {
    for (const f of r.files.filter((x) => /\.(html|js|xml|txt|webmanifest)$/.test(x))) {
      const s = r.page(f);
      if (!f.endsWith('.js')) assert.doesNotMatch(s, /\[[\p{Lu}\d][\p{Lu}\d\s.…]*\]/u, f);
      assert.doesNotMatch(s, /đang cập nhật|coming soon|Đang mở|Open now|\d{1,2}:\d{2} ?[–-] ?\d{1,2}:\d{2}/i, f);
      assert.doesNotMatch(s, /href="tel:|google\.[a-z]+\/maps|maps\.app\.goo\.gl|zalo\.me|facebook\.com|m\.me/i, f);
    }
  });
  test('nothing of another brand, no account or payment, no secret', () => {
    const banned = new RegExp(['xo' + 'fa', 'vietqr', 'số tài khoản', 'bank account', 'api[_-]?key', 'password', 'secret', 'token'].join('|'), 'i');
    for (const f of r.files.filter((x) => /\.(html|js|css|svg|xml|txt|webmanifest)$/.test(x))) assert.doesNotMatch(r.page(f), banned, f);
  });
  test('no legal line, no contact button, no directions, no facts list', () => {
    for (const f of html(r)) assert.doesNotMatch(r.page(f), /class="legal"|class="fab"|class="su-that"|Hộ kinh doanh|Household business|>(Chỉ đường|Directions)</, f);
  });
  test('the structured data says only what is known: a Restaurant with its menu', () => {
    const ld = jsonLd(r.page('index.html'));
    assert.deepEqual(Object.keys(ld).sort(), ['@context', '@type', 'description', 'hasMenu', 'image', 'logo', 'name', 'servesCuisine', 'slogan', 'url']);
    assert.equal(ld.slogan, 'Ốc, sò, nghêu, cua ghẹ: nấu theo cách bạn chọn.');
    assert.equal(ld.hasMenu, 'https://ocquynhmai.ap.vn/thuc-don.html');
  });
  test('no order button, cart, form or ordering address', () => {
    for (const f of html(r)) assert.doesNotMatch(r.page(f), /<form|đặt món|đặt hàng|giỏ hàng|order now|add to cart|checkout|\/order|quét mã|scan the code/i, f);
  });
  test('no popularity is claimed: the shop has had no guest yet', () => {
    for (const f of html(r)) assert.doesNotMatch(r.page(f), /hay gọi|bán chạy|được yêu thích|favou?rite|most (popular|ordered)|best[- ]?sell/i, f);
  });
  test('home: four dishes to try with way and price, the "MẪU" tag beside the price line', () => {
    const section = /<section class="phan nen-kem" aria-labelledby="nen-thu">([^]*?)<\/section>/.exec(main(r.page('index.html')))[1];
    assert.deepEqual([...section.matchAll(/<p class="ten">([^<]+)<small>([^<]+)<\/small><\/p><b class="gia">([^]*?)<\/b>/g)].map((x) => x.slice(1, 4)), [
      ['Ốc hương', 'Xào bơ tỏi', '120.000đ'],
      ['Ốc móng tay', 'Xào me', '70.000đ'],
      ['Sò điệp', 'Nướng mỡ hành', '70.000đ'],
      ['Ghẹ', 'Luộc', '150.000đ<small>/kg</small>'],
    ]);
    assert.match(section, /Giá theo đĩa, đã gồm thuế\. <b class="the-mau">MẪU<\/b>/);
  });
  test('each cooked dish lists exactly its ways of the data: the one to try first and marked, the others in the order of the kitchen', () => {
    const cooked = dishes(data).filter((d) => d.ways.length);
    for (const f of ['index.html', 'en/index.html']) {
      const lang = f.startsWith('en/') ? 'en' : 'vi';
      const block = /<div class="mon-cach">([^]*?)<\/div>/.exec(r.page(f))[1];
      const rows = [...block.matchAll(/<li><a class="dau" href="([^"]*)">([^]*?)<\/a><ul class="the-cach"[^>]*>([^]*?)<\/ul><\/li>/g)];
      assert.equal(rows.length, cooked.length, f);
      rows.forEach(([, to, head, tags], i) => {
        const d = cooked[i];
        assert.ok(head.includes(`<span class="chu">${d[lang]}`), `${f}: ${d.vi}`);
        assert.match(to, /#mon-/, `${f}: ${d.vi} leads to the dish`);
        const got = [...tags.matchAll(/<li( class="hay")?>([^<]*)/g)].map((x) => [x[2], Boolean(x[1])]);
        const order = data.menu.ways.filter((x) => d.ways.includes(x.id));
        const want = [...order.filter((x) => x.id === d.top), ...order.filter((x) => x.id !== d.top)].map((x) => [x[lang], x.id === d.top]);
        assert.deepEqual(got, want, `${f}: ${d.vi}`);
      });
      assert.ok(!r.page(f).includes('class="bang-dom"'), 'no table of dots is left');
    }
  });
  test('menu page: every dish once, with its own drawing, the way to try first, then the others, and its price', () => {
    const page = r.page('thuc-don.html');
    const all = dishes(data);
    assert.equal(new Set(all.map((d) => d.art)).size, all.length, 'one drawing per dish');
    for (const d of all) assert.ok(page.includes(`assets/art/mon-${d.art}.svg`), d.vi);
    assert.equal(page.match(/ id="mon-[a-z-]+"/g).length, all.length);
    assert.match(page, /<li id="mon-oc-huong">[^]*?<ul class="the-cach"[^>]*><li class="hay">Xào bơ tỏi<span class="sr-only"> \(nên thử cách này\)<\/span><\/li><li>Hấp sả<\/li><li>Rang muối<\/li><\/ul>/);
    assert.match(page, /5\.000đ<small>\/ổ<\/small>/);
    assert.match(r.page('en/menu.html'), /5\.000đ<small>\/glass<\/small>/);
    assert.match(page, /Tám cách nấu, cách nào cũng cùng một giá\./);
  });
  test('information page: only what is true of the site as it is built, and a link to it in every footer', () => {
    const m = main(r.page('thong-tin.html'));
    assert.match(m, /không tài khoản, không cookie, không đếm người xem/);
    assert.match(m, /Khi quán mở, cách liên hệ sẽ có ở đây\./);
    for (const f of html(r)) assert.match(r.page(f), /href="[^"]*#giu-thong-tin"[^]*href="[^"]*#gop-y"/, f);
  });
  test('the dish search index lists every dish once, with its anchor on the menu page', () => {
    const idx = JSON.parse(/id="dish-index">([^<]*)<\/script>/.exec(r.page('index.html'))[1]);
    assert.equal(idx.length, dishes(data).length);
    assert.equal(new Set(idx.map((d) => d.h)).size, idx.length);
    for (const d of idx) assert.ok(r.page('thuc-don.html').includes(`id="${/^thuc-don\.html#(mon-[a-z-]+)$/.exec(d.h)[1]}"`), d.h);
  });
});

describe('a shop with every fact filled (synthetic)', () => {
  let r;
  before(() => {
    r = build(filled());
  });
  test('the shop page: address, phone, Zalo, Facebook, Messenger, parking, one button to the map', () => {
    const m = main(r.page('tim-quan.html'));
    for (const s of ['Số 123 Đường Thử Thật Dài', 'href="tel:0900000000"', 'href="https://zalo.me/0000000000" rel="noopener" target="_blank">zalo.me/<wbr>0000000000</a>', 'facebook.com/<wbr>trang-thu-ten-that-dai', 'm.me/<wbr>trang-thu', 'Gửi xe máy trước cửa quán']) assert.ok(m.includes(s), s);
    assert.match(m, /<a class="nut" href="https:\/\/maps\.app\.goo\.gl\/thu123" rel="noopener" target="_blank">Chỉ đường/);
    assert.doesNotMatch(m, /sẽ có ở trang này/);
  });
  test('header: directions; footer: who runs the shop; information page: how to reach it', () => {
    const page = r.page('thong-tin.html');
    assert.match(page.split('</header>')[0], /maps\.app\.goo\.gl[^>]*>Chỉ đường/);
    assert.match(page.split('<footer')[1], /<li>Hộ kinh doanh Thử Tên Dài<\/li><li>Số 123[^<]*<\/li><li><a href="tel:0900000000">0900&nbsp;000&nbsp;000<\/a><\/li>/);
    assert.match(main(page), /bạn báo quán nhé[^]*href="tel:0900000000"/);
    assert.doesNotMatch(main(page), /Quán chưa mở cửa/);
  });
  test('its HTML is as valid as that of the site as shipped (the deployment checks it)', () => {
    const run = () => execFileSync(process.execPath, ['node_modules/html-validate/bin/html-validate.mjs', '--config', '.htmlvalidate.json', ...html(r).map((f) => path.join(r.dist, f))], { cwd: root, stdio: 'pipe' });
    assert.doesNotThrow(run);
  });
  test('the contact button lists exactly the channels given', () => {
    const fab = (p) => /<details class="fab">[^]*?<\/details>/.exec(p)?.[0] ?? '';
    assert.equal(fab(r.page('index.html')).match(/<li>/g).length, 4);
    const d = shipped();
    d.contact.phone = '0900 000 000';
    const one = fab(build(d).page('index.html'));
    assert.equal(one.match(/<li>/g).length, 1);
    assert.match(one, /href="tel:0900000000"/);
  });
  test('about: the story in paragraphs; home: ordering at the table in three steps, still no order on the website', () => {
    assert.match(r.page('ve-quan.html'), /<p>Đoạn chuyện thử thứ nhất\.<\/p><p>Đoạn thứ hai\.<\/p>/);
    assert.match(r.page('index.html'), /id="goi-mon"[^]*Quét mã trên bàn\.[^]*Trang này không nhận đơn\./);
  });
  test('real prices: the "MẪU" tag is gone everywhere, the price line stays', () => {
    for (const f of html(r)) assert.doesNotMatch(r.page(f), /the-mau|>MẪU<|>SAMPLE</, f);
    assert.match(r.page('index.html'), /Giá theo đĩa, đã gồm thuế\./);
  });
  test('the structured data gains address, phone and map', () => {
    const ld = jsonLd(r.page('index.html'));
    assert.equal(ld.address.streetAddress, 'Số 123 Đường Thử Thật Dài, Phường Thử Nghiệm, Thành phố Thử');
    assert.equal(ld.telephone, '0900000000');
    assert.equal(ld.hasMap, 'https://maps.app.goo.gl/thu123');
  });
  test('text from the data file is escaped wherever it lands', () => {
    const d = filled();
    d.contact.parking = '<script>alert(1)</script>';
    d.contact.address = '"><img src=x onerror=alert(1)>';
    d.contact.facebook = 'https://facebook.com/a"><img src=x onerror=alert(2)>/b&c';
    d.hours.holidays = { vi: '<b onclick=alert(3)>x</b>', en: '<i>y</i>' };
    d.story = { vi: '<img src=x>', en: '<img src=x>' };
    const rr = build(d);
    for (const f of html(rr)) assert.doesNotMatch(rr.page(f), /<script>alert|<img src=x|<b onclick/, f);
    assert.match(rr.page('tim-quan.html'), /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  });
});

describe('each fact on its own: known, it is on the page; unknown, no trace of it', () => {
  const facts = [
    // [fact, file, what shows it]
    ['address', 'tim-quan.html', /Số 123 Đường Thử/],
    ['phone', 'tim-quan.html', /<dt>Điện thoại<\/dt>/],
    ['zaloOa', 'tim-quan.html', /<dt>Zalo<\/dt>/],
    ['facebook', 'tim-quan.html', /<dt>Facebook<\/dt>/],
    ['messenger', 'thong-tin.html', /<dt>Messenger<\/dt>/],
    ['parking', 'tim-quan.html', /<dt>Để xe<\/dt>/],
    ['legalName', 'index.html', /Hộ kinh doanh Thử Tên Dài/],
  ];
  for (const [fact, file, shows] of facts) {
    test(fact, () => {
      const only = shipped();
      only.contact[fact] = filled().contact[fact];
      assert.match(build(only).page(file), shows);
      const without = filled();
      without.contact[fact] = null;
      const r = build(without);
      for (const f of html(r)) assert.doesNotMatch(r.page(f), shows, f);
    });
  }
  test('a design place-holder left in the data counts as unknown', () => {
    const d = shipped();
    d.contact.address = '[ĐỊA CHỈ]';
    d.contact.legalName = '[TÊN HỘ KINH DOANH]';
    const r = build(d);
    assert.equal(r.ok, true, r.out);
    for (const f of html(r)) assert.doesNotMatch(r.page(f), /ĐỊA CHỈ|TÊN HỘ/, f);
  });
  test('an address without a map link searches Google Maps for it', () => {
    const d = shipped();
    d.contact.address = 'Số 1 Đường Thử';
    assert.match(build(d).page('tim-quan.html'), /href="https:\/\/www\.google\.com\/maps\/search\/\?api=1&amp;query=S%E1%BB%91%201/);
  });
  test("the shop page's description names only the facts the page shows", () => {
    const some = filled();
    Object.assign(some.contact, { address: null, parking: null });
    some.opening.date = null;
    for (const [d, want] of [[filled(), /: địa chỉ, giờ mở cửa, số điện thoại và chỗ để xe của quán ốc\./], [some, /: số điện thoại của quán ốc\./], [shipped(), /sắp mở/]]) {
      for (const m of metas(build(d).page('tim-quan.html'))) assert.match(m, want);
    }
  });
});

describe('the two switches (decision table)', () => {
  for (const [confirmed, live] of [[false, false], [false, true], [true, false], [true, true]]) {
    test(`menu.confirmed=${confirmed}, ordering.live=${live}`, () => {
      const d = shipped();
      d.menu.confirmed = confirmed;
      if (!confirmed) for (const it of dishes(d)) it.price = null;
      d.ordering.live = live;
      const r = build(d);
      assert.equal(r.ok, true, r.out);
      const home = r.page('index.html');
      assert.equal(home.includes('id="nen-thu"'), confirmed, 'dishes to try');
      assert.equal(home.includes('class="mon-cach"'), confirmed, 'dishes with their ways');
      assert.equal(home.includes('id="dish-index"'), confirmed, 'search');
      assert.equal(home.includes('id="goi-mon"'), live, 'ordering at the table');
      assert.equal(r.page('thuc-don.html').includes('Quán sẽ đăng thực đơn ở trang này.'), !confirmed, 'calm line');
      if (!confirmed) for (const f of html(r)) assert.doesNotMatch(r.page(f), /Ốc hương|Sweet snails|\d{2}\.000đ/, f);
    });
  }
});

describe('files around the pages', () => {
  let r;
  before(() => {
    r = build(shipped());
  });
  test('the fonts the stylesheet names are copied, latin and vietnamese, and their licences are in the repository', () => {
    const css = r.page('assets/main.css');
    const named = [...css.matchAll(/url\("fonts\/([a-z0-9-]+\.woff2)"\)/g)].map((m) => m[1]);
    assert.equal(named.length, 10);
    for (const f of named) assert.ok(r.files.includes(`assets/fonts/${f}`), f);
    assert.equal(css.match(/font-display:swap/g).length, 10);
    assert.doesNotMatch(css, /url\((["']?)(https?:)?\/\//, 'no font or image from outside');
    for (const f of ['OFL-Baloo2.txt', 'OFL-BeVietnamPro.txt']) assert.match(readFileSync(path.join(root, 'licenses', f), 'utf8'), /SIL OPEN FONT LICENSE/i);
  });
  test('the manifest: icons that exist, the brown of the shop, no outside address', () => {
    const m = JSON.parse(r.page('site.webmanifest'));
    assert.equal(m.theme_color, '#33201A');
    assert.equal(m.background_color, '#33201A');
    for (const i of m.icons) assert.ok(existsSync(path.join(r.dist, i.src)), i.src);
  });
  test('every page that existed before the new design still has its address', () => {
    for (const f of ['index.html', 'thuc-don.html', 've-quan.html', 'tim-quan.html', 'en/index.html', 'en/menu.html', 'en/about.html', 'en/find-us.html', '404.html']) assert.ok(r.files.includes(f), f);
  });
  test('no drawing is heavier than 60 kB', () => {
    const dir = path.join(r.dist, 'assets', 'art');
    for (const f of readdirSync(dir)) assert.ok(readFileSync(path.join(dir, f)).length < 60_000, f);
  });
});
