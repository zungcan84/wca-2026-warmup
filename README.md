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

## Cây thư mục

```
home.html  danh-sach-de-cu.html  about.html  detail.html    4 trang
index.html                 chỉ chuyển hướng sang home.html
assets/html-modules/       header.html, footer.html (dùng chung mọi trang)
assets/images, videos, fonts
skin/                      icon, logo, ảnh giao diện; ảnh riêng từng trang nằm trong thư mục con
scss/                      sửa ở đây → build ra css/main.css
js/                        sửa ở đây → build ra js/init-dist.js
  init.js                  trang nào gọi hàm nào
  home/  list/  about/  detail/    mỗi trang một thư mục
  shared/                  phần nhiều trang dùng chung
  importHtml.js, loader.js chạy thẳng trên trang, không qua build
scripts/stamp-version.js   đổi số phiên bản ?v= sau mỗi lần build
version.json               số phiên bản đang chạy, script tự ghi, không sửa tay
```

File sinh ra khi build, không sửa tay: `css/main.css`, `js/init-dist.js`, `version.json`.

## Các trang

| Trang | HTML | SCSS | JS | Ảnh | Figma |
|---|---|---|---|---|---|
| Home | `home.html` | `_hero-vote` (hero, bảng xếp hạng), `_vote-grid` (lưới đề cử), `_promo` (2 banner), `_home` (timeline, tin tức) | `js/home/` | `assets/images/hero/`, `skin/home/`, `skin/hero-vote/`, `skin/promo/` | [hero](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=907-8018), [bảng xếp hạng](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=1240-5025), [thu gọn](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=907-10793), [lưới](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=907-11106), [banner](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=1507-10355), [timeline và tin tức](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=1507-10418), [mobile](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=1514-11272) |
| Danh sách đề cử | `danh-sach-de-cu.html` | `_hero-vote`, `_vote-grid` | `js/list/list.js` | như Home | [trang](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=1518-11394) |
| Chủ đề WCA 26 | `about.html` | `_about` | `js/about/` | `skin/about/` | [trang](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=361-1683) |
| Chi tiết đề cử | `detail.html` | `_detail-page`, `_detail-nav`, `_detail-others` | `js/detail/detail.js` | `assets/images/detail/`, `assets/videos/` | [scene 1](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=482-5100), [scene 2](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=1177-5420), [scene 3](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=924-16955), [đội ngũ](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=924-17084), [bài viết](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=998-2121), [nav](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=1109-3536) |

- **Danh sách đề cử**: `#ten-hang-muc` mở đúng hạng mục, ví dụ `danh-sach-de-cu.html#bai-hat-cua-nam`.
- **Banner hạng mục** khai báo ở `BANNERS` đầu file `js/shared/grid.js` (ảnh 2400 × 684). Hạng mục chưa có ảnh thì hiện tên trên nền đen.
- **Ảnh bay giữa ribbon và lưới** ("Kiểu trình bày"): `toGrid`, `toRibbon` trong `js/home/hero.js`.

## Phần dùng chung

| Phần | HTML | SCSS | JS |
|---|---|---|---|
| Header, đếm ngược | `header.html` | `_header` | `js/shared/countdown.js` |
| Menu | trong `header.html` | `_menu` | `js/shared/menu.js` |
| Footer | `footer.html` | `_footer` | |
| Preloader | trong từng trang | `_loader` | `js/loader.js` |
| Mở màn sau preloader | | `_opening` | `js/shared/opening.js`, `intro-state.js` |
| Dữ liệu đề cử (mẫu) | | | `js/shared/nominees.js` |
| Lưới đề cử | | `_vote-grid` | `js/shared/grid.js` |
| Bảng xếp hạng, icon thu gọn | | `_hero-vote` | `js/shared/ranking.js` |
| Chạy tới một hạng mục | | | `js/shared/page-run.js` |
| Cuộn mượt (Lenis), mọi lệnh cuộn trang | | `_common` | `js/shared/smooth.js` |
| Hiện dần, parallax khi cuộn | | `_common` | `js/shared/scroll-effects.js` |
| Chữ nhảy ký tự | | | `js/shared/scramble.js` |
| Nút bấm, card | | `_buttons`, `_common` | `js/shared/button.js` |
| Giữ tay trên mobile = hover trên desktop | | `_mixins` (`hover`) | `js/shared/hold.js` |
| Màu, font | | `_theme`, `_fonts` | |

Figma: [nav desktop](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=503-3920), [nav mobile](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=503-3954), [menu desktop](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=385-7148), [menu mobile](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=385-7848), [preloader](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=397-8403).

## Build

```
npm install
npm run build
```

Xem ở máy thì phải chạy qua một web server (ví dụ `npx serve`), mở thẳng file sẽ thiếu header và footer.

## Thêm trang mới

1. Tạo `ten-trang.html`, copy phần `<head>`, preloader và các `<script>` từ `about.html`, đổi `data-page`.
2. Tạo `scss/_ten-trang.scss` và thêm vào `scss/main.scss`.
3. Tạo `js/ten-trang/`, rồi khai báo trong `js/init.js`.
4. Thêm tên file HTML vào `PAGES` trong `scripts/stamp-version.js`.
5. Thêm một dòng vào bảng **Các trang** ở trên.

## Còn là dữ liệu mẫu, dev cần nối

**Chung**
- Đăng nhập và các nút Bình chọn chưa nối backend.
- Lượt bình chọn là số gõ sẵn.
- Hạn bình chọn nằm ở `data-deadline` trong `assets/html-modules/header.html`, đang tạm để 23:59 ngày 22/1/2027.
- Một số link còn trống (`javascript:;`).

**Home**
- Hero: dữ liệu nằm ở `js/shared/nominees.js`. Tên và mô tả 21 đề cử là bản chốt. Thứ hạng, số vote, mũi tên tăng/giảm, ảnh (5 ảnh lặp lại, không đúng người) và link là mẫu. 13 hạng mục còn lại đang mượn chính 21 đề cử này, đảo thứ tự.
- Ảnh đề cử thật: dọc 4:5, tối thiểu 1240 × 1550. Để ảnh ở tên miền khác thì server ảnh phải bật CORS, nếu không card vẫn chạy nhưng không uốn cong.
- Tin tức: 4 bài là mẫu (3 bài trùng nhau), chưa có link.
- Nút "WeChoice Awards 2025" ở banner chưa có link.
- Banner hạng mục: mới có Young Face, 13 hạng mục còn lại đang hiện tên trên nền đen.

**Chi tiết đề cử**
- Toàn bộ nội dung bài nằm trong `detail.html`, không có file JSON. Lấy file này làm template trên server cho các đề cử khác.
- Bài viết: khung nền màu (`detail-article__hold`) phủ 70% màn hình thì chữ bắt đầu hiện, lúc trôi đi nội dung chạy nhanh hơn nền (`--ahead` trong scss); ảnh toàn màn hình (`detail-article__pop`) lớn dần từ nhỏ, cần ảnh ngang rộng ít nhất 2400px; khối ngay sau ảnh thêm class `detail-article__row--over`.
- Nav ([Figma](https://www.figma.com/design/ldkeTgIeWGqC0IsuNbPup6/?node-id=1109-3536)): `scss/_detail-nav.scss`, tên đề cử, hạng mục, số bình chọn khai báo ở `data-nominee`, `data-category`, `data-votes` trên `<body>`. Chữ và logo lấy màu ngược của nền nhưng chỉ ra tông xám (`navInk` trong `js/detail/detail.js`), hai nút giữ màu đen.
- Video là bản tạm (`assets/videos/detail-demo.mp4`), bản thật khổ 16:9.
- Mục "Báo chí viết về đề cử" là tin mẫu, chưa có link. Avatar trên nav cũng là mẫu.
- Dùng cho đề cử khác: thay `hero.webp`, `hero-mob.webp` và chỉnh `--focus-x`, `--focus-y` (vị trí khuôn mặt) trong `detail.html`. Màu khối nền, trang mở đầu và các câu trích: `--accent` trên thẻ `<main>`.
- "Đề cử khác cùng hạng mục": 4 thẻ lấy từ `js/shared/nominees.js` (`otherNominees` trong `js/detail/detail.js`, `scss/_detail-others.scss`), hạng mục và đề cử đang xem khai báo ở `data-category`, `data-nominee`.
- Ảnh đầu tiên của bài viết (`field-wide.webp`) mở full màn hình rồi dồn sang trái nên cần ảnh ngang, tối thiểu 2400×1600.
- Ảnh dọc bên trái bài viết đang lặp 2 ảnh (`side-field.webp`, `side.webp`), thẻ có class `detail-article__side--again` là ảnh lặp cần thay. Font tên đề cử: Source Serif Pro Light Italic trong `assets/fonts/`.

## Mốc bàn giao

| Mốc | Ngày | Commit | Gồm |
|---|---|---|---|
| Giai đoạn 1 | 23/12/2026 | [`25012f4`](https://github.com/zungcan84/wca-2026-warmup/tree/25012f4) | Home, Chủ đề WCA 26 |
