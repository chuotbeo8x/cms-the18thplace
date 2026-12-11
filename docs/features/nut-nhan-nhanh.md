# Nút nhắn nhanh

## Mục tiêu
Khách đang xem phòng trên web muốn hỏi nhanh (còn phòng không, có nhận thú cưng không, đón sân bay không) thì bấm một nút là mở được Zalo, gọi điện hoặc Messenger, kèm sẵn câu hỏi về đúng phòng và ngày họ đang xem, để cơ sở trả lời nhanh và giữ được khách.

## Bản này có
- Nút tròn "Hỏi nhanh" ở góc dưới bên phải mọi trang của web công khai. Trên điện thoại nút chỉ còn biểu tượng và đặt cao hơn.
- Bấm vào mở bảng các kênh đã bật: Hỏi qua Zalo, Gọi điện, Nhắn Messenger, Nhắn WhatsApp (mặc định tắt). Chỉ có một kênh thì nút mở thẳng kênh đó.
- Câu hỏi soạn sẵn:
  - Trang phòng, khách đã chọn ngày: "Chào bạn, mình muốn hỏi phòng Deluxe ngày 20/12 đến 22/12."
  - Trang phòng, chưa chọn ngày: "Chào bạn, mình muốn hỏi về phòng Deluxe."
  - Trang khác: "Chào bạn, mình muốn hỏi về The 18th Place."
- Messenger và WhatsApp mở ra với câu hỏi đã điền sẵn. Zalo không nhận câu hỏi qua đường dẫn, nên nút chép câu hỏi rồi mở Zalo và báo "Đã chép câu hỏi. Dán vào Zalo để gửi."
- Gọi điện hiện cả số để khách dùng máy tính tự gọi bằng điện thoại.
- Ngoài giờ trả lời, bảng có thêm câu "Chúng tôi trả lời từ 7:00 đến 22:00. Bạn vẫn có thể đặt phòng ngay trên trang."
- Cài đặt ở Thông tin chung → Nút nhắn nhanh: bật/tắt nút, bật/tắt từng kênh, số Zalo, đường dẫn Zalo OA, số gọi, trang Facebook, số WhatsApp, giờ trả lời, câu chào.
- Màu nút theo giao diện đang dùng. Chữ nằm trong file ngôn ngữ (tiếng Việt và tiếng Anh).
- Lượt bấm từng kênh hiện ở mục Số liệu (đếm theo đường dẫn, xem [dem-khach.md](dem-khach.md)).

## Bản này chưa có
- Chat trực tiếp trên web, chatbot, hộp thư chung cho nhiều nhân viên.
- Khung chat Zalo OA gắn vào trang.
- Ẩn mục cài đặt với Người viết bài (làm cùng việc 2, nhiều người quản trị).

## Cách dùng
- Người quản trị: Thông tin chung → Nút nhắn nhanh → bật "Hiện nút trên trang" → kiểm tra số Zalo (để trống thì dùng số ở phần Liên hệ) → điền trang Facebook nếu có → chọn giờ trả lời → Lưu → mở web thấy nút ở góc.
- Khách: xem phòng Deluxe, chọn ngày 20 đến 22/12 → bấm "Hỏi nhanh" → bấm "Nhắn Messenger" → Messenger mở ra với câu hỏi đã điền → bấm gửi.

## Các tình huống khác
- Nút tắt, hoặc không kênh nào đủ thông tin: nút không hiện. Trang quản trị báo "Chưa có kênh nào đủ thông tin nên nút chưa hiện".
- Kênh bật mà thiếu thông tin: ô của kênh báo "Chưa có số nên kênh này chưa hiện." hoặc "Chưa có trang Facebook nên Messenger chưa hiện."
- Số điện thoại sai: "Số điện thoại chưa đúng, ví dụ 0912345678", không cho lưu. Trang Facebook, Zalo OA sai cũng báo và không cho lưu.
- Trình duyệt không cho chép chữ: Zalo vẫn mở, chỉ không có câu báo đã chép.
- Trang quản trị và trang xem thử của Studio không hiện nút.

## Quy tắc
- Giờ trả lời theo giờ Việt Nam, chọn theo giờ chẵn. Giờ bắt đầu lớn hơn giờ kết thúc nghĩa là trả lời qua đêm; 0:00 đến 24:00 là cả ngày.
- Câu chào tối đa 120 chữ cái. Tối đa 4 kênh, thứ tự cố định: Zalo, Gọi điện, Messenger, WhatsApp.
- Có Zalo OA thì nút mở OA thay cho số Zalo.
- Không chèn mã của Zalo hay Facebook vào trang; chỉ mở đường dẫn `zalo.me`, `tel:`, `m.me`, `wa.me`.

## Thông tin cần lưu
Trong thông tin chung của web (`siteConfig.quickContact`), không đi theo giao diện hay gói giao diện: bật/tắt, kênh nào bật, số Zalo, đường dẫn Zalo OA, số gọi, trang Facebook, số WhatsApp, giờ bắt đầu và kết thúc, câu chào. Đây là thông tin công khai, không nhạy cảm. Không lưu gì của khách.

## Chữ chính trên màn hình
- Nút: "Hỏi nhanh"
- Bảng: "Bạn cần hỏi gì? Chọn cách liên hệ" (hoặc câu chào tự đặt)
- Kênh: "Hỏi qua Zalo", "Gọi điện", "Nhắn Messenger", "Nhắn WhatsApp"
- Zalo: "Đã chép câu hỏi. Dán vào Zalo để gửi."
- Cài đặt: "Nút nhắn nhanh", "Hiện nút trên trang", "Trả lời từ", "Câu chào"

## Tiêu chí hoàn thành
- [ ] Bật nút trong Thông tin chung và thấy nút trên trang web.
- [ ] Trên điện thoại, nút không che nút Đặt phòng.
- [ ] Bấm Messenger trong trang phòng thì câu hỏi có tên phòng và ngày đã chọn.
- [ ] Bấm Zalo thì câu hỏi được chép và Zalo mở ra (cần thử thật trên điện thoại và máy tính).
- [ ] Bấm Gọi điện trên điện thoại thì máy gọi đúng số.
- [ ] Tắt hết kênh thì nút biến mất.
- [ ] Ngoài giờ thì thấy câu báo giờ trả lời.
- [ ] Trang Số liệu có số lượt bấm từng kênh.

## Công sức
Nhỏ.
