# Ốc Quỳnh Mai website

Static website for **Ốc Quỳnh Mai**, an evening snail bar (quán ốc) where guests order at the table by scanning the QR code on it. Built from the owner-approved design kit, direction **"Biển Sơn Tay"** (hand-painted signboard), in `FNB/brands/ocquynhmai/design/kit` (`website.html`, `website.png`, `website-en.png`, `theme.json`, `logo/`, `copy-vi.md`).

**Status:** local only. No GitHub repository exists yet and nothing is published. The planned address is a free GitHub Pages one, `https://qa-io-vn.github.io/ocquynhmai-web/` (`site.baseUrl` / `site.basePath` in `data/site.json`), until the shop's own `.vn` name is bought.

Eight pages plus a 404:

| Tiếng Việt | English | What |
|---|---|---|
| `index.html` | `en/index.html` | Hero (neon mark over the signboard), must-try dishes, how table-QR ordering works, hours and map, contact |
| `thuc-don.html` | `en/menu.html` | Dish groups, cooking-style chips (the favourite has the Vỏ chanh dot), prices |
| `ve-quan.html` | `en/about.html` | The stacked logo, what the shop is, the story, three values |
| `tim-quan.html` | `en/find-us.html` | Map, address, hours, phone, parking, directions and call buttons |
| `404.html` | | Both languages; works from any depth (`<base href="site.basePath">`) |

- Plain static output: HTML, one CSS file, two tiny vanilla scripts (`theme.js` in the head, `site.js` deferred). No framework, no tracker, nothing loaded from outside the site, nothing sent anywhere (CSP: `default-src 'none'`, `connect-src 'none'`, `form-action 'none'`).
- **Fonts:** the kit sets every screen in the device's own font (Android Roboto, iPhone SF, Windows Segoe UI) and draws the signboard lettering as SVG outlines, so the site loads no web font at all (not even Google Fonts). If the owner later wants one font everywhere, the kit says: an open font with full Vietnamese, self-hosted and subset, different from the café's.
- Relative links everywhere, so it works under a sub-path (the only root-absolute URL is the `<base>` on `404.html`).
- 360 px phones to 1440 px desktops, WCAG 2.2 AA in both themes, keyboard friendly, skip link, 44 px touch targets, `prefers-reduced-motion` respected. Without JavaScript everything still shows (the phone menu is simply open).
- **Evening theme:** from `site.darkFrom` (17:30) to `site.darkTo` (05:00) shop time (Asia/Ho_Chi_Minh, whatever the visitor's time zone) the page switches to the kit's dark theme (Bảng đen ground, Ớt chín accent), as the kit's phone mock-up shows.
- Vietnamese first; every page has its English twin, reached by the VI / EN switch in the header (the kit's toggle), with `hreflang` alternates.
- schema.org `Restaurant` data that says only what `data/site.json` knows: address, phone, map, hours and menu appear only once they are filled in.

## Commands

```sh
pnpm install
pnpm build          # data/site.json + src/ -> dist/
pnpm serve          # http://localhost:4173/ocquynhmai-web/  (serves dist/ under site.basePath, as GitHub Pages does)
pnpm preview        # build, then serve
pnpm test           # build, link check, HTML validation, unit tests, Playwright (smoke, a11y, behaviour, security)
```

On this PC (portable Node, pnpm through npx):

```sh
export PATH="$(cygpath -u "$LOCALAPPDATA")/fnb-node/node-v22.23.5-win-x64:$PATH"
cd "D:/Working place/Projects/ocquynhmai-web"
npx -y pnpm@9.15.3 install && npx -y pnpm@9.15.3 preview
# then open http://localhost:4173/ocquynhmai-web/
```

| Check | Command | What it proves |
|---|---|---|
| Build | `pnpm build` | `data/site.json` is refused if it would show a wrong or made-up fact (a price before the menu is confirmed, a phone that is not a number, a non-Google map link, a day in two hours rows …) |
| Links | `pnpm check:links` | Every link, asset, `#id`, CSS `url()`, canonical, `hreflang`, sitemap and Open Graph URL resolves inside `dist/`; no root-absolute link; no orphan file; every `<img>` has `alt`, `width`, `height` |
| HTML | `pnpm check:html` | `html-validate` (recommended rules) on every page |
| Unit | `pnpm test:unit` | The build's data checks as a decision table, its output with the committed data and a filled synthetic data file, escaping, and the link checker catching one fault at a time |
| End to end | `pnpm test:e2e` | Every page in both languages at 360 and 1440 px, day and evening theme: axe-core finds nothing (not even minor); structure and metadata; phone menu, language switch, menu groups; the evening theme's boundaries; the "open now" logic across midnight; placeholders instead of facts; no order button; CSP and no third party |

Install the browser once with `pnpm exec playwright install chromium`.

## Content: `data/site.json`

Everything a guest reads that is not part of the design comes from `data/site.json`; the words of the interface are in `src/templates/strings.mjs` (from the kit's `copy-vi.md`). The colours are the kit's `theme.json`, copied to `data/theme.json` and turned into CSS custom properties by the build.

### Facts still missing (the page shows "đang cập nhật" / "coming soon")

The shop has not given these yet. **Never put in a guess**: until a value is known it stays `null` and the page shows the yellow-chalk place-holder.

| Key | What | Notes |
|---|---|---|
| `contact.address` | Street address | Also feeds the map link if `mapsLink` is empty |
| `contact.mapsLink` | The shop's Google Maps share link (`https://maps.app.goo.gl/…`) | Turns on "Chỉ đường Google Maps" |
| `contact.phone` | Phone, e.g. `0912 345 678` | Becomes a tap-to-call link |
| `contact.zaloOa`, `contact.facebook` | `https://zalo.me/…`, `https://facebook.com/…` | Zalo also turns on "Đặt bàn nhóm đông: nhắn Zalo trước" |
| `contact.parking` | Where to park | |
| `contact.legalName` | Registered household business name | Footer |
| `hours.rows` | `{ "days": [1,2,3,4], "vi": "Thứ Hai – Thứ Năm", "en": "Mon – Thu", "open": "16:00", "close": "23:30" }` | Days 0 = Sunday … 6. A `close` not after `open` runs past midnight. Turns on the "Đang mở · đến …" line. The kit's 16:00–23:30 / 01:00 are samples only |
| `hours.holidays` | `{ "vi": …, "en": … }` | |
| `story` | `{ "vi": …, "en": … }` | The owner's own story for Về quán |
| `menu` | Dish names, prices, ways | See below |

### The menu

`menu.categories[].items[]`: `vi`, `en`, `art` (drawing `src/art/dia-<art>.svg`: `oc`, `ngheu`, `so`, `cua`, `rau`, `banhmi`, `tra`, `chanh`), `price` (whole đồng, e.g. `95000`, or `null`), optional `"unit": "kg"`, `ways` (from `menu.ways`) and `top` (the favourite). The dishes in the file are the kit's **draft** list; every price is `null`.

When the owner confirms the menu: enter the real dishes and prices, then set `"confirmed": true`. The build refuses a price while `confirmed` is `false`, and the draft notice on the menu page disappears once it is `true`. `mustTry` names up to four dishes for the home page.

### Waiting for the owner to confirm before they are written

- "Giá đã gồm muối ớt chanh" and "Muối ớt chanh trên bàn" (kit `copy-vi.md`): left out until confirmed.
- Beer: the kit's menu has "Bia chai" and taglines with beer; both are left out (alcohol advertising rules, Zalo content rules) until the owner has checked.
- "Trả tiền tại quầy khi về" (pay at the counter) is from the kit's ordering flow.

## Art

`src/art/` holds the kit's drawings as standalone SVG (signboard with and without the line under the name, the mark, the neon mark for the dark hero only, the cream letters for the footer, the stacked lockup, the food plates, the drawn map, the sample QR with its "MÃ MẪU · KHÔNG QUÉT ĐƯỢC" band, the chalk pattern). `src/static/` holds the favicons (the small mark; the guest app icon) and `og.png`.

- `node scripts/import-kit.mjs [kit folder]` writes them again from the kit's `_src/lib.mjs` (run it only when the kit changes, then commit).
- `node scripts/make-og.mjs` renders the 1200×630 share image.

The map is a drawing, labelled as such ("Bản đồ thật: đang cập nhật"); the QR on the table card is a sample that does not scan. Real table codes are made by the ordering platform per table; there is no ordering address yet, so the site has **no order button**: it explains that guests scan the code on their table.

## Publishing (not done; the owner decides)

1. Create the GitHub repository (planned: `ocquynhmai-web`, public, Pages from Actions).
2. `.github/workflows/test.yml` runs every check on pull requests. `.github/workflows/pages.yml` deploys **only when run by hand**; add `push: branches: [main]` to deploy on every push.
3. When the shop's own domain exists: set `site.baseUrl` to `https://<domain>/` and `site.basePath` to `/`, add `src/static/CNAME`, and point the DNS at GitHub Pages.
