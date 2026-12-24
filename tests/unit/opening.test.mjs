// The seven lamps: boundary values on every evening before the opening day, the day itself and the day after, in shop time.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { countdown } from '../../src/js/opening.js';
import { OPENING, shopTime, shipped, filled, build, main, jsonLd } from '../shop.mjs';

const at = (days, hhmm) => countdown(OPENING, shopTime(days, hhmm).getTime());

describe('countdown', () => {
  const cases = [
    // [days from the opening day, shop time, lamps lit, open]
    [-30, '20:00', 0, false],
    [-8, '18:00', 0, false],
    [-8, '23:59', 0, false],
    [-7, '00:00', 0, false],
    [-7, '17:59', 0, false],
    [-7, '18:00', 1, false],
    [-6, '17:59', 1, false],
    [-6, '18:00', 2, false],
    [-4, '20:00', 4, false],
    [-1, '17:59', 6, false],
    [-1, '18:00', 7, false],
    [-1, '23:59', 7, false],
    [0, '00:00', 7, true],
    [0, '18:00', 7, true],
    [1, '10:00', 7, true],
    [400, '10:00', 7, true],
  ];
  for (const [days, hhmm, lit, open] of cases) {
    test(`${days} days, ${hhmm}: ${lit} lit, ${open ? 'open' : 'not open'}`, () => assert.deepEqual(at(days, hhmm), { open, lit }));
  }
  test('one lamp more on each of the seven evenings', () => {
    assert.deepEqual([-7, -6, -5, -4, -3, -2, -1].map((d) => at(d, '19:00').lit), [1, 2, 3, 4, 5, 6, 7]);
  });
  test('no date, an empty one or a broken one: seven dark lamps, never open', () => {
    for (const date of [null, undefined, '', 'soon', '2027-13-40']) assert.deepEqual(countdown(date, Date.now()), { open: false, lit: 0 }, String(date));
  });
  test('the change of a year does not disturb it', () => {
    assert.deepEqual(countdown('2027-01-01', Date.parse('2026-12-31T18:00:00+07:00')), { open: false, lit: 7 });
    assert.deepEqual(countdown('2027-01-01', Date.parse('2026-12-31T17:00:00Z')), { open: true, lit: 7 });
  });
});

describe('the pages around the opening day', () => {
  const row = (page) => /<div class="bay-den"[^>]*>(.*?)<\/div>/.exec(page)[1];
  const lit = (page) => (row(page).match(/<i class="sang">/g) ?? []).length;
  const description = (page) => /<meta name="description" content="([^"]*)"/.exec(page)[1];

  test('no date (as shipped): "Sắp mở" with seven dark lamps and the line about them, nothing about hours or being open', () => {
    const r = build(shipped());
    const vi = ['Sắp <span class="lien">mở<i class="den"></i></span>', 'Đủ bảy ngọn đèn,<br>hôm sau quán mở cửa.'];
    const en = ['Opening <span class="lien">soon<i class="den"></i></span>', 'When all seven lamps are lit,<br>we open the next day.'];
    for (const [f, [title, line]] of [['index.html', vi], ['tim-quan.html', vi], ['en/index.html', en], ['en/find-us.html', en]]) {
      const m = main(r.page(f));
      assert.ok(m.includes(title), f);
      assert.ok(m.includes(line), f);
      assert.equal(lit(m), 0, f);
      assert.equal(row(m).match(/<i/g).length, 7, f);
      assert.doesNotMatch(m, /data-opening|class="sau"|class="gio"/, f);
    }
  });
  test('hours without an opening day stay off every page and out of the structured data', () => {
    const d = filled();
    d.opening.date = null;
    const r = build(d);
    for (const f of ['index.html', 'tim-quan.html', 'en/find-us.html']) assert.doesNotMatch(r.page(f), /16:00|23:30|class="gio"/, f);
    assert.equal(jsonLd(r.page('index.html')).openingHoursSpecification, undefined);
  });
  test('built four evenings before: the page already shows four lamps and the date; the other state waits hidden', () => {
    const m = main(build(filled(), shopTime(-4, '19:00')).page('index.html'));
    assert.equal(lit(m), 4);
    assert.match(m, /<div class="mo-cua" data-opening="2027-01-10"><div class="truoc">/);
    assert.match(m, /<div class="sau" hidden>/);
    assert.match(m, /Quán mở cửa ngày 10\/01\/2027\./);
    assert.match(m, /aria-label="Bảy ngọn đèn, 4 ngọn đã sáng"/);
  });
  test('built on the opening day: the real hours, and no "sắp mở" in the description any more', () => {
    const page = build(filled(), shopTime(0, '00:00')).page('index.html');
    assert.match(main(page), /<div class="truoc" hidden>/);
    assert.match(main(page), /<div class="sau">/);
    assert.match(main(page), /<th scope="row">Thứ Hai – Thứ Sáu<\/th><td>16:00–23:30<\/td>/);
    assert.match(main(page), /Ngày lễ: quán báo trên trang Zalo/);
    assert.doesNotMatch(description(page), /sắp mở/);
    assert.match(description(build(filled()).page('index.html')), /sắp mở/);
  });
  test('open, but no hours given: the page says the shop is open and shows no empty table', () => {
    const d = filled();
    d.hours = { rows: [], holidays: null };
    const m = main(build(d, shopTime(1, '10:00')).page('index.html'));
    assert.match(m, /Quán đã mở cửa\./);
    assert.doesNotMatch(m, /<table class="gio"/);
  });
  test('the structured data gives the hours only from the opening day on', () => {
    const ld = jsonLd(build(filled()).page('en/index.html'));
    assert.equal(ld.openingHoursSpecification.length, 2);
    for (const h of ld.openingHoursSpecification) assert.equal(h.validFrom, OPENING);
    assert.deepEqual(ld.openingHoursSpecification[1].dayOfWeek, ['https://schema.org/Saturday', 'https://schema.org/Sunday']);
  });
});
