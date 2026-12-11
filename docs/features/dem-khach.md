# Đếm lượt xem và lượt đặt phòng

## Mục tiêu
Chủ cơ sở mở trang quản trị mỗi tuần, thấy web có bao nhiêu lượt ghé, khách đến từ Google, Facebook hay Zalo, và khách dừng ở bước nào khi đặt phòng, để biết nên đầu tư vào đâu.

## Bản này có
- Mục "Số liệu" ở thanh bên trang quản trị (`/admin/so-lieu`).
- 4 con số lớn: lượt ghé, lượt xem trang, đơn đặt phòng, lượt bấm nhắn tin; mỗi số so với kỳ trước cùng độ dài.
- Chọn khoảng: Hôm nay, 7 ngày, 30 ngày.
- Khách đến từ đâu: Google, Facebook, Zalo, Instagram, TikTok, gõ thẳng địa chỉ, nơi khác; link có `utm_campaign` thì hiện theo chiến dịch.
- Trang xem nhiều nhất (tên phòng, tên bài).
- Điện thoại, máy tính bảng hay máy tính.
- Các bước đặt phòng: Xem phòng → Chọn ngày, thấy giá → Bấm gửi đơn → Gửi thành công, kèm phần trăm khách dừng ở mỗi bước và số lần gửi đơn bị lỗi.
- Lượt bấm link gọi điện, Zalo, Messenger, WhatsApp ở bất cứ đâu trên web (nút nhắn nhanh ở việc 4 cũng tự được đếm).

## Bản này chưa có
- Biết từng khách là ai, đi những trang nào.
- Doanh thu theo nguồn (cần LOM ghi nguồn vào đơn).
- Báo cáo tuần qua email hoặc Zalo.
- Mã Google Analytics.

## Cách dùng
1. Mở trang quản trị → bấm "Số liệu".
2. Xem 4 con số của 7 ngày qua, đổi sang Hôm nay hoặc 30 ngày nếu muốn.
3. Kéo xuống xem nguồn khách, trang xem nhiều, các bước đặt phòng, lượt bấm nhắn tin.

## Cách đếm
- Lượt ghé: trang đầu tiên khi khách mở web từ chỗ khác (hoặc gõ thẳng địa chỉ). Đi tiếp trong web không tính thêm lượt ghé.
- Nguồn: ưu tiên `utm_source` trên link, rồi trang khách đến từ, rồi ứng dụng đang mở web (Zalo, Facebook, Instagram, TikTok thường không gửi trang khách đến từ nhưng tự xưng tên).
- "Chọn ngày, thấy giá" chỉ tính khi khách đã chọn ngày (ở ô tìm phòng hoặc trên trang phòng), vì giá tự hiện theo ngày mặc định khi mở trang. Mỗi lần mở trang phòng tính tối đa một lần; "Bấm gửi đơn" cũng vậy.

## Các tình huống khác
- Web mới, chưa có số: "Chưa có lượt xem nào. Số liệu bắt đầu đếm từ lúc tính năng này bật."
- Người quản trị đang đăng nhập, link xem thử, máy tìm kiếm, bot xem trước link: không tính.
- Một nơi gửi quá 60 lượt mỗi phút: phần dư không tính.
- Đếm bị lỗi: khách vẫn xem web bình thường, chỉ mất lượt đó.

## Quy tắc
- Chỉ người đăng nhập quản trị xem được (khi có nhiều vai trò ở việc 2: Chủ cơ sở và Quản lý nội dung).
- Không cookie, không lưu IP, không lưu gì nhận ra một người. Chỉ lưu con số tổng theo ngày (giờ Việt Nam).
- Giữ số 13 tháng; số cũ hơn tự xoá khi mở trang Số liệu.

## Thông tin cần lưu
Firestore, tập `cms_analytics_daily`, mỗi ngày một tài liệu (mã là ngày `YYYY-MM-DD`): lượt ghé, lượt xem, lượt xem theo trang, nguồn, chiến dịch, loại máy, số ở từng bước đặt phòng, số lần gửi lỗi, lượt bấm từng kênh. Không có thông tin cá nhân. Mỗi lượt đếm là một lần ghi; Firebase miễn phí 20.000 lần ghi mỗi ngày.

## Tiêu chí hoàn thành
- [ ] Mở web bằng điện thoại (chưa đăng nhập quản trị), xem 3 trang, mục Số liệu tăng 1 lượt ghé và 3 lượt xem
- [ ] Đang đăng nhập quản trị thì xem web không làm tăng số
- [ ] Bấm vào web từ một bài trên Facebook, nguồn hiện "Facebook"
- [ ] Đặt thử một phòng, cả 4 bước đặt phòng đều tăng 1
- [ ] Bấm link Zalo hoặc số điện thoại trên web, lượt bấm tăng 1
- [ ] Web không hiện bảng hỏi cookie và không tải thêm mã của bên khác

## Công sức
Vừa.
