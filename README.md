# Website Ốc Quỳnh Mai

Website tĩnh của quán **Ốc Quỳnh Mai**, làm theo concept **“Nở về đêm”** xây quanh logo chủ quán chọn ngày 22/12/2026, trong `FNB/brands/ocquynhmai/design/identity` (`guide/`, `logo/`, `theme.json`, `logo-xoan/concept/`). Đĩa món, phông, luồng màn hình và câu chữ vẫn lấy từ `design/kit-v2`.

**Quy tắc logo: không sửa.** Logo (vòng xoắn cam, đốm đèn vàng, tên quán, câu “Ốc ngon nở về đêm”) chỉ có một bản, một bộ màu, và luôn nằm trên Nâu Đêm `#33201A`: đầu trang, băng đầu trang chủ và chân trang màu nâu cả ngày lẫn tối; trên trang sáng thì logo nằm trong tấm biển nâu. Bài kiểm tra đơn vị giữ dấu vân tay của nét vẽ, bài kiểm tra đầu cuối kiểm nền dưới logo ở mọi trang.

**Tình trạng:** địa chỉ dự kiến là `https://qa-io-vn.github.io/ocquynhmai-web/` (GitHub Pages miễn phí; `site.baseUrl` / `site.basePath` trong `data/site.json`), cho tới khi quán có tên miền `.vn` riêng.

Bốn trang, mỗi trang có bản tiếng Việt và tiếng Anh, cộng trang 404:

| Tiếng Việt | English | Nội dung |
|---|---|---|
| `index.html` | `en/index.html` | Băng đầu trang dưới dây đèn (vòng xoắn của logo trên Nâu Đêm và họa tiết mờ, các cách làm; phần dưới nền kem ban ngày, Nâu Thẫm buổi tối), món phải thử, ghé quán (giờ, địa chỉ, bản đồ, liên hệ: chỉ khi đã có) |
| `thuc-don.html` | `en/menu.html` | Nhóm món, cách làm (chấm Vàng Đèn là cách hay gọi nhất), giá, dòng ghi chú giá |
| `ve-quan.html` | `en/about.html` | Vòng xoắn của logo trên ô Nâu Đêm, giới thiệu quán, câu chuyện (khi có), các điểm của quán |
| `tim-quan.html` | `en/find-us.html` | Trang **Cửa hàng** / *Our shop*: địa chỉ, giờ mở cửa, điện thoại, gửi xe, nút chỉ đường và gọi quán (khi có); khi chưa có bản đồ thì biển hiệu (logo trong tấm biển nâu) đứng cạnh thẻ giờ mở cửa, từ 900 px trở xuống thì nằm dưới thẻ |
| `404.html` | | Hai thứ tiếng; chạy đúng ở mọi độ sâu (`<base href="site.basePath">`) |

Trên mọi trang: **tìm món** ở đầu trang (nút kính lúp; gõ không dấu vẫn tìm được, tìm ngay trong trang, không gửi gì đi; toàn màn hình trên điện thoại; chỉ có khi thực đơn đã xác nhận) và **nút liên hệ nổi** (gọi, Zalo, Messenger, chỉ đường: chỉ những kênh đã có trong `data/site.json`; chưa kênh nào thì không có nút).

Các trang Ưu đãi, Tin tức, Tuyển dụng, Đặt bàn, trang từng món và đánh giá khách đã có thiết kế trong `kit-v2/prototype/` nhưng **chưa** lên website: chỉ làm khi có dữ liệu thật. Các cờ `ordering.live`, `booking.live`, `recruitment.live` đều `false`; bản dựng từ chối `booking.live` / `recruitment.live` bằng `true` vì website chưa có biểu mẫu (cần hệ thống nhận và thông báo bảo mật trước).

## Không bịa thông tin

Quán chưa đưa địa chỉ, giờ mở cửa, số điện thoại, Zalo, Facebook, chỗ gửi xe, tên hộ kinh doanh hay câu chuyện. Các ô đó trong `data/site.json` đang **để trống** (`null` hoặc `[]`), và trang web **ẩn hẳn** phần cần thông tin đó: không có chữ “đang cập nhật” / “coming soon”, không có nhãn vàng, không có số mẫu. Chỉ trang **Tìm quán** có một dòng “Địa chỉ và giờ mở cửa: quán sẽ đăng sớm.” cạnh biển hiệu, để trang không trống trơn. (Nếu thực đơn chưa xác nhận, trang Thực đơn cũng chỉ có một dòng như vậy.)

Khi điền một ô, phần tương ứng **tự hiện ra** ở lần dựng sau. Chữ trong ngoặc vuông kiểu `[SĐT]` hay `[ĐỊA CHỈ THẬT]` được coi như còn trống, nên lỡ chép từ bộ thiết kế sang cũng không lọt lên trang.

**Thực đơn:** chủ quán cho phép đăng danh sách món của bộ thiết kế với **giá tham khảo** (2026-12-04), nên `menu.confirmed` là `true` và dưới thực đơn, dưới “Món phải thử” có dòng `menu.note`: “Giá tham khảo, có thể thay đổi theo mùa.”

## Điền thông tin của quán: `data/site.json`

Chỉ sửa tệp này. Sửa xong chạy `pnpm build` (xem phần Lệnh). Nếu tệp có chỗ sai (số điện thoại không đúng dạng, giờ viết sai, có giá khi thực đơn chưa xác nhận…), lệnh dựng **dừng lại và báo ô nào sai**, không đăng trang sai.

| Ô | Hiện ở đâu khi điền | Ghi chú |
|---|---|---|
| `contact.address` | Trang chủ (thẻ Ghé quán, bản đồ vẽ), Tìm quán, chân trang; nút **Chỉ đường** ở đầu trang | Viết đầy đủ như trên Google Maps |
| `contact.mapsLink` | Nút Chỉ đường, nhãn trên bản đồ | `https://maps.app.goo.gl/…` (Google Maps → Chia sẻ → Sao chép đường liên kết). Để trống thì nút tìm theo `address` |
| `contact.phone` | Thẻ **Gọi quán**, Tìm quán, chân trang | Dạng `0…` hoặc `+84…`, cho phép dấu cách và dấu chấm |
| `contact.zaloOa` | Thẻ Zalo OA, nút Zalo ở Tìm quán, thẻ “Đặt bàn nhóm đông: nhắn Zalo trước” | Phải bắt đầu bằng `https://zalo.me/` |
| `contact.facebook` | Thẻ Facebook | `https://facebook.com/…` |
| `contact.parking` | Tìm quán | |
| `contact.legalName` | Chân trang | Tên hộ kinh doanh như trên giấy phép |
| `hours.rows` | Bảng giờ, dòng “Đang mở · đến …” ở trang chủ và Tìm quán, dữ liệu cho Google | Mỗi dòng: `{ "days": [1,2,3,4], "vi": "Thứ Hai – Thứ Năm", "en": "Mon – Thu", "open": "16:00", "close": "23:30" }`. `days`: 0 = Chủ Nhật … 6 = Thứ Bảy; mỗi ngày chỉ ở một dòng; giờ đóng không sau giờ mở nghĩa là qua nửa đêm. Giờ 16:00–23:30 / 01:00 trong bộ thiết kế chỉ là ví dụ |
| `hours.holidays` | Dòng “Ngày lễ” dưới bảng giờ | `{ "vi": …, "en": … }` |
| `story` | Trang Về quán | `{ "vi": …, "en": … }`; cách đoạn bằng một dòng trống (`\n\n`) |

Ô nào chưa có thì để `null` (hoặc `[]` với `hours.rows`).

### Thực đơn: `menu`

- `menu.categories[].items[]`: `vi`, `en`, `art` (hình `src/art/dia-<art>.svg`: `oc`, `ngheu`, `so`, `cua`, `rau`, `banhmi`, `tra`, `chanh`), `price` (đồng, số tròn nghìn, ví dụ `95000`), tùy chọn `"unit": "kg"` (Ghẹ đang tính theo kg), `ways` (lấy trong `menu.ways`) và `top` (cách hay gọi nhất).
- `mustTry`: tối đa bốn tên món cho “Món phải thử” ở trang chủ.
- `menu.note`: `{ "vi": …, "en": … }`, một dòng nhỏ dưới thực đơn và dưới “Món phải thử”. Để `null` thì không hiện.

### Hai công tắc

| Công tắc | Đang là | Khi đổi |
|---|---|---|
| `menu.confirmed` | `true` (danh sách món của bộ thiết kế, giá tham khảo do chủ quán cho phép) | `false`: trang **ẩn** danh sách món, thẻ “Món phải thử” và các chip cách làm từng món; trang Thực đơn chỉ còn dòng “Thực đơn và giá: quán sẽ đăng sớm.”; nút ở trang chủ dẫn sang Về quán. Lệnh dựng từ chối mọi giá khi công tắc là `false` |
| `ordering.live` | `false` | `true` **chỉ khi** gọi món bằng mã QR trên bàn đã chạy thật ở quán: hiện lại mục “Gọi món tại bàn bằng QR” (ba bước, thẻ bàn minh họa), câu “Ngồi xuống, quét mã trên bàn là gọi được món.” ở trang chủ, thẻ “Gọi món ngay tại bàn” ở Về quán, tiêu đề và mô tả trang chủ có nhắc QR. Website vẫn không nhận đơn |

Năm cách làm ở băng đầu trang (Luộc, Hấp sả, Xào me, Xào bơ tỏi, Nướng mỡ hành) là phong cách chung của quán ốc nên luôn hiện.

### Chờ chủ quán xác nhận trước khi đăng

Những câu dưới đây có trong bộ thiết kế nhưng **không** có trên trang, vì là lời hứa quán chưa xác nhận:

- “Ốc nóng, ngồi tới khuya.” / “Hot snails, stay till late.” (khẩu hiệu cũ; nói về giờ mở cửa) và thẻ “Ngồi tới khuya · Đi nhóm, đi gia đình đều có chỗ.”. Khẩu hiệu đang dùng là câu trung tính: “Ốc, sò, nghêu, cua ghẹ – nấu theo cách bạn chọn.”
- Giới thiệu cũ ở Về quán: “quán ốc vỉa hè buổi tối: bàn nhựa, đĩa men, bảng giá viết phấn và rổ chanh ớt trên bàn”.
- “Giá đã gồm muối ớt chanh” và “Muối ớt chanh trên bàn”.
- Bia: thực đơn của bộ thiết kế có “Bia chai” và khẩu hiệu có bia; cả hai để ngoài (luật quảng cáo rượu bia, quy định nội dung Zalo) cho tới khi chủ quán kiểm tra.
- “Trả tiền tại quầy khi về” và mọi câu về gọi món bằng QR: chỉ hiện khi `ordering.live` là `true`.
- “Đến bằng xe máy là tiện nhất.” chỉ hiện khi đã có địa chỉ.
- “Mỗi món có vài cách làm, chọn khi gọi, cùng giá.” hiện cùng thực đơn (theo bộ thiết kế); nếu quán tính giá khác nhau theo cách làm thì sửa câu này trong `src/templates/strings.mjs`.

## Kỹ thuật

- HTML tĩnh, một tệp CSS, hai tệp JavaScript nhỏ (`theme.js` trong `<head>`, `site.js` chạy sau). Không framework, không công cụ theo dõi, không tải gì từ bên ngoài, không gửi gì đi (CSP: `default-src 'none'`, `font-src 'self'`, `connect-src 'none'`, `form-action 'none'`).
- Phông **Baloo 2** (tiêu đề) và **Be Vietnam Pro** (chữ thường), SIL OFL 1.1 (giấy phép trong `licenses/`), tệp woff2 latin + vietnamese **tự host** trong `src/fonts/` (CSP `font-src 'self'`); bản dựng chỉ chép những tệp CSS dùng. Logo là nét vẽ SVG (chữ lấy nét từ Baloo 2 ExtraBold, dòng món từ Be Vietnam Pro ExtraBold): hiển thị không cần phông.
- `site.webmanifest` (CSP `manifest-src 'self'`) với biểu tượng app khách 192 và 512 px.
- Liên kết tương đối ở mọi nơi nên chạy được dưới đường dẫn con (riêng `404.html` có `<base>`).
- Từ điện thoại 360 px đến máy tính 1440 px, WCAG 2.2 AA ở cả hai giao diện, dùng được bằng bàn phím, có liên kết “Bỏ qua”, vùng bấm tối thiểu 44 px, tôn trọng `prefers-reduced-motion`. Tắt JavaScript vẫn xem được hết.
- **Giao diện buổi tối:** từ `site.darkFrom` (17:30) đến `site.darkTo` (05:00) giờ Việt Nam (dù khách ở múi giờ nào), trang chuyển sang nền Nâu Thẫm của bộ thiết kế, màu nhấn Cam Chín, logo bản nền tối. Đây chỉ là giao diện, không nói gì về giờ mở cửa.
- Dữ liệu schema.org `Restaurant` chỉ nói những gì `data/site.json` có: địa chỉ, điện thoại, bản đồ, giờ mở cửa chỉ xuất hiện khi đã điền.

## Lệnh

```sh
pnpm install
pnpm build          # data/site.json + src/ -> dist/
pnpm serve          # http://localhost:4173/ocquynhmai-web/  (phục vụ dist/ dưới site.basePath như GitHub Pages)
pnpm preview        # dựng rồi phục vụ
pnpm test           # dựng, kiểm tra liên kết, kiểm tra HTML, kiểm thử đơn vị, Playwright
node scripts/screenshots.mjs <thư mục>   # ảnh chụp trang chủ, thực đơn, tìm quán ở 360 và 1440 px, trang chủ buổi tối
```

Trên máy này (Node portable, pnpm qua npx):

```sh
export PATH="$(cygpath -u "$LOCALAPPDATA")/fnb-node/node-v22.23.5-win-x64:$PATH"
cd "D:/Working place/Projects/ocquynhmai-web"
npx -y pnpm@9.15.3 install && npx -y pnpm@9.15.3 preview
```

| Kiểm tra | Lệnh | Chứng minh gì |
|---|---|---|
| Dựng | `pnpm build` | `data/site.json` bị từ chối nếu sẽ đưa lên trang một thông tin sai hoặc bịa (giá khi thực đơn chưa xác nhận, số điện thoại không phải số, bản đồ không phải Google Maps, một ngày nằm ở hai dòng giờ, `ordering.live` không phải true/false, Messenger không phải `https://m.me/`, `booking.live` / `recruitment.live` khác `false` …) |
| Liên kết | `pnpm check:links` | Mọi liên kết, tệp, `#id`, `url()` trong CSS, canonical, `hreflang`, sitemap, Open Graph đều có trong `dist/`; không liên kết bắt đầu bằng `/`; không tệp thừa; mọi `<img>` có `alt`, `width`, `height` |
| HTML | `pnpm check:html` | `html-validate` trên mọi trang |
| Đơn vị | `pnpm test:unit` | Bảng quyết định cho dữ liệu; dữ liệu đang dùng; dữ liệu trống hẳn (mọi phần ẩn, không chữ “đang cập nhật”, không tên món nháp, không mục gọi món QR); dữ liệu đầy đủ với hai công tắc bật (mọi phần hiện); bảng quyết định hai công tắc; thoát ký tự; trình kiểm tra liên kết (kể cả địa chỉ trong phần mô tả cho máy tìm kiếm, JSON-LD); máy chủ xem thử chỉ phát tệp nằm trong thư mục đã dựng (thử leo ra ngoài bằng `..` viết đủ kiểu) |
| Đầu cuối | `pnpm test:e2e` | Mọi trang hai thứ tiếng ở 360 và 1440 px, ngày và tối: axe-core không lỗi nào; cấu trúc, metadata; menu điện thoại, đổi ngôn ngữ, nhóm món (dấu “đang đọc” theo người đọc khi cuộn xuống, cuộn lên và ở cuối trang; địa chỉ lạ sau dấu # không làm gì; trên điện thoại tiêu đề nhóm dừng dưới dải nhóm món); tìm món (có dấu, không dấu, chữ hoa, tiếng Anh, không thấy, ô trống, chèn mã); phông tự host; manifest; ranh giới giao diện tối; logic “đang mở” qua nửa đêm; không chữ “đang cập nhật” / “coming soon” / “mẫu”; không nút đặt món; CSP, không bên thứ ba; bố cục ở 27 bề ngang từ 320 đến 3840 px, với dữ liệu đang dùng và với một quán giả điền đủ mọi thông tin: không cuộn ngang, không gì nằm ngoài màn hình, đầu trang một hàng (nút menu tới 1023 px), món phải thử hai hoặc bốn cột bằng nhau, khoảng giờ mở cửa và số điện thoại không gãy dòng, đường dẫn liên hệ không bị cắt giữa chữ, màn hình lớn từ 1600 px phóng to theo bậc |

Cài trình duyệt một lần: `pnpm exec playwright install chromium`.

## Hình vẽ

`src/art/` chứa hình dưới dạng SVG (logo, logo trong tấm biển nâu, vòng xoắn rời, biểu tượng, họa tiết cho băng đầu trang, nét sóng dưới tiêu đề, các đĩa món, dây đèn của băng đầu trang chủ, bản đồ vẽ, mã QR minh họa không quét được). `src/fonts/` chứa phông, `src/static/` chứa favicon, biểu tượng app và `og.png`.

- `node scripts/import-kit.mjs [thư mục design]` chép logo và biểu tượng (`design/identity/logo/`), bảng màu (`design/identity/theme.json` → `data/theme.json`), vẽ họa tiết từ cùng vòng xoắn (`identity/tools/xoan.mjs`), và chép đĩa món, phông, giấy phép phông từ `design/kit-v2` (nét viền xanh cũ đổi sang nâu). Chỉ chạy khi bộ thiết kế đổi, rồi commit.
- `node scripts/make-og.mjs` vẽ ảnh chia sẻ 1200×630 (logo, dòng món, vòng xoắn lớn mờ: không nói gì các trang chưa nói).

Bản đồ là hình vẽ, ghi rõ là minh họa, và chỉ hiện khi đã có địa chỉ hoặc đường dẫn Google Maps. Mã QR thật của từng bàn do nền tảng gọi món tạo; website **không có nút đặt món**.

## Đăng trang

1. Kho GitHub dự kiến: `ocquynhmai-web` (public, Pages từ Actions).
2. `.github/workflows/test.yml` chạy mọi kiểm tra cho pull request. `.github/workflows/pages.yml` chỉ đăng **khi bấm chạy tay**; thêm `push: branches: [main]` để đăng mỗi lần push.
3. Khi có tên miền riêng: đặt `site.baseUrl` là `https://<tên miền>/`, `site.basePath` là `/`, thêm `src/static/CNAME`, trỏ DNS về GitHub Pages.
