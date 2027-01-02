# WeChoice Awards 2026

Link xem: https://zungcan84.github.io/wca-2026-warmup/

## Lấy code ở đâu

| Cần gì | Lấy ở |
|---|---|
| Giai đoạn 1 (nhận đề cử), bản chốt | nhánh [`giai-doan-1`](https://github.com/zungcan84/wca-2026-warmup/tree/giai-doan-1) |
| Giai đoạn 2 (bình chọn), bản mới nhất, đang làm | nhánh [`hero-giai-doan-2`](https://github.com/zungcan84/wca-2026-warmup/tree/hero-giai-doan-2), **chưa gộp vào `main`** |

- Sửa lỗi giai đoạn 1 thì sửa trên `giai-doan-1`. Lỗi đó còn ở giai đoạn 2 thì sửa thêm trên `hero-giai-doan-2`.
- Link xem ở trên chạy theo `main`, nên chưa có các phần mới của giai đoạn 2.
- Mỗi lần bàn giao giai đoạn 2 sẽ có một dòng trong bảng **Mốc bàn giao** ở cuối file. Dev lấy đúng commit trong bảng, không lấy giữa chừng.

## Các trang

| Trang | HTML | SCSS | JS | Ảnh | Figma | Trạng thái |
|---|---|---|---|---|---|---|
| Home | `home.html` | `scss/_hero-vote.scss` (hero), `scss/_home.scss` | `js/home/` | `assets/images/hero/`, `skin/`, `assets/images/`, CDN | [hero](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=907-8018), [zone 1](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=924-14591), [thu gọn zone 1](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=907-10793), [mobile](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=924-15335), [mobile mở BXH](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=924-15612), [banner đề cử mobile](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=303-5963), [khu đề cử](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=397-8152) | Hero và lưới đề cử giai đoạn 2, đang làm. Các phần dưới lưới còn là bản giai đoạn 1 |
| Danh sách đề cử | `danh-sach-de-cu.html` | `scss/_hero-vote.scss` (dùng chung với Home) | `js/list/`, dùng lại `js/home/` (grid, rank-panel, page-run) | như Home | [trang](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=1518-11394) | Tất cả hạng mục và đề cử. `#ten-hang-muc` mở đúng hạng mục, ví dụ `#bai-hat-cua-nam` |
| Chủ đề WCA 26 | `about.html` | `scss/_about.scss` | `js/about/` | `skin/about/` | [trang](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=361-1683) | Bản giai đoạn 1 |
| Chi tiết đề cử | `detail.html` | `scss/_detail-page.scss` | `js/detail/` | `assets/images/detail/`, `assets/videos/` | [scene 1](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=482-5100), [scene 2](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=1177-5420), [scene 3](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=924-16955), [đội ngũ](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=924-17084), [bài viết](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=998-2121), [nút share](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=1032-3317) | Giai đoạn 2, đang làm |

**Home, 2 banner dưới lưới đề cử**: [Figma 1507:10355](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=1507-10355) · `scss/_promo.scss`, ảnh trong `skin/promo/`.

**Home, section 2 (lưới đề cử)**: [Figma 907:11106](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=907-11106) · `js/home/grid.js`, `.vote-grid` và `.vote-card` trong `scss/_hero-vote.scss`. Hiệu ứng ảnh bay giữa ribbon và lưới: `toGrid`, `toRibbon` trong `js/home/hero.js`. Banner từng hạng mục khai báo ở `BANNERS` đầu file `grid.js` (ảnh 2400 × 684); hạng mục chưa có ảnh thì hiện tên trên nền đen.

**Từ Home sang danh sách đề cử** ("Xem thêm đề cử", hạng mục trong menu): `openList` trong `js/home/hero.js`. Home đổi ngay thành trang danh sách, không tải lại, để ảnh bay được tới chỗ mới; địa chỉ đổi sang `danh-sach-de-cu.html#...` bằng `history.pushState`, bấm Back trả Home về đúng chỗ cũ. Mở thẳng địa chỉ đó thì chạy file `danh-sach-de-cu.html`, nên sửa nội dung thì sửa cả hai nơi.

**Home, bảng xếp hạng (zone 1)**: [Figma 1240:5025](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=1240-5025), mobile [1294:17308](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=1294-17308) · `js/home/ranking.js`. Thanh trên cùng luôn đứng yên và mang tên hạng mục đang xem; mỗi nấc lăn chuột hoặc mỗi lần vuốt chuyển đúng một hạng mục, luôn hiện đủ đề cử từ vị trí số 1.

Trạng thái dùng 3 mức: **đang làm**, **đã duyệt**, **đã bàn giao**.

## Phần dùng chung

| Phần | HTML | SCSS | JS | Figma |
|---|---|---|---|---|
| Header, đếm ngược | `assets/html-modules/header.html` | `scss/_home.scss` | `js/shared/countdown.js` | [4 biến thể nav](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=303-7309) |
| Header giai đoạn bình chọn | thêm `data-stage="vote"` vào `<body>` | `scss/_detail-page.scss` | `js/shared/vote-header.js` | [mobile](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=503-3954) |
| Menu | trong `header.html` | `scss/_menu.scss` | `js/shared/menu.js` | [desktop](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=385-7148), [mobile](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=385-7848) |
| Preloader | trong từng trang | `scss/_loader.scss` | `js/loader.js` | [preloader](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=397-8403) |
| Mở màn sau preloader | | `scss/_home.scss` | `js/shared/opening.js` | |
| Popup chi tiết đề cử | `assets/html-modules/nominee-detail-popup.html` | `scss/_detail-popup.scss` | `js/shared/popup.js` | [desktop](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=340-6147), [mobile](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=346-7676) |
| Popup gửi đề cử | `assets/html-modules/submit-popup.html` | `scss/_submit-popup.scss` | `js/shared/submit-popup.js` | |
| Engine vẽ key visual (About) | | | `js/shared/kv-engine.js` | |
| Chữ nhảy ký tự (khi hover, khi đổi nội dung) | | | `js/shared/scramble.js` | |
| Chữ hiện dần khi cuộn tới (bài viết trang chi tiết) | | `scss/_common.scss` (`.reveal-*`) | `js/shared/reveal.js` | |
| Giữ tay trên mobile = hover trên desktop | | `scss/_mixins.scss` (`hover`) | `js/shared/hold.js` | |
| Cuộn mượt (Lenis), mọi lệnh cuộn trang bằng JS | | `scss/_common.scss` | `js/shared/smooth.js` | |
| Nút, card, màu, chữ | | `scss/_common.scss`, `_theme.scss`, `_fonts.scss` | `js/shared/button.js`, `card-arrow.js` | |

`js/init.js` ghi rõ trang nào gọi hàm nào (theo `<body data-page="...">`).

## Build

```
npm install
npm run build
```

- Trang chạy bằng 2 file: `css/main.css` và `js/init-dist.js`. Chỉ sửa trong `scss/` và `js/` (trừ các file `-dist`, `.min`), rồi build lại.
- `npm run build` cũng đổi số phiên bản `?v=` để trình duyệt không giữ bản cũ.
- Xem ở máy thì phải chạy qua một web server (ví dụ `npx serve`), mở thẳng file sẽ thiếu header và popup.

## Thêm trang mới

1. Tạo `ten-trang.html`, copy phần `<head>`, preloader và các `<script>` từ `about.html`, đổi `data-page`.
2. Tạo `scss/_ten-trang.scss` và thêm vào `scss/main.scss`.
3. Tạo `js/ten-trang/`, rồi khai báo trong `js/init.js`.
4. Để ảnh trong `assets/images/ten-trang/`.
5. Thêm tên file HTML vào `PAGES` trong `scripts/stamp-version.js`.
6. Thêm một dòng vào bảng **Các trang** ở trên.

## Còn là dữ liệu mẫu, dev cần nối

**Chung**
- Form gửi đề cử, đăng nhập và các nút Bình chọn chưa nối backend.
- Số lượt đề cử và lượt bình chọn là số gõ sẵn trong HTML.
- Một số link còn trống (`javascript:;`).

**Home**
- Hero: dữ liệu nằm ở `js/home/nominees.js`. Tên và mô tả 21 đề cử là bản chốt. Thứ hạng, số vote, mũi tên tăng/giảm, ảnh (5 ảnh lặp lại, không đúng người) và link là mẫu. 13 hạng mục còn lại đang mượn chính 21 đề cử này, đảo thứ tự.
- Ảnh đề cử thật: dọc 4:5, tối thiểu 1240 × 1550. Để ảnh ở tên miền khác thì server ảnh phải bật CORS, nếu không card vẫn chạy nhưng không uốn cong.
- Tin tức: 4 bài là mẫu (3 bài trùng nhau), chưa có link.
- Nút "WeChoice Awards 2025" ở banner chưa có link.
- Banner hạng mục: mới có Young Face, 13 hạng mục còn lại đang hiện tên trên nền đen.

**Chi tiết đề cử**
- Bài viết: khung nền màu (`detail-article__hold`) phủ 70% màn hình thì chữ bắt đầu hiện, lúc trôi đi nội dung chạy nhanh hơn nền (`--ahead` trong scss); ảnh toàn màn hình (`detail-article__pop`) lớn dần từ nhỏ, cần ảnh ngang rộng ít nhất 2400px; khối ngay sau ảnh thêm class `detail-article__row--over`.
- Nav ([Figma](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=1109-3536)): `scss/_detail-nav.scss`, tên đề cử, hạng mục, số bình chọn khai báo ở `data-nominee`, `data-category`, `data-votes` trên `<body>`. Chữ và logo lấy màu ngược của nền nhưng chỉ ra tông xám (`js/detail/nav-ink.js`), hai nút giữ màu đen.
- Video là bản tạm (`assets/videos/detail-demo.mp4`), bản thật khổ 16:9.
- Mục "Báo chí viết về đề cử" là tin mẫu, chưa có link. Avatar trên nav cũng là mẫu.
- Hạn bình chọn nằm ở `VOTE_DEADLINE` trong `js/shared/vote-header.js`, đang tạm để 23:59 ngày 22/1/2027.
- Dùng cho đề cử khác: thay `hero.webp`, `hero-mob.webp` và chỉnh `--focus-x`, `--focus-y` (vị trí khuôn mặt) trong `detail.html`. Màu khối nền, trang mở đầu và các câu trích: `--accent` trên thẻ `<main>`.
- "Đề cử khác cùng hạng mục": 4 thẻ lấy từ `js/home/nominees.js` (`js/detail/others.js`, `scss/_detail-others.scss`), hạng mục và đề cử đang xem khai báo ở `data-category`, `data-nominee`.
- Ảnh đầu tiên của bài viết (`field-wide.webp`) mở full màn hình rồi dồn sang trái nên cần ảnh ngang, tối thiểu 2400×1600.
- Ảnh dọc bên trái bài viết đang lặp 2 ảnh (`side-field.webp`, `side.webp`), thẻ có class `detail-article__side--again` là ảnh lặp cần thay. Font tên đề cử: Source Serif Pro Light Italic trong `assets/fonts/`.

## Mốc bàn giao

| Mốc | Ngày | Commit | Gồm |
|---|---|---|---|
| Giai đoạn 1 | 23/12/2026 | [`25012f4`](https://github.com/zungcan84/wca-2026-warmup/tree/25012f4) | Home, Chủ đề WCA 26 |
