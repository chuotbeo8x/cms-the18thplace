# Quyết định

Mới nhất ở trên cùng.

## 11/12/2026: Nền móng cho trang quản trị (gói 1)
- **Tách CSS theo khu vực:** `globals.css` (5.850 dòng) chia thành `site.css`, `admin.css`, `studio.css`. Admin và Studio chỉ nạp trong `/admin`.
  - Lý do: khách xem web không phải tải phần của trang quản trị; mỗi khu vực sửa độc lập, không đè nhau.
  - Đã loại: CSS Modules hoặc Tailwind ngay bây giờ (đổi quá nhiều code một lúc, gói 2 sẽ dựng thành phần dùng chung trên biến `--admin-*`).
- **Chữ nhiều ngôn ngữ dùng next-intl**, không dùng định tuyến theo ngôn ngữ (không có `/en/...`). Tạm cố định tiếng Việt; tiếng Anh đã có file để bật sau.
  - Lý do: thư viện chuẩn cho Next.js App Router, key có kiểu nên sai key là lỗi khi build, chạy được cả server và client component.
  - Đã loại: i18next (stack mặc định cho Expo, nhưng với Next.js server component thì next-intl gọn hơn); tự viết hàm dịch (thêm việc bảo trì).
- **Chỉ gửi xuống trình duyệt nhóm chữ `common` và `admin`**, và chỉ trong `/admin`. Web công khai chưa dùng chữ từ file.
- **Màu chính của trang quản trị là `#24453A`** (bạn chưa chọn màu khác nên dùng màu mặc định trong kế hoạch).

## 11/12/2026: Kế hoạch làm lại trang quản trị và Theme Studio
- Bỏ hết 4 giao diện mẫu cũ, bỏ nút đổi giao diện cho khách, bỏ giao diện riêng theo cơ sở. Dùng một giao diện gốc. Không chuyển dữ liệu cũ, không giữ tương thích ngược (đang xây dựng).
- Mỗi bản cài phục vụ một cơ sở. Trong bản cài, cơ sở lưu được nhiều phiên bản giao diện và đổi bản đang chạy. Giao diện lưu được thành gói để cơ sở mới dùng lại.
- Chữ và ảnh của block trang chủ thuộc về phiên bản giao diện. Gói giao diện chép một lần, không tự cập nhật theo bản gốc.
- Làm theo 7 gói, mỗi gói một PR, chờ duyệt rồi mới sang gói sau.
