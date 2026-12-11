# Tiến độ

## Đang dở
- Làm lần lượt gói 2 đến 7, mỗi gói một PR, kiểm tra trên máy xong thì gộp (bạn đồng ý ngày 11/12).

## Việc tiếp theo
- Gói 3 chuyển nốt chữ còn viết cứng trong các màn hình admin (phòng, bài viết, Studio, thương hiệu) sang file ngôn ngữ, cùng lúc với khung admin mới.
- Gói 4 đến 7 theo kế hoạch.

## Đã xong
- 11/12/2026: Gói 2. Bộ thành phần dùng chung cho trang quản trị: nút, ô nhập, công tắc, chọn màu, ảnh, bộ ảnh, ô soạn bài, nhãn, khung, thông báo ngắn có Hoàn tác, hộp hỏi lại, trạng thái đang tải/trống/lỗi, danh sách kèm chi tiết. Cách gọi API và đổi lỗi thành câu dễ hiểu. Trang mẫu `/admin/ui-kit` (chỉ bản thử) bày mọi thành phần ở nền sáng và tối.
- 11/12/2026: Gói 1. Tách CSS thành web, admin, Studio (không mất quy tắc nào, web công khai nhẹ hơn khoảng 20%). Thêm next-intl, file chữ vi và en, chuyển chữ của màn hình đăng nhập, đầu trang, các tab và trang chặn xem trước vào file. Thêm biến thiết kế admin (sáng và tối). Thêm `npm run check-i18n`, thư mục `docs/` và kiểm tra tự động trên GitHub.
