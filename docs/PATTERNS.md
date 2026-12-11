# Cách giải chuẩn

Mỗi vấn đề chỉ có một cách giải. Trước khi viết code mới, xem bảng này trước.

| Vấn đề | Cách giải chuẩn | File |
|---|---|---|
| Chữ hiển thị ở trang quản trị | Không viết cứng. Client component dùng `useTranslations('admin')` hoặc `useTranslations('common')`; server component dùng `getTranslations(...)`. Chữ có thẻ in đậm, code thì dùng `t.rich`. Có số hoặc tên thì truyền biến, không ghép chuỗi | `src/locales/<ngôn ngữ>/*.json`, `src/i18n/` |
| Thêm chữ mới | Thêm key vào **mọi** ngôn ngữ cùng lúc (vi và en). Chữ dùng ở nhiều nơi (Lưu, Huỷ, Đăng xuất) để trong `common.json`; chữ riêng admin để trong `admin.json`. Key đặt theo ý nghĩa, ví dụ `login.submit` | `src/locales/` |
| Kiểm tra file ngôn ngữ | `npm run check-i18n` (CI cũng chạy). Thiếu, thừa key hoặc chữ rỗng là lỗi | `scripts/check-i18n.mjs` |
| Thêm nhóm chữ mới (namespace) | Tạo file json ở mọi ngôn ngữ rồi thêm tên vào `MESSAGE_NAMESPACES` | `src/i18n/config.ts` |
| Kiểu dáng web công khai | Chỉ sửa trong `site.css`. File này nạp ở layout gốc nên mọi trang đều có | `src/styles/site.css` |
| Kiểu dáng trang quản trị | Chỉ sửa trong `admin.css`; lấy màu, cỡ chữ, khoảng cách từ biến `--admin-*`, không viết cứng mã màu | `src/styles/admin.css`, `src/styles/admin-tokens.css` |
| Kiểu dáng Theme Studio | Chỉ sửa trong `studio.css` | `src/styles/studio.css` |
| Nạp CSS admin và Studio | Chỉ nạp ở `src/app/admin/layout.tsx`, để khách xem web không phải tải phần này | `src/app/admin/layout.tsx` |
| Giá trị mặc định khi chạy trên máy | Để trong một file hằng số dùng chung, không lặp ở nhiều nơi | `src/lib/admin-dev-defaults.ts` |
| Ngày, giờ, tiền | `src/lib/format.ts` | `src/lib/format.ts` |

## Biến thiết kế của trang quản trị

| Nhóm | Biến |
|---|---|
| Màu | `--admin-color-bg`, `-surface`, `-surface-muted`, `-text`, `-text-muted`, `-border`, `-primary`, `-primary-hover`, `-on-primary`, `-success`, `-warning`, `-danger`, `-focus` (sáng và tối, tối bật bằng `data-admin-color-mode="dark"`) |
| Chữ | `--admin-font-size-xs/sm/md/lg/xl` = 12/14/16/20/24, `--admin-font-weight-*`, `--admin-line-height` |
| Khoảng cách | `--admin-space-1/2/3/4/6/8/12` = 4/8/12/16/24/32/48 |
| Bo góc | `--admin-radius-control` 8, `--admin-radius-card` 12, `--admin-radius-full` |
| Khác | `--admin-touch-target` 44px, `--admin-focus-ring`, `--admin-shadow-card`, `--admin-duration`, `--admin-easing` |

Màu chữ và trạng thái đều đạt tương phản ít nhất 4.5:1 trên nền, ở cả sáng và tối.

## Thuật ngữ

Một khái niệm dùng một từ trong toàn bộ trang quản trị.

| Tiếng Việt | English | Nghĩa |
|---|---|---|
| Cơ sở | Location | Một địa điểm của The 18th Place, mỗi cơ sở một bản cài |
| Phòng | Room | Phòng lấy từ LOM, CMS chỉ thêm nội dung |
| Bài viết | Post | Bài giới thiệu, cẩm nang |
| Giao diện | Theme | Bộ màu, chữ và block của web |
| Phiên bản giao diện | Theme version | Một bản giao diện đã lưu, có thể đổi qua lại (gói 7) |
| Gói giao diện | Theme package | Giao diện lưu thành file để cơ sở khác dùng lại (gói 7) |
| Bản nháp | Draft | Thay đổi chưa đưa lên web |
| Xuất bản | Publish | Đưa thay đổi lên web cho khách thấy |
