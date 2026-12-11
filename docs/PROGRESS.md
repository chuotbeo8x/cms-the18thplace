# Tiến độ

## Đang dở
- Làm lần lượt gói 2 đến 7, mỗi gói một PR, kiểm tra trên máy xong thì gộp (bạn đồng ý ngày 11/12).

## Việc tiếp theo
- Logo hiện vẫn nằm trong phần đầu trang của Giao diện (gói 7 quyết định nội dung nào đi theo phiên bản giao diện).
- Gói 7 theo kế hoạch: nhiều phiên bản giao diện và gói giao diện.

## Đã xong
- 11/12/2026: Gói 6. Studio gọn lại: thanh trên cùng chỉ nổi bật "Lưu nháp" và "Đăng lên web", xem bản nháp và bỏ bản nháp nằm trong menu "Việc khác" (bỏ bản nháp thì hỏi lại). Cột phải của khối, đầu trang, chân trang và cột trái dựng lại bằng thành phần chung. Chữ của 16 loại khối, bố cục đầu/chân trang và mọi thông báo trong Studio chuyển vào file ngôn ngữ, viết bằng lời thường. Ba cột co theo màn hình nên vừa laptop 13 inch; `studio.css` dùng biến màu admin, bỏ khoảng 300 dòng không còn dùng. Thêm thành phần `Menu` và bài kiểm tra vẽ cột phải cho cả 16 loại khối.
- 11/12/2026: Gói 5. Bảng Giao diện có phần "Màu nâng cao" đóng sẵn để tự chọn nền, chữ, viền; báo ngay khi chữ khó đọc, kèm nút "Chỉnh cho dễ đọc". Màu nền khối và chân trang còn 3 lựa chọn, bỏ ô mã màu riêng. Thêm thành phần dùng chung `Disclosure` và `Callout`.
- 11/12/2026: Gói 4. Một giao diện gốc thay cho 4 mẫu: bỏ thanh đổi giao diện cho khách, giao diện riêng theo cơ sở, thư viện giao diện đã lưu và nhập/xuất file màu. Bảng Giao diện trong Studio còn 7 lựa chọn đơn giản, chữ nằm trong file ngôn ngữ. Web công khai chỉ nạp 2 font. Màu nút tự chỉnh cho dễ đọc; kiểm thử thêm phần tương phản cho nền sáng và tối.
- 11/12/2026: Gói 3. Khung admin mới: thanh bên 5 mục (Phòng, Bài viết, Giao diện, Thông tin chung, Cài đặt), thành menu trên điện thoại, thu còn biểu tượng ở trang Giao diện. Mỗi mục là một trang riêng thay cho file 1.300 dòng. Phòng và Bài viết dạng danh sách kèm chi tiết, có tìm và nhãn trạng thái; ảnh phòng kéo để đổi thứ tự; xoá bài hỏi lại; rời trang khi chưa lưu thì hỏi lại. Thông tin chung chỉ còn tên, khẩu hiệu, liên hệ. Cài đặt nói bằng lời thường web lấy phòng và lưu nội dung ở đâu. Toàn bộ chữ các trang này nằm trong file ngôn ngữ.
- 11/12/2026: Gói 2. Bộ thành phần dùng chung cho trang quản trị: nút, ô nhập, công tắc, chọn màu, ảnh, bộ ảnh, ô soạn bài, nhãn, khung, thông báo ngắn có Hoàn tác, hộp hỏi lại, trạng thái đang tải/trống/lỗi, danh sách kèm chi tiết. Cách gọi API và đổi lỗi thành câu dễ hiểu. Trang mẫu `/admin/ui-kit` (chỉ bản thử) bày mọi thành phần ở nền sáng và tối.
- 11/12/2026: Gói 1. Tách CSS thành web, admin, Studio (không mất quy tắc nào, web công khai nhẹ hơn khoảng 20%). Thêm next-intl, file chữ vi và en, chuyển chữ của màn hình đăng nhập, đầu trang, các tab và trang chặn xem trước vào file. Thêm biến thiết kế admin (sáng và tối). Thêm `npm run check-i18n`, thư mục `docs/` và kiểm tra tự động trên GitHub.
