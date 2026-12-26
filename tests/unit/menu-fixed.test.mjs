// The sample menu of the shop's brand book (thuc-don.json), written out here by hand and held against data/site.json.
// Every other test reads the data and checks the page against it; this one is the only place where a wrong price,
// a wrong cooking way or a lamp on the wrong dish is caught, because the data itself is what changed.
// A change of the menu on purpose means changing this table in the same commit (ISTQB: a fixed oracle for the test object).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shipped, build, main } from '../shop.mjs';

const WAYS = [
  ['luoc', 'Luộc', 'Boiled'],
  ['hap-sa', 'Hấp sả', 'Lemongrass'],
  ['xao-me', 'Xào me', 'Tamarind'],
  ['xao-bo-toi', 'Xào bơ tỏi', 'Garlic butter'],
  ['nuong-mo-hanh', 'Nướng mỡ hành', 'Scallion oil'],
  ['rang-muoi', 'Rang muối', 'Salt-roasted'],
  ['xao-dua', 'Xào dừa', 'Coconut'],
  ['nuong-tieu', 'Nướng tiêu', 'Black pepper'],
];
// [group, vi, en, drawing, price, unit, ways, the way to try]
const DISHES = [
  ['oc', 'Ốc hương', 'Sweet snails', 'oc-huong', 120000, undefined, ['hap-sa', 'xao-bo-toi', 'rang-muoi'], 'xao-bo-toi'],
  ['oc', 'Ốc móng tay', 'Razor clams', 'oc-mong-tay', 70000, undefined, ['xao-me', 'xao-bo-toi', 'nuong-mo-hanh'], 'xao-me'],
  ['oc', 'Ốc len', 'Mud creepers', 'oc-len', 70000, undefined, ['xao-me', 'xao-dua'], 'xao-dua'],
  ['oc', 'Ốc mỡ', 'Fat snails', 'oc-mo', 60000, undefined, ['luoc', 'xao-me', 'xao-bo-toi'], 'xao-me'],
  ['oc', 'Ốc bươu', 'Apple snails', 'oc-buou', 50000, undefined, ['luoc', 'hap-sa', 'nuong-tieu'], 'hap-sa'],
  ['so-ngheu', 'Nghêu', 'Clams', 'ngheu', 50000, undefined, ['hap-sa', 'xao-bo-toi'], 'hap-sa'],
  ['so-ngheu', 'Sò điệp', 'Scallops', 'so-diep', 70000, undefined, ['hap-sa', 'nuong-mo-hanh'], 'nuong-mo-hanh'],
  ['so-ngheu', 'Sò lông', 'Hairy cockles', 'so-long', 60000, undefined, ['luoc', 'xao-me', 'nuong-mo-hanh'], 'nuong-mo-hanh'],
  ['so-ngheu', 'Sò huyết', 'Blood cockles', 'so-huyet', 90000, undefined, ['luoc', 'rang-muoi'], 'rang-muoi'],
  ['cua-ghe', 'Ghẹ', 'Blue crab', 'ghe', 150000, 'kg', ['luoc', 'hap-sa', 'rang-muoi'], 'luoc'],
  ['cua-ghe', 'Cua đồng', 'Field crab', 'cua-dong', 80000, undefined, ['xao-me', 'rang-muoi'], 'rang-muoi'],
  ['an-kem', 'Rau muống xào tỏi', 'Garlic morning glory', 'rau-muong', 35000, undefined, [], null],
  ['an-kem', 'Bánh mì chấm sốt', 'Bread for the sauce', 'banh-mi', 5000, 'ổ', [], null],
  ['an-kem', 'Trà đá', 'Iced tea', 'tra-da', 5000, 'ly', [], null],
];
const TRY = ['Ốc hương', 'Ốc móng tay', 'Sò điệp', 'Ghẹ'];

test('the eight ways to cook, in the order of the board, with their English names', () => {
  assert.deepEqual(shipped().menu.ways.map((w) => [w.id, w.vi, w.en]), WAYS);
});
test('every dish: name, drawing, price, unit, ways and the way to try, as in the brand book', () => {
  const got = shipped().menu.categories.flatMap((c) => c.items.map((it) => [c.id, it.vi, it.en, it.art, it.price, it.unit, it.ways, it.top]));
  assert.deepEqual(got, DISHES, 'data/site.json differs from the sample menu of the brand book. If the shop changed its menu on purpose, change the table at the top of tests/unit/menu-fixed.test.mjs in the same commit.');
});
test('four dishes to try, the same four in the data and on the page, and the menu is still marked as a sample', () => {
  const d = shipped();
  assert.deepEqual(d.mustTry, TRY);
  assert.equal(d.menu.sample, true);
  assert.equal(d.menu.confirmed, true);
  const m = main(build(d).page('index.html'));
  const shown = [...m.matchAll(/<li id="thu-[a-z-]+"><span class="o-hinh">[^]*?<p class="ten">([^<]+)</g)].map((x) => x[1]);
  assert.deepEqual(shown, TRY);
});
test('prices on the menu page: the figures of the brand book, written with dots and "đ", Ghẹ per kg, the sides per plate, loaf or glass', () => {
  const r = build(shipped());
  const vi = r.page('thuc-don.html');
  for (const [, name, , , price, unit, ways] of DISHES) {
    const dots = `${price.toLocaleString('de-DE')}đ`;
    const small = { kg: '<small>/kg</small>', ổ: '<small>/ổ</small>', ly: '<small>/ly</small>' }[unit] ?? '';
    // a cooked dish is a card: name, English name, price; a side is a row
    if (ways.length) assert.ok(new RegExp(`<h4>${name}<small lang="en">[^<]*</small></h4><b class="gia">${dots.replace('.', '\\.')}${small}</b>`).test(vi), `${name} ${dots}`);
    else assert.ok(vi.includes(`<p class="ten">${name}<small lang="en">`), name);
    if (!ways.length) assert.ok(new RegExp(`<p class="ten">${name}<small lang="en">[^<]*</small></p><b class="gia">${dots.replace('.', '\\.')}${small}</b>`).test(vi), `${name} ${dots}`);
  }
  const en = r.page('en/menu.html');
  assert.match(en, /5\.000đ<small>\/glass<\/small>/);
  assert.match(en, /5\.000đ<small>\/loaf<\/small>/);
});
