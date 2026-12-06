# LOM Booking CMS — Website Giới Thiệu, Đa Giao Diện & Đặt Phòng Trực Tiếp (Firebase)

Dự án **CMS + Website ngoài độc lập** dùng **Firebase (Cloud Firestore + Firebase Storage + tùy chọn Firebase Auth)** để lưu nội dung truyền thông, giao diện đa theme và hình ảnh; kết nối trực tiếp cổng Public Booking API của **LOM (`lom-the18thplace`)**.

---

## 1. Nguyên tắc kiến trúc cốt lõi

1. **Client / CMS tuyệt đối không được tự sáng tác phòng:**
   - Toàn bộ danh sách cơ sở, phòng, sức chứa, tiện nghi gốc, bảng giá ngày thường/cuối tuần, quy tắc Lễ/Khuyến mãi và lịch trống chỉ được đọc một chiều từ LOM (`GET /catalog`, `GET /calendar`, `GET /availability`, `POST /quote`, `POST /bookings`).
   - Collection `cms_room_profiles` trong Cloud Firestore dùng đúng `lomSpaceId` làm Document ID — CMS không có API/nút tạo hoặc xóa phòng và bỏ qua mọi trường giá tiền gửi lên từ trình duyệt.
   - Khi phòng bị tắt mở bán trên LOM, website tự ẩn ngay (`404`), còn nội dung tiếp thị trên Firestore vẫn giữ để tái sử dụng khi mở lại phòng.
2. **Bảo mật chặt Firebase Rules:**
   - [firestore.rules](file:///home/antigravity/lom-booking-cms/firestore.rules): chặn đọc/ghi trực tiếp từ trình duyệt; toàn bộ truy cập đi qua Next.js server bằng `firebase-admin` (đã xác thực session Admin & kiểm tra phòng thật từ LOM).
   - [storage.rules](file:///home/antigravity/lom-booking-cms/storage.rules): chặn ghi trực tiếp từ trình duyệt; toàn bộ ảnh tải qua `/api/admin/upload` kiểm tra chữ ký nhị phân (PNG, JPG, WebP, GIF ≤ 5 MB) rồi lưu lên Firebase Storage (`cms-media/...`).
3. **Multiple Theme & Custom Theme + Hệ thống viết bài:**
   - 3 giao diện (`Indochine Boutique`, `Nhiệt Đới Mộc Mạc`, `Tối Giản Hiện Đại`), chỉnh màu hex, font tiếng Việt, bo góc, sắp xếp khối trang chủ và chọn theme riêng theo từng cơ sở (`/co-so/[code]`).
   - Trình soạn thảo Markdown an toàn gắn trực tiếp thẻ đặt phòng thật đồng bộ từ LOM.

---

## 2. Cấu trúc Firestore Collections

| Collection | Document ID | Nội dung lưu trữ |
|---|---|---|
| `cms_site_config` | `default` | Tên thương hiệu, hero, story, thông tin liên hệ, `themeId`, `customTheme`, thứ tự các khối trang chủ |
| `cms_location_themes` | `{LOCATION_CODE}` (VD: `HN`, `DL`) | Theme riêng theo từng cơ sở |
| `cms_room_profiles` | `{lomSpaceId}` (UUID từ LOM) | Tên marketing, slug, mô tả Markdown, điểm nổi bật, album ảnh, SEO, thứ tự |
| `cms_posts` | `{postId}` | Bài viết giới thiệu / cẩm nang (`status`: `draft` / `published`, `attachedSpaceIds`) |

---

## 3. Hướng dẫn kết nối Firebase & Triển khai

1. **Tạo dự án Firebase:**
   - Bật **Cloud Firestore** (Production mode).
   - Bật **Firebase Storage**.
   - *(Tùy chọn)* Bật **Firebase Authentication → Email/Password** và tạo tài khoản cho người quản trị CMS.
2. **Đẩy Security Rules & Indexes lên Firebase:**
   ```bash
   firebase login
   firebase use <FIREBASE_PROJECT_ID>
   firebase deploy --only firestore,storage
   ```
3. **Cấu hình biến môi trường (`.env.local` khi chạy cục bộ, hoặc Secret/Env trên Firebase App Hosting / Vercel):**
   - Xem chi tiết các biến trong [.env.example](file:///home/antigravity/lom-booking-cms/.env.example):
     - `LOM_API_BASE` (+ `CMS_DEMO_LOM_SNAPSHOT=false` trên production)
     - `FIREBASE_SERVICE_ACCOUNT_JSON` (hoặc bộ 3 `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, hoặc `FIREBASE_USE_ADC=true` nếu deploy bằng Firebase App Hosting cùng [apphosting.yaml](file:///home/antigravity/lom-booking-cms/apphosting.yaml))
     - `FIREBASE_STORAGE_BUCKET` (VD: `your-project.firebasestorage.app`)
     - `FIREBASE_WEB_API_KEY` & `FIREBASE_ADMIN_EMAILS` (nếu đăng nhập bằng Firebase Auth)
     - `CMS_ADMIN_PASSWORD` & `CMS_SESSION_SECRET`

---

## 4. Chạy cục bộ & Kiểm thử

```bash
cp .env.example .env.local
npm install
npm run dev
```

- Trang công khai: `http://localhost:3000`
- Trang quản trị CMS: `http://localhost:3000/admin` (cục bộ mặc định mật khẩu `lom-cms-dev` nếu chưa điền Firebase Auth / `CMS_ADMIN_PASSWORD`)

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

---

## 5. Quy trình phối hợp vận hành CMS ↔ LOM

Tài liệu quy trình phối hợp chuẩn giữa đội ngũ **Quản trị CMS / Marketing** và các bộ phận vận hành trên **LOM (`chuotbeo8x/lom-the18thplace`)** được lưu trữ tập trung tại repository `chuotbeo8x/lom-the18thplace`:

- **SOP tổng thể liên bộ phận (`SOP-OPS-001`):** `docs/INTER_DEPARTMENT_WORKFLOW_SOP.md` (xem đặc biệt `QT-01: Mở bán phòng, Thiết lập Giá/Lễ/Voucher & Truyền thông CMS` và `QT-05: Ẩn phòng tự động khi bảo trì Nghiêm trọng`).
- **Sổ tay thực hành Kế toán & Quản trị CMS:** `docs/sop/PLAYBOOK_FINANCE_CMS.md` (hướng dẫn 4 tab `/admin`, chuẩn tải ảnh ≤ 5 MB, đồng bộ 1 chiều từ LOM và chẩn đoán phòng không hiển thị trên website).

