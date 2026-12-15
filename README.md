# LOM Booking CMS — Website Giới Thiệu, Visual Theme Studio & Đặt Phòng Trực Tiếp (Firebase)

Dự án **CMS + Website ngoài độc lập** dùng **Firebase (Cloud Firestore + Firebase Storage + tùy chọn Firebase Auth)** để lưu nội dung truyền thông, cấu hình **Visual Theme & Block Studio** và hình ảnh; kết nối trực tiếp cổng Public Booking API của **LOM (`lom-the18thplace`)**.

> **Kiến trúc triển khai chuẩn (Hướng A — 1 Tổ chức duy nhất trên LOM):** Cùng một mã nguồn `cms-the18thplace` được deploy thành **mỗi địa điểm 1 website CMS riêng**, gắn với **1 project Firebase riêng** và khóa cứng qua biến **`LOM_LOCATION_CODE`**.

---

## 1. Nguyên tắc kiến trúc cốt lõi

1. **Client / CMS tuyệt đối không được tự sáng tác phòng & Khóa cứng cơ sở (Hướng A):**
   - Toàn bộ danh sách cơ sở, phòng, sức chứa, tiện nghi gốc, bảng giá ngày thường/cuối tuần, quy tắc Lễ/Khuyến mãi và lịch trống chỉ được đọc một chiều từ LOM (`GET /catalog`, `GET /calendar`, `GET /availability`, `POST /quote`, `POST /bookings`).
   - Khi cấu hình **`LOM_LOCATION_CODE`** (ví dụ `HN`), toàn bộ trang công khai, `/admin`, và các proxy API `/api/lom/*` bị khóa cứng chỉ phục vụ đúng cơ sở đó (mọi truy vấn sang cơ sở khác bị chặn `403`/`404`).
   - Collection `cms_room_profiles` trong Cloud Firestore dùng đúng `lomSpaceId` làm Document ID — CMS không có API/nút tạo hoặc xóa phòng và bỏ qua mọi trường giá tiền gửi lên từ trình duyệt.
   - Khi phòng bị tắt mở bán trên LOM, website tự ẩn ngay (`404`), còn nội dung tiếp thị trên Firestore vẫn giữ để tái sử dụng khi mở lại phòng.
2. **Bảo mật chặt Firebase Rules & Proxy IP khách:**
   - [firestore.rules](file:///home/antigravity/lom-booking-cms/firestore.rules): chặn đọc/ghi trực tiếp từ trình duyệt; toàn bộ truy cập đi qua Next.js server bằng `firebase-admin` (đã xác thực session Admin & kiểm tra phòng thật từ LOM).
   - [storage.rules](file:///home/antigravity/chuotbeo8x/cms-the18thplace/storage.rules): chặn ghi trực tiếp từ trình duyệt và từ chối mọi đường dẫn ngoài `cms-media`; toàn bộ ảnh tải qua `/api/admin/upload` kiểm tra chữ ký nhị phân (PNG, JPG, WebP, GIF ≤ 4 MB) rồi lưu lên Firebase Storage (`cms-media/...`).
   - Khai báo `LOM_PROXY_SECRET` khớp với `PUBLIC_BOOKING_PROXY_SECRET` trên Supabase LOM để proxy Next.js chuyển tiếp IP thật của khách đặt phòng (`x-lom-client-ip`) nhằm áp dụng rate-limit và Turnstile chuẩn theo từng khách. Chỉ đặt `TRUST_CLOUDFLARE_IP=true` khi traffic đi qua Cloudflare proxy.
   - Bật `NEXT_PUBLIC_TURNSTILE_SITE_KEY` để nhúng widget Cloudflare Turnstile thật trên form đặt phòng; các response đều gắn security headers (`X-Content-Type-Options`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`).
3. **Visual Theme & Block Studio + Hệ thống viết bài:**
   - 4 bộ giao diện chuẩn (`Indochine Boutique`, `Nhiệt Đới Mộc Mạc`, `Tối Giản Hiện Đại`, `Indochine Đêm / Nocturne`), bảng màu chuẩn W3C DTCG + OKLCH kèm kiểm tra tương phản WCAG AA, trình dựng `Header`/`Footer`, 16 loại block kéo-thả, lưu bản nháp (`Draft`), xem trước trực tiếp (`/admin/preview`) và khôi phục lịch sử phiên bản (`Snapshot`).
   - Trình soạn thảo Markdown an toàn gắn trực tiếp thẻ đặt phòng thật đồng bộ từ LOM.

---

## 2. Cấu trúc Firestore Collections *(trên Firebase project riêng của từng địa điểm)*

| Collection | Document ID | Nội dung lưu trữ |
|---|---|---|
| `cms_site_config` | `default`, `studio_draft`, `theme_presets`, `studio_snapshots` | Thương hiệu & cấu hình Studio xuất bản (`default`), bản nháp (`studio_draft`), preset tự lưu (`theme_presets`), lịch sử xuất bản (`studio_snapshots`) |
| `cms_studio_snapshots` | `{snapshotId}` | Từng bản snapshot lịch sử Studio (giữ ngoài document tổng để tránh chạm giới hạn 1 MiB của Firestore) |
| `cms_location_themes` | `{LOCATION_CODE}` | *(Tùy chọn cho trang `/co-so/[code]` hoặc chế độ đa cơ sở)* |
| `cms_room_profiles` | `{lomSpaceId}` (UUID từ LOM) | Tên marketing, slug, mô tả Markdown, điểm nổi bật, album ảnh, SEO, thứ tự |
| `cms_posts` | `{postId}` | Bài viết giới thiệu / cẩm nang (`status`: `draft` / `published`, `attachedSpaceIds`) |

---

## 3. Hướng dẫn kết nối Firebase & Triển khai (Theo từng Địa điểm — Hướng A)

1. **Tạo dự án Firebase riêng cho địa điểm:**
   - Bật **Cloud Firestore** (Production mode).
   - Bật **Firebase Storage**.
   - *(Khuyên dùng)* Bật **Firebase Authentication → Email/Password** và tạo tài khoản riêng cho nhân sự quản trị CMS của địa điểm đó.
2. **Đẩy Security Rules & Indexes lên Firebase:**
   ```bash
   firebase login
   firebase use <FIREBASE_PROJECT_ID>
   firebase deploy --only firestore,storage
   ```
3. **Cấu hình biến môi trường (`.env.local` khi chạy cục bộ, hoặc Secret/Env trên Firebase App Hosting / Vercel):**
   - Xem chi tiết các biến trong [.env.example](file:///home/antigravity/chuotbeo8x/cms-the18thplace/.env.example):
     - `LOM_API_BASE` (trên production `CMS_DEMO_LOM_SNAPSHOT` mặc định fail-closed trừ khi đặt tường minh `'true'`)
     - `LOM_LOCATION_CODE` (bắt buộc với deploy Hướng A để khóa cứng 1 cơ sở, VD: `HN`)
     - `LOM_PROXY_SECRET` (tùy chọn, khớp `PUBLIC_BOOKING_PROXY_SECRET` trên Supabase LOM) & `TRUST_CLOUDFLARE_IP=false`
     - `SITE_URL` & `NEXT_PUBLIC_TURNSTILE_SITE_KEY`
     - `FIREBASE_SERVICE_ACCOUNT_JSON` (hoặc bộ 3 `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, hoặc `FIREBASE_USE_ADC=true` nếu deploy bằng Firebase App Hosting cùng [apphosting.yaml](file:///home/antigravity/chuotbeo8x/cms-the18thplace/apphosting.yaml))
     - `FIREBASE_STORAGE_BUCKET` (VD: `your-project.firebasestorage.app`)
     - `FIREBASE_WEB_API_KEY` & `FIREBASE_ADMIN_EMAILS` (nếu đăng nhập bằng Firebase Auth)
     - `CMS_ADMIN_PASSWORD` & `CMS_SESSION_SECRET`
4. **Khai báo CORS trên LOM:** Thêm domain chính thức của website địa điểm mới vào biến `PUBLIC_BOOKING_ALLOWED_ORIGINS` trên Supabase Edge Function `public-booking`.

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
npm run check-i18n
npm run build
```

---

## 5. Quy trình phối hợp vận hành CMS ↔ LOM

Tài liệu quy trình phối hợp chuẩn giữa đội ngũ **Quản trị CMS / Marketing** và các bộ phận vận hành trên **LOM (`chuotbeo8x/lom-the18thplace`)** được lưu trữ tập trung tại repository `chuotbeo8x/lom-the18thplace`:

- **SOP tổng thể liên bộ phận (`SOP-OPS-001`):** `docs/INTER_DEPARTMENT_WORKFLOW_SOP.md` (mô hình Hướng A: 1 Tổ chức LOM — Mỗi địa điểm 1 Website CMS riêng, xem đặc biệt `QT-01` và `QT-05`).
- **Sổ tay thực hành Kế toán & Quản trị CMS:** `docs/sop/PLAYBOOK_FINANCE_CMS.md` (hướng dẫn khu vực `/admin`, quy trình **Visual Theme & Block Studio** với `Draft` → `/admin/preview` → `Xuất bản` & `Snapshot`, chuẩn tải ảnh ≤ 4 MB, khóa cứng `LOM_LOCATION_CODE`).


