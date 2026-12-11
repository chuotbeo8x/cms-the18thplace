# Hiện trên Google và khi chia sẻ link

## Mục tiêu
Người quản lý cơ sở muốn web hiện đúng tên, mô tả và ảnh khi khách tìm trên Google hoặc khi ai đó dán link vào Zalo, Facebook, để khách tìm thấy cơ sở và bấm vào.

## Bản này có
- Mỗi trang (trang chủ, danh sách phòng, từng phòng, danh sách bài, từng bài, trang cơ sở) có tiêu đề, mô tả và ảnh chia sẻ riêng. Phòng và bài lấy từ ô "Tiêu đề trên Google" và "Mô tả trên Google" đã có; ô trống thì tự lấy tên, đoạn đầu mô tả và ảnh đầu tiên.
- Bản đồ trang `/sitemap.xml` liệt kê trang chủ, phòng, cơ sở và bài đã đăng (không có bài nháp).
- Tệp `/robots.txt`: luôn chặn trang quản trị, API và link xem thử.
- Dữ liệu cho Google trên trang chủ (khách sạn hoặc resort, địa chỉ, điện thoại) và trang phòng (sức chứa, tiện nghi, giá từ).
- Phần "Hiện trên Google" trong Thông tin chung: tiêu đề, mô tả, ảnh chia sẻ, loại hình (khách sạn hoặc resort), mã xác minh Google Search Console; có xem trước kết quả Google và thẻ chia sẻ; báo số phòng chưa có ảnh.
- Web chỉ mở cho Google khi đã điền `SITE_URL` (gắn tên miền riêng). Chưa có thì báo Google chưa tìm; trang quản trị hiện rõ trạng thái này.

## Bản này chưa có
- Gửi bản đồ trang lên Google Search Console (bạn tự làm, một lần).
- Đánh giá sao, câu hỏi thường gặp dạng dữ liệu Google.
- Web tiếng Anh.

## Cách dùng
1. Mở Thông tin chung → kéo xuống "Hiện trên Google".
2. Chọn loại hình, sửa tiêu đề và mô tả nếu muốn (để trống thì web tự lấy tên và khẩu hiệu), chọn ảnh chia sẻ.
3. Dán mã xác minh từ Google Search Console (dán cả thẻ meta cũng được) → Lưu.
4. Gắn tên miền riêng trên Vercel, thêm biến `SITE_URL` bằng địa chỉ đó, đăng lại web.
5. Trong Search Console, bấm Xác minh rồi gửi `https://<tên miền>/sitemap.xml`.

## Các tình huống khác
- Chưa có tên miền: phần "Hiện trên Google" báo "Web chưa mở cho Google". Link chia sẻ vẫn hiện tên và ảnh.
- Mã xác minh sai dạng: báo lỗi ngay dưới ô, không lưu được.
- Tiêu đề quá 60 ký tự, mô tả quá 160 ký tự: nhắc Google có thể cắt bớt, vẫn lưu được.
- Phòng hoặc bài không tồn tại: trang báo không tìm thấy và không cho Google lưu.

## Quy tắc
- Chỉ người đăng nhập quản trị sửa được.
- Tiêu đề tối đa 120 ký tự, mô tả tối đa 320 ký tự; mã xác minh chỉ gồm chữ, số, `-` và `_`.
- Phần này thuộc về web, không đi theo giao diện hay gói giao diện.

## Thông tin cần lưu
Trong cấu hình web (`siteConfig.seo`): tiêu đề, mô tả, ảnh chia sẻ, loại hình, mã xác minh. Không có thông tin nhạy cảm.

## Tiêu chí hoàn thành
- [ ] Dán link trang chủ vào Zalo thấy đúng tên, mô tả, ảnh.
- [ ] Dán link một phòng thấy tên phòng và ảnh phòng.
- [ ] `/sitemap.xml` có các phòng và bài đã đăng, không có bài nháp.
- [ ] `/robots.txt` chặn `/admin`.
- [ ] Chưa điền `SITE_URL` thì trang có thẻ "noindex" và phần quản trị báo chưa mở.
- [ ] Điền `SITE_URL` rồi thì Search Console xác minh được và đọc được bản đồ trang.

## Công sức
Vừa.
