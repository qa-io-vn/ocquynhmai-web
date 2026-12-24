// What the tests share: the shipped data, a synthetic shop with every fact filled (none of them real), and a build of either.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const shipped = () => JSON.parse(readFileSync(path.join(root, 'data', 'site.json'), 'utf8'));

/** The opening day of the synthetic shop, a Sunday. */
export const OPENING = '2027-01-10';
/** A shop time (UTC+7) so many days from the opening day. */
export const shopTime = (daysFromOpening, hhmm) => new Date(Date.parse(`${OPENING}T${hhmm}:00+07:00`) + daysFromOpening * 86_400_000);

/** Every fact filled, long ones on purpose, real prices, ordering at the table live. */
export function filled() {
  const d = shipped();
  d.opening.date = OPENING;
  d.contact = {
    address: 'Số 123 Đường Thử Thật Dài, Phường Thử Nghiệm, Thành phố Thử',
    mapsLink: 'https://maps.app.goo.gl/thu123',
    phone: '0900 000 000',
    zaloOa: 'https://zalo.me/0000000000',
    facebook: 'https://facebook.com/trang-thu-ten-that-dai',
    messenger: 'https://m.me/trang-thu',
    parking: 'Gửi xe máy trước cửa quán, ô tô gửi ở bãi đối diện',
    legalName: 'Hộ kinh doanh Thử Tên Dài',
  };
  d.hours = {
    rows: [
      { days: [1, 2, 3, 4, 5], vi: 'Thứ Hai – Thứ Sáu', en: 'Monday – Friday', open: '16:00', close: '23:30' },
      { days: [6, 0], vi: 'Thứ Bảy, Chủ Nhật', en: 'Saturday, Sunday', open: '15:00', close: '00:30' },
    ],
    holidays: { vi: 'quán báo trên trang Zalo', en: 'posted on our Zalo page' },
  };
  d.story = { vi: 'Đoạn chuyện thử thứ nhất.\n\nĐoạn thứ hai.', en: 'First test paragraph.\n\nSecond one.' };
  d.ordering.live = true;
  d.menu.sample = false;
  return d;
}

const tmp = mkdtempSync(path.join(tmpdir(), 'oqm-'));
let n = 0;
/** Builds `data` as if it were `now`; returns { ok, out, dist, page(file), files }. */
export function build(data, now = shopTime(-30, '10:00')) {
  const file = path.join(tmp, `site-${++n}.json`);
  const dist = path.join(tmp, `dist-${n}`);
  writeFileSync(file, JSON.stringify(data));
  const page = (f) => readFileSync(path.join(dist, f), 'utf8');
  try {
    const out = execFileSync(process.execPath, ['scripts/build.mjs'], { cwd: root, env: { ...process.env, SITE_DATA: file, DIST_DIR: dist, BUILD_NOW: now.toISOString() }, stdio: 'pipe' }).toString();
    return { ok: true, out, dist, page, files: readdirSync(dist, { recursive: true }).map((f) => String(f).replaceAll('\\', '/')) };
  } catch (e) {
    return { ok: false, out: e.stderr.toString(), dist };
  }
}
export const html = (built) => built.files.filter((f) => f.endsWith('.html'));
/** The page's part between <main> and </main>. */
export const main = (page) => page.split('<main')[1].split('</main>')[0];
export const jsonLd = (page) => JSON.parse(/<script type="application\/ld\+json">([^<]+)<\/script>/.exec(page)[1]);
