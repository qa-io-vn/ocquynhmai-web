// The build refuses data that would put a wrong or made-up fact on a page (ISTQB: decision table, boundaries per field).
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { build, shipped } from '../shop.mjs';

const dish = (d) => d.menu.categories[0].items[0];
const row = (r) => [{ days: [1], vi: 'Thứ Hai', en: 'Monday', open: '16:00', close: '23:00', ...r }];

describe('refused', () => {
  const cases = [
    ['a price while the menu is not confirmed', (d) => (d.menu.confirmed = false), /menu\.confirmed is false/],
    ['menu.sample as text', (d) => (d.menu.sample = 'no'), /menu\.sample/],
    ['ordering.live as text', (d) => (d.ordering = { live: 'true' }), /ordering\.live/],
    ['a booking form that does not exist', (d) => (d.booking = { live: true }), /booking\.live/],
    ['a recruitment form that does not exist', (d) => (d.recruitment = { live: true }), /recruitment\.live/],
    ['a price that is not whole thousands', (d) => (dish(d).price = 95500), /whole number of đồng/],
    ['a price of 0', (d) => (dish(d).price = 0), /whole number of đồng/],
    ['a price as text', (d) => (dish(d).price = '95k'), /whole number of đồng/],
    ['an unknown unit', (d) => (dish(d).unit = 'con'), /unit can only be "kg"/],
    ['a way not on the board', (d) => (dish(d).ways = ['chien-gion']), /one of menu\.ways/],
    ['a way without an icon', (d) => d.menu.ways.push({ id: 'chien-gion', vi: 'Chiên giòn', en: 'Fried' }), /no icon/],
    ['a way to try that is not one of its ways', (d) => (dish(d).top = 'luoc'), /top must be one of its ways/],
    ['a dish with no way but one to try', (d) => (d.menu.categories[3].items[0].top = 'luoc'), /top must be one of its ways/],
    ['a drawing that does not exist', (d) => (dish(d).art = 'tom-hum'), /must name a drawing/],
    ['a drawing used for two dishes', (d) => (dish(d).art = 'ngheu'), /already belongs/],
    ['two dishes with one name', (d) => (dish(d).vi = 'Nghêu'), /same name/],
    ['a must-try dish missing from the menu', (d) => (d.mustTry = ['Tôm hùm']), /mustTry/],
    ['five must-try dishes', (d) => (d.mustTry = ['Ốc hương', 'Ốc len', 'Ốc mỡ', 'Nghêu', 'Ghẹ']), /mustTry/],
    ['two categories with one id', (d) => (d.menu.categories[1].id = 'oc'), /used twice/],
    ['a category id with capitals', (d) => (d.menu.categories[0].id = 'Oc'), /needs an id/],
    ['an opening day written the Vietnamese way', (d) => (d.opening.date = '10/01/2027'), /opening\.date/],
    ['an opening day that does not exist', (d) => (d.opening.date = '2027-02-30'), /opening\.date/],
    ['an empty opening day', (d) => (d.opening.date = ''), /opening\.date/],
    ['a phone that is not a number', (d) => (d.contact.phone = 'gọi quán'), /contact\.phone/],
    ['a phone too short', (d) => (d.contact.phone = '0123456'), /contact\.phone/],
    ['a map link that is not Google Maps', (d) => (d.contact.mapsLink = 'https://example.com/map'), /mapsLink/],
    ['an http map link', (d) => (d.contact.mapsLink = 'http://maps.app.goo.gl/x'), /mapsLink/],
    ['a Zalo link elsewhere', (d) => (d.contact.zaloOa = 'https://zalo.example/x'), /zaloOa/],
    ['a Facebook link elsewhere', (d) => (d.contact.facebook = 'https://fb.example/x'), /facebook/],
    ['a script as Messenger link', (d) => (d.contact.messenger = 'javascript:alert(1)'), /messenger/],
    ['a Messenger look-alike', (d) => (d.contact.messenger = 'https://m.me.evil.example/x'), /messenger/],
    ['an empty address text (use null)', (d) => (d.contact.address = '  '), /contact\.address/],
    ['a missing contact field', (d) => delete d.contact.parking, /contact\.parking must be present/],
    ['hours at 24:00', (d) => (d.hours.rows = row({ close: '24:00' })), /HH:MM/],
    ['hours on day 7', (d) => (d.hours.rows = row({ days: [7] })), /days 0/],
    ['a day in two rows', (d) => (d.hours.rows = [...row(), ...row({ days: [1, 2] })]), /two rows/],
    ['opening and closing at the same time', (d) => (d.hours.rows = row({ close: '16:00' })), /same time/],
    ['an hours row without an English label', (d) => (d.hours.rows = row({ en: undefined })), /labels/],
    ['a base URL without https', (d) => (d.site.baseUrl = 'http://x.github.io/ocquynhmai-web/'), /baseUrl/],
    ['a base path that does not match the base URL', (d) => (d.site.basePath = '/khac/'), /end with site\.basePath/],
    ['a tagline without English', (d) => delete d.tagline.en, /tagline/],
  ];
  for (const [name, change, message] of cases) {
    test(name, () => {
      const d = shipped();
      change(d);
      const r = build(d);
      assert.equal(r.ok, false, 'the build should refuse this data');
      assert.match(r.out, message);
    });
  }
});

describe('accepted (just inside the boundary)', () => {
  test('phones with 0 and +84, spaces and dots', () => {
    for (const phone of ['0900 000 000', '+84 900 000 000', '0900.000.000', '02400000000']) {
      const d = shipped();
      d.contact.phone = phone;
      assert.equal(build(d).ok, true, phone);
    }
  });
  test('a leap day, hours 00:00–23:59, an overnight row, a dish without a drawing yet', () => {
    const d = shipped();
    d.opening.date = '2028-02-29';
    d.hours.rows = [...row({ open: '00:00', close: '23:59' }), ...row({ days: [2], close: '01:00' })];
    dish(d).art = null;
    const r = build(d);
    assert.equal(r.ok, true, r.out);
    assert.match(r.page('thuc-don.html'), /<li id="mon-oc-huong"><h4>/);
  });
});
