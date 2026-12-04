# Thiệp Cưới Online — Công Trạng & Kim Phụng (09.01.2027)

Trang web thiệp cưới online phong cách **Tối giản hiện đại (Minimalist Editorial)** đồng bộ sắc xanh olive & kem ấm theo mẫu thiệp in thật, tối ưu **Mobile-first** cho Zalo/Messenger, hỗ trợ cá nhân hóa tên khách mời qua URL (`?guest=...`) và lưu xác nhận tham dự (RSVP) tự động về Google Sheets.

---

## 1. Cấu trúc thư mục tại `D:\Code\ThiepCuoi`

```text
ThiepCuoi/
├── index.html               # Giao diện chính + WEDDING_CONFIG + Logic JS
├── google-apps-script.gs    # Mã Google Apps Script lưu RSVP vào Google Sheets
├── .gitignore               # Bỏ qua AnhCuoi/ và ThongTin/ (~300MB ảnh gốc) khi push Git
├── AnhCuoi/                 # 40 ảnh cưới gốc chất lượng cao (được giữ nguyên)
├── ThongTin/                # Ảnh mẫu thiệp in chính thức của hai gia đình (được giữ nguyên)
├── assets/
│   ├── images/              # Bộ ảnh đã tối ưu dung lượng (<200KB) dùng trực tiếp cho web
│   │   ├── og-cover.jpg     # Ảnh bìa share Zalo/Messenger (1200x630px, 206KB)
│   │   ├── hero.jpg         # Ảnh mở đầu (960x1440px, 100.7KB)
│   │   ├── gallery-01.jpg   # ... đến gallery-12.jpg (12 ảnh tuyển chọn từ AnhCuoi/)
│   │   ├── qr-groom.png     # Mã VietQR Nhà Trai (cần thay bằng QR thật)
│   │   └── qr-bride.png     # Mã VietQR Nhà Gái (cần thay bằng QR thật)
│   └── audio/
│       └── README.txt       # Hướng dẫn thêm nhạc nền .mp3
└── README.md                # Tài liệu hướng dẫn cấu hình & deploy
```

> **Lưu ý:** Thư mục `AnhCuoi/` và `ThongTin/` chứa tệp gốc dung lượng lớn và đã được khai báo trong `.gitignore` để khi đẩy code lên GitHub Pages / Vercel / Cloudflare Pages trang web tải cực nhanh mà vẫn giữ an toàn toàn bộ ảnh gốc trên máy của bạn.

---

## 2. Thông tin đã cấu hình sẵn từ `ThongTin/`

- **Chú rể (Quý Nam):** Nguyễn Công Trạng *(Nhà Trai: Ông Nguyễn Anh Triêm & Bà Nguyễn Thị Thảo — Gia An, Hoài Nhơn Bắc, Gia Lai)*
- **Cô dâu (Quý Nữ):** Huỳnh Thị Kim Phụng *(Nhà Gái: Ông Huỳnh Văn Vinh & Bà Đặng Thị Vân — Liễu An, Hoài Nhơn Bắc, Gia Lai)*
- **Ngày cưới:** Thứ Bảy, **09.01.2027** *(Nhằm ngày 02 tháng 12 năm Bính Ngọ)*
- **Lễ Thành Hôn:** **08:00** tại **Tư gia** (Gia An, Hoài Nhơn Bắc, Gia Lai)
- **Tiệc Cưới Chung Vui:** **11:00** tại **Sân Vận Động Phường Hoài Nhơn Bắc**, Hoài Nhơn Bắc, Gia Lai

---

## 3. Những mục bạn cần cập nhật trước khi gửi thiệp thật

Mở file `index.html`, tìm đến `const WEDDING_CONFIG = { ... }` ở đầu thẻ `<script>`:

1. **Thông tin ngân hàng & VietQR thật:**
   - Cập nhật `bankInfo.groom` và `bankInfo.bride` (tên ngân hàng, số tài khoản thật).
   - Thay 2 file `assets/images/qr-groom.png` và `assets/images/qr-bride.png` bằng mã VietQR tải từ app ngân hàng của bạn.
2. **Đổi ảnh khác từ `AnhCuoi/` (nếu muốn):**
   - Các ảnh gốc trong `AnhCuoi/` có dung lượng 5–12MB (`7008x4672` px) và một số ảnh có thông số xoay EXIF. Nếu muốn thay ảnh khác, hãy nén xuống chiều ngang ~900px và dung lượng **< 200KB** (có thể dùng [Squoosh](https://squoosh.app/)) trước khi lưu vào `assets/images/`.
3. **Link Google Maps chính xác (nếu có ghim tọa độ cụ thể):**
   - Sửa `mapsUrl` trong `WEDDING_CONFIG` thành link chia sẻ trực tiếp từ Google Maps.
4. **Nhạc nền `.mp3` (tùy chọn):**
   - Chép file nhạc nhẹ `.mp3` vào `assets/audio/wedding-music.mp3` và điền `musicUrl: "./assets/audio/wedding-music.mp3"`. Nếu để trống, web vẫn phát giai điệu piano nhẹ mặc định.
5. **Thẻ chia sẻ Zalo / Messenger (`og:image`):**
   - Sau khi deploy lên tên miền thật, mở phần `<head>` trong `index.html` và thay `https://congtrang-kimphung.pages.dev/assets/images/og-cover.jpg` thành URL HTTPS thật của bạn.

---

## 4. Kết nối Form RSVP & Đồng bộ Sổ Lưu Bút với Google Sheets

File `google-apps-script.gs` hỗ trợ đồng thời **lưu RSVP (`doPost`)** (ghi đúng `SoNguoi = 0` khi khách báo không thể tham dự, chống xung đột ghi đồng thời) và **tự động đồng bộ lời chúc (`doGet`)** về Sổ Lưu Bút trên website cho tất cả khách mời cùng xem. Script cũng tự động tạo tab `RSVP` và dòng tiêu đề nếu bạn chưa tạo sẵn.

1. Tạo một **Google Sheets** mới với 2 tab:
   - **Tab `RSVP`**: Hàng 1 điền 5 cột *(hoặc để script tự tạo ở lần gửi đầu tiên)*:
     `Timestamp` | `TenKhach` | `ThamDu` | `SoNguoi` | `LoiChuc`
   - **Tab `KhachMoi`**:
     - Cột A (`A2`, `A3`...): Nhập tên từng khách mời (VD: `Anh Minh & Gia đình`).
     - Cột B (`B2`): Dùng công thức tạo link mời siêu gọn dạng `?id=1`, `?id=2` (web vẫn giữ tương thích với `?guest=...`):
       ```excel
       =IF(A2="", "", "https://congtrang-kimphung.pages.dev/?id=" & (ROW()-1))
       ```
       *(Nếu Google Sheets dùng ngôn ngữ Tiếng Việt, đổi dấu `,` thành dấu `;`. Lưu ý: không xóa hoặc chèn dòng ở giữa danh sách `KhachMoi` sau khi đã gửi link cho khách).*
   - **Tăng tốc hiển thị tên khách tại Cloudflare Edge (`functions/_middleware.js`):** Khi deploy lên Cloudflare Pages có gắn KV binding `GUEST_CACHE`, middleware tự động cache danh sách khách tại Edge và chèn thẳng tên khách vào HTML/thẻ chia sẻ Zalo trước khi gửi về điện thoại. Sau khi thêm khách mới vào Sheet, bạn có thể mở `https://congtrang-kimphung.pages.dev/?refresh=1` để làm mới cache ngay lập tức.
2. Vào **Extensions > Apps Script**, dán toàn bộ nội dung file `google-apps-script.gs`.
3. Chọn **Deploy > New deployment > Web app** (*Execute as: Me*, *Who has access: Anyone*).
4. Sao chép **Web app URL** dán vào `WEDDING_CONFIG.googleScriptUrl` trong `index.html`.

---

## 5. Deploy miễn phí lên Vercel / GitHub Pages / Cloudflare Pages

- **Vercel / Cloudflare Pages (Khuyên dùng):** Kéo-thả trực tiếp thư mục `D:\Code\ThiepCuoi` (hoặc đẩy GitHub rồi kết nối repo — `.gitignore` sẽ tự động bỏ qua `AnhCuoi/` và `ThongTin/` để deploy chỉ nặng ~1.6MB).
- **GitHub Pages:** Push lên nhánh `main` → vào **Settings > Pages** → chọn **Deploy from a branch (`main` / `root`)**.
