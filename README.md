# Website Ốc Quỳnh Mai

Website tĩnh của quán **Ốc Quỳnh Mai** (quán **chưa mở cửa**), làm theo sổ nhận diện của quán. Không framework: `scripts/build.mjs` ghép dữ liệu với mẫu trang rồi ghi ra `dist/`. Địa chỉ: `https://ocquynhmai.ap.vn/` (GitHub Pages).

| Tiếng Việt | English | Nội dung |
|---|---|---|
| `index.html` | `en/index.html` | Câu mở đầu, bốn món **Nên thử**, danh sách **Mỗi món, mấy cách nấu** (mỗi món ghi rõ các cách nấu), **Sắp mở** với bảy ngọn đèn |
| `thuc-don.html` | `en/menu.html` | Từng món có hình riêng và các cách nấu ghi thành thẻ, ăn kèm |
| `ve-quan.html` | `en/about.html` | Về quán, ăn ốc thế nào, tám cách nấu |
| `tim-quan.html` | `en/find-us.html` | Cửa hàng: Sắp mở; khi có thì địa chỉ, giờ mở cửa, điện thoại, đường tới |
| `thong-tin.html` | `en/information.html` | Quán giữ thông tin thế nào; góp ý, khiếu nại |
| `404.html` | | Hai thứ tiếng, chạy đúng ở mọi độ sâu |

## Ba luật

1. **Không bịa.** Điều chưa biết để `null` (hoặc `[]`) trong dữ liệu; trang bỏ hẳn dòng đó. Chữ trong ngoặc vuông kiểu `[ĐỊA CHỈ]` coi như chưa có.
2. **Không sửa logo.** Bốn tệp `logo.svg`, `logo-tam-bien.svg`, `vong-xoan.svg`, `bieu-tuong.svg` giữ nguyên từng byte (kiểm bằng sha256) và chỉ nằm trên Nâu Đêm `#33201A`. Ở đầu trang rộng từ 270 px khi màn hình đủ chỗ.
3. **Vàng chỉ là ngọn đèn và thẻ “Nên thử”.** Trong thực đơn, thẻ vàng có dấu sao nói một điều: nên thử cách nấu này. Không viết “khách hay gọi”: quán chưa có khách.

Website không nhận đơn, không có biểu mẫu, không cookie, không công cụ theo dõi.

## Sửa thông tin: `data/site.json`

Sửa xong chạy `pnpm build`. Dữ liệu sai thì lệnh dừng lại và báo ô nào sai.

| Ô | Hiện ở đâu | Ghi chú |
|---|---|---|
| `opening.date` | Khối “Sắp mở”, trang Cửa hàng, dữ liệu cho Google | Ngày mở cửa, viết `"2027-01-10"`. `null`: bảy ngọn đèn đều tắt. Có ngày: bảy tối trước đó, mỗi tối lúc 18:00 giờ Việt Nam sáng thêm một ngọn; từ 0:00 ngày mở, khối này đổi sang giờ mở cửa. Nên dựng và đăng lại vào ngày mở để dòng mô tả trên Google bỏ chữ “sắp mở” |
| `hours.rows` | Như trên, chỉ từ ngày mở | `{ "days": [1,2,3,4], "vi": "Thứ Hai – Thứ Năm", "en": "Mon – Thu", "open": "16:00", "close": "23:30" }`; 0 là Chủ Nhật; giờ đóng nhỏ hơn giờ mở là qua nửa đêm. Chưa có `opening.date` thì giờ không hiện |
| `hours.holidays` | Dưới bảng giờ | `{ "vi": …, "en": … }` |
| `contact.address`, `mapsLink`, `phone`, `zaloOa`, `facebook`, `messenger`, `parking` | Cửa hàng, Thông tin, chân trang, nút Chỉ đường, nút liên hệ nổi | Điện thoại `0…` hoặc `+84…`; các đường dẫn phải là https của đúng dịch vụ |
| `contact.legalName` | Chân trang | |
| `story` | Về quán | `{ "vi": …, "en": … }`, cách đoạn bằng một dòng trống |
| `menu.sample` | Nhãn **MẪU** cạnh giá | `true` khi giá còn là mẫu; có giá thật thì `false` |
| `menu.confirmed` | Cả thực đơn | `false`: ẩn mọi món |
| `menu.categories[].items[]` | Thực đơn, danh sách món kèm cách nấu | `art` là hình `src/art/mon-<art>.svg` (mỗi món một hình, chưa có thì `null`); `price` tròn nghìn; `unit`: `kg`, `ly`, `ổ`, bỏ trống là đĩa; `ways` là mã trong `menu.ways`; `top` là cách nên thử |
| `mustTry` | “Nên thử” | Tối đa bốn món |
| `ordering.live` | Trang chủ, mục “Gọi món tại bàn” | `true` chỉ khi gọi món bằng mã QR trên bàn đã chạy thật ở quán |

Trong `tagline`, dấu `|` là chỗ xuống dòng. Câu chữ của trang nằm ở `src/templates/strings.mjs`.

## Lệnh

```sh
pnpm install
pnpm build            # data/site.json + src/ -> dist/
pnpm preview          # dựng rồi mở http://localhost:4173/
pnpm test             # dựng, kiểm liên kết, kiểm HTML, kiểm thử đơn vị, Playwright
pnpm og               # vẽ lại ảnh chia sẻ src/static/og.png
pnpm import-kit       # chép lại hình món, biểu tượng, dải đèn từ sổ nhận diện (không đụng tới logo)
node scripts/screenshots.mjs <thư mục> [home:390 thuc-don:1440 …]
```

Cài trình duyệt một lần: `pnpm exec playwright install chromium`.

| Kiểm thử | Chứng minh gì |
|---|---|
| `tests/unit` | Dữ liệu sai bị từ chối; từng thông tin có và không có; danh sách món và cách nấu khớp dữ liệu; bảy ngọn đèn ở mọi ranh giới; dấu vân tay của logo; trình kiểm liên kết; máy chủ xem thử; thực đơn mẫu ghim cứng trong `menu-fixed.test.mjs` (đổi món, giá hay cách nấu thì sửa cả bảng ở đầu tệp đó) |
| `tests/e2e` | Mọi trang hai thứ tiếng: axe-core không lỗi; bố cục từ 320 đến 3840 px và điện thoại nằm ngang, với dữ liệu đang dùng và với một quán giả đủ thông tin; trang chủ 390 px khớp số đo của bản vẽ; menu, tìm món, bàn phím, tắt JavaScript, điện thoại nằm ngang; CSP, không tải gì từ ngoài, không lưu gì; trang chủ dưới 900 kB |

## Kỹ thuật

- HTML tĩnh, một tệp CSS, hai mô-đun JavaScript nhỏ. CSP `default-src 'none'`, không script nội tuyến. Tắt JavaScript vẫn đọc được hết.
- Phông **Baloo 2** và **Be Vietnam Pro** (SIL OFL 1.1, giấy phép trong `licenses/`), tự host. Hình là SVG, mỗi tệp dưới 60 kB.
- Một giao diện cho mọi giờ. Mốc bố cục: 700 px, 1024 px; từ 1600 px cả trang phóng to theo bậc.
- `.github/workflows/test.yml` chạy kiểm thử cho pull request; `pages.yml` đăng trang khi bấm chạy tay. Có tên miền riêng thì đổi `site.baseUrl`, `site.basePath`, thêm `src/static/CNAME`.
