# LOM Booking CMS — Website Giới Thiệu, Đa Giao Diện & Đặt Phòng Trực Tiếp

Dự án **CMS + Website ngoài độc lập** gắn vào cổng Public Booking API của **LOM (`lom-the18thplace`)**.

## Nguyên tắc kiến trúc cốt lõi

1. **Client / CMS tuyệt đối không được tự sáng tác phòng:**
   - Toàn bộ danh sách cơ sở, phòng, sức chứa, tiện nghi gốc, bảng giá ngày thường/cuối tuần, quy tắc Lễ/Khuyến mãi và lịch trống chỉ được đọc một chiều từ LOM (`GET /catalog`, `GET /calendar`, `GET /availability`, `POST /quote`, `POST /bookings`).
   - Bảng `cms_room_profiles` khóa chặt theo `lom_space_id` thật từ LOM — CMS không có API hay nút tạo/xóa phòng và bỏ qua mọi trường giá tiền gửi lên từ trình duyệt.
   - Khi phòng bị tắt mở bán trên LOM, website tự ẩn ngay (trả `404`), còn nội dung tiếp thị trong CMS được giữ ở danh sách lưu trữ.
2. **Multiple Theme & Custom Theme:**
   - Có sẵn 3 bộ giao diện khác biệt hoàn toàn (`boutique`, `homestay`, `minimal`), tùy biến bảng màu hex, cặp font chữ tiếng Việt, bo góc, bật/tắt & sắp xếp khối trang chủ, và chọn theme riêng theo từng mã cơ sở (`/co-so/[code]`).
3. **Hệ thống bài viết giới thiệu chuẩn SEO:**
   - Viết bài bằng Markdown an toàn (chống XSS HTML/URL nguy hiểm) và nhúng trực tiếp thẻ phòng thật đồng bộ từ LOM vào cuối bài viết.

## Chạy cục bộ

```bash
cp .env.example .env.local
npm install
npm run dev
```

- Trang chủ công khai: `http://localhost:3000`
- Trang quản trị CMS: `http://localhost:3000/admin` (mật khẩu cục bộ mặc định `lom-cms-dev` khi chưa đặt `CMS_ADMIN_PASSWORD`)

> Khi bỏ trống `LOM_API_BASE` ở môi trường phát triển, ứng dụng tự bật chế độ mô phỏng khớp 100% chuẩn API LOM để dùng thử đầy đủ luồng tra lịch, báo giá, mã ưu đãi (`WELCOME10`) và đặt phòng `pending`. Khi triển khai production trên Vercel, đặt `CMS_DEMO_LOM_SNAPSHOT=false` và điền `LOM_API_BASE`.

## Lưu trữ dữ liệu & Triển khai Production

- **Tùy chọn A (Nhanh nhất):** Không cần DB riêng nếu chạy trên máy chủ có ổ đĩa cố định — CMS lưu tự động vào `data/cms-store.json`.
- **Tùy chọn B (Vercel / Production chuẩn):** Chạy `supabase/cms_schema.sql` trên Postgres/Supabase riêng của CMS, sau đó điền `CMS_DATABASE_URL`, `LOM_API_BASE`, `CMS_ADMIN_PASSWORD`, `CMS_SESSION_SECRET`, `CMS_DEMO_LOM_SNAPSHOT=false`.

## Kiểm thử

```bash
npm run typecheck
npm run lint
npm test
npm run build
```
