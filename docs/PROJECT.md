# The 18th Place CMS: dự án là gì

**Là gì:** website giới thiệu và đặt phòng cho một cơ sở của The 18th Place, kèm trang quản trị để viết bài, làm đẹp trang phòng và dựng giao diện (Theme Studio). Dữ liệu phòng, giá và lịch trống đọc một chiều từ LOM; nội dung tiếp thị lưu trên Firebase riêng của cơ sở.

**Cho ai:**
- Khách: xem phòng, đọc bài, gửi yêu cầu đặt phòng.
- Người quản lý cơ sở và nhân viên: viết bài, sửa nội dung phòng, đổi giao diện trong `/admin`, mỗi người một tài khoản và vai trò (Chủ cơ sở, Quản lý nội dung, Người viết bài).

**Cách triển khai (Hướng A):** mỗi cơ sở một bản cài riêng (một deploy, một project Firebase), khoá cứng bằng biến `LOM_LOCATION_CODE`.

**Công nghệ:** Next.js 16 (App Router), React 19, TypeScript strict, CSS thuần chia theo khu vực, next-intl cho chữ nhiều ngôn ngữ, firebase-admin, vitest, ESLint. Chi tiết cách làm chuẩn: [PATTERNS.md](PATTERNS.md).

**Tính năng chính:**
- Trang chủ dựng từ block, danh sách và trang chi tiết phòng, bài viết, trang cơ sở.
- Đặt phòng qua proxy tới LOM.
- Trang quản trị: phòng, bài viết, Theme Studio, thương hiệu, số liệu và kết nối LOM.
- Lên Google: tiêu đề, mô tả, ảnh chia sẻ từng trang, bản đồ trang, dữ liệu cho Google; mở cho Google khi có tên miền riêng (`SITE_URL`).
- Số liệu: tự đếm lượt ghé, nguồn khách, các bước đặt phòng, lượt bấm nhắn tin; không cookie.
- Nhiều người quản trị: đăng nhập bằng email riêng, 3 vai trò, mời và khoá người, nhật ký hoạt động.
- Nút nhắn nhanh: khách hỏi qua Zalo, Gọi điện, Messenger, WhatsApp với câu hỏi soạn sẵn về đúng phòng và ngày đang xem.

**Trạng thái (11/12/2026):** đã xong làm lại trang quản trị và Theme Studio (7 gói). Đã làm xong 4 việc còn thiếu: lên Google, đếm khách, nút nhắn nhanh, nhiều người quản trị. Xem [PROGRESS.md](PROGRESS.md).
