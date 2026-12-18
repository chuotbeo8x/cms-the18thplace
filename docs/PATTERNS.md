# Cách giải chuẩn

Mỗi vấn đề chỉ có một cách giải. Trước khi viết code mới, xem bảng này trước.

| Vấn đề | Cách giải chuẩn | File |
|---|---|---|
| Chữ hiển thị ở trang quản trị | Không viết cứng. Client component dùng `useTranslations('admin')` hoặc `useTranslations('common')`; server component dùng `getTranslations(...)`. Chữ có thẻ in đậm, code thì dùng `t.rich`. Có số hoặc tên thì truyền biến, không ghép chuỗi | `src/locales/<ngôn ngữ>/*.json`, `src/i18n/` |
| Thêm chữ mới | Thêm key vào **mọi** ngôn ngữ cùng lúc (vi và en). Chữ dùng ở nhiều nơi (Lưu, Huỷ, Đăng xuất) để trong `common.json`; chữ riêng admin để trong `admin.json`. Key đặt theo ý nghĩa, ví dụ `login.submit` | `src/locales/` |
| Kiểm tra file ngôn ngữ | `npm run check-i18n` (CI cũng chạy). Thiếu, thừa key hoặc chữ rỗng là lỗi | `scripts/check-i18n.mjs` |
| Thêm nhóm chữ mới (namespace) | Tạo file json ở mọi ngôn ngữ rồi thêm tên vào `MESSAGE_NAMESPACES` | `src/i18n/config.ts` |
| Kiểu dáng (mọi nơi) | Chỉ dùng class chuẩn của Tailwind ngay trong JSX (`bg-stone-50`, `p-4`, `rounded-lg`...). Không viết CSS riêng, không mã màu hex, không `style` trừ giá trị người dùng tự nhập (chiều cao logo, khoảng trống). Gộp class bằng `cx()` | `src/lib/cx.ts` |
| File CSS | `site.css` (web công khai), `admin.css` (chỉ trong `/admin`), `theme.css` (font, chế độ tối, bảng màu `brand-*`, `accent-*`, `base-*`). Không thêm file CSS khác | `src/styles/` |
| Màu theo giao diện ở web công khai | Dùng bảng màu `brand-*` (màu chính), `accent-*` (màu nhấn), `base-*` (màu nền, chữ) như mọi bảng màu Tailwind, ví dụ `bg-brand-700`, `text-base-600`. Không dùng thẳng `emerald-*`, `stone-*` ở web công khai | `src/styles/theme.css` |
| Giao diện đổi màu, bo góc, cỡ chữ | `resolveTheme(siteConfig.theme)` rồi `themeToCssVariables()`: trỏ `brand-*`, `accent-*`, `base-*` sang một bảng màu Tailwind, đổi `--radius-*`, `--text-*`, `--font-heading`. Màu chỉ chọn trong `THEME_HUES`, `THEME_NEUTRALS` | `src/lib/themes.ts` |
| Vùng tối (khối nền tối, đầu trang tối, chân trang tối) | `data-color-mode="dark"` cùng `style={BRAND_TONE_VARIABLES}` và `bg-base-900 text-base-50` | `src/lib/themes.ts` |
| Class dùng chung cho web công khai | Khung, khoảng cách khối, tiêu đề, nút, ô nhập, thẻ, thông báo: lấy từ `site-ui.ts` (`containerClass`, `sectionPadClass`, `buttonClass`, `fieldInputClass`, `cardClass`, `noticeClass`...). Không tự viết lại chuỗi class ở từng khối | `src/components/site-ui.ts` |
| Thành phần dùng chung cho web công khai | `SectionHeading`, `SmartLink` (link trong, ngoài, `#`, `tel:`), `StatusPage` (trang lỗi, không tìm thấy), `PreviewBanner` (dải xem bản nháp), `ArticleCard` | `src/components/SiteSection.tsx`, `src/components/ArticleCard.tsx` |
| Chọn một trong vài lựa chọn ngắn (admin) | `ChoiceGroup` | `src/components/admin/ui/Field.tsx` |
| Lựa chọn nâng cao ít khi cần (admin) | `Disclosure`, đóng sẵn | `src/components/admin/ui/Disclosure.tsx` |
| Cảnh báo ngay trong biểu mẫu, kèm nút sửa (admin) | `Callout tone="warning"`; không dùng thông báo nhanh cho việc cần sửa | `src/components/admin/ui/Panel.tsx` |
| Nạp CSS admin và Studio | Chỉ nạp ở `src/app/admin/layout.tsx`, để khách xem web không phải tải phần này | `src/app/admin/layout.tsx` |
| Giá trị mặc định khi chạy trên máy | Để trong một file hằng số dùng chung, không lặp ở nhiều nơi | `src/lib/admin-dev-defaults.ts` |
| Ngày, giờ, tiền | `src/lib/format.ts` | `src/lib/format.ts` |
| Nút, ô nhập, công tắc, chọn màu, nhãn trạng thái, khung, tiêu đề trang | Dùng thành phần trong `src/components/admin/ui` (nhập từ `@/components/admin/ui`). Không tự dựng nút hay ô nhập ở từng màn hình. Mỗi màn hình tối đa một nút `variant="primary"` | `src/components/admin/ui/` |
| Ô nhập có nhãn, gợi ý, lỗi | `Field` bọc ô nhập, truyền `id`, `describedBy`, `invalid` cho ô bên trong. Ô không bắt buộc ghi `optional` (hiện chữ "Tuỳ chọn") | `src/components/admin/ui/Field.tsx` |
| Gọi API của trang quản trị | `adminFetch` / `adminSend` từ `@/lib/admin-api`. Lỗi luôn là `AdminApiError` có mã | `src/lib/admin-api.ts` |
| Hiện lỗi cho người dùng | `useAdminErrorMessage()` đổi mã lỗi thành câu trong `admin.errors.<mã>`. Mã mới thì thêm câu vào vi và en | `src/components/admin/ui/use-admin-error.ts` |
| Tải ảnh lên | `ImageInput` (một ảnh), `ImageGallery` (nhiều ảnh, kéo hoặc bấm mũi tên để đổi thứ tự), hoặc `useImageUpload(folder)` nếu cần nút riêng | `src/components/admin/ui/ImageInput.tsx`, `ImageGallery.tsx` |
| Báo kết quả ngắn | `useToast()` → `success / error / info`. Xoá thì báo "Đã xoá" kèm nút Hoàn tác thay vì hỏi trước | `src/components/admin/ui/Toast.tsx` |
| Hỏi lại trước việc không hoàn tác được | `ConfirmDialog` với `tone="danger"`, nút ghi rõ việc ("Xoá vĩnh viễn") | `src/components/admin/ui/ConfirmDialog.tsx` |
| Đang tải, trống, lỗi | `QueryState` (hoặc `Skeleton`, `EmptyState`, `ErrorState` riêng lẻ) | `src/components/admin/ui/QueryState.tsx` |
| Danh sách bên trái, chi tiết bên phải | `ListDetail` (có ô tìm, nhãn trạng thái, tự xếp chồng trên điện thoại) | `src/components/admin/ui/ListDetail.tsx` |
| Soạn nội dung dài | `MarkdownEditor` (tab Viết và Xem trước) | `src/components/admin/ui/MarkdownEditor.tsx` |
| Thêm một trang quản trị | Tạo `src/app/admin/(app)/<đường-dẫn>/page.tsx` chỉ gọi một component trong `src/components/admin/pages/`; thêm đường dẫn vào `ADMIN_ROUTES`, quyền vào `SECTION_PERMISSION` và mục vào thanh bên `AdminShell` | `src/lib/admin-state.ts`, `src/lib/admin-roles.ts`, `src/components/admin/workspace/AdminShell.tsx` |
| Dữ liệu chung của trang quản trị | `useAdminWorkspace()` → `data`, `loading`, `error`, `reload()`, `patch()`. Tải một lần cho mọi trang, không tự gọi `/api/admin/state` ở từng trang | `src/components/admin/workspace/AdminWorkspace.tsx` |
| Form còn thay đổi chưa lưu | `useUnsavedChanges(key, dirty)`; trước khi đổi mục trong danh sách thì `await confirmLeave()`. Thanh bên và Đăng xuất tự hỏi lại | `src/components/admin/workspace/AdminWorkspace.tsx` |
| Đăng nhập | Layout `src/app/admin/(app)/layout.tsx` lấy người đang đăng nhập bằng `getSessionPrincipal()`; chưa đăng nhập thì hiện `LoginScreen`. Đăng nhập, đăng xuất xong gọi `router.refresh()` | `src/app/admin/(app)/layout.tsx` |
| Chặn một API quản trị theo quyền | `const gate = await requireAdmin(req, 'rooms'); if (gate.denied) return gate.denied;` rồi dùng `gate.principal`. Không tự đọc cookie | `src/lib/api-utils.ts` |
| Vai trò và quyền | `can(role, quyền)`, `canOpenSection(role, mục)`; quyền bài viết `decidePostWrite`, `canDeletePost`, `visiblePostsFor`. Thêm quyền mới thì sửa `ROLE_PERMISSIONS` | `src/lib/admin-roles.ts` |
| Người đang đăng nhập | Trang, layout: `getSessionPrincipal()`. API: `getAdminPrincipal(req)` (hoặc `requireAdmin`). Màn hình admin: `useAdminWorkspace().viewer` | `src/lib/auth.ts`, `src/components/admin/workspace/AdminWorkspace.tsx` |
| Mời, khoá, đổi vai trò, đăng nhập bằng email | `loginWithAccount`, `setupFirstOwner`, `inviteAdmin`, `updateAdmin`, `requestPasswordReset`; lỗi là `AdminAccountError` có mã, API đổi bằng `codedErrorResponse` | `src/lib/admin-accounts.ts` |
| Gọi Firebase Auth | Chỉ qua `getIdentityProvider()`; kiểm thử thay bằng `setIdentityProviderForTests` | `src/lib/identity.ts` |
| Ghi nhật ký hoạt động | `recordAudit(editorRefOf(principal), 'post.publish', tên mục)`. Việc mới thì thêm vào `AUDIT_ACTIONS` và câu ở `admin.audit.actions` | `src/lib/admin-users-store.ts`, `src/lib/admin-roles.ts` |
| Ghi ai sửa nội dung | Truyền `editorRefOf(principal)` vào `upsertCmsPost` / `upsertRoomEditorialProfile`; hiện bằng `<EditedBy by={...} />` | `src/lib/cms-store.ts`, `src/components/admin/pages/EditedBy.tsx` |
| Chặn gửi dồn dập | `const overLimit = createRateLimiter(cửa sổ ms, số lần)` rồi `overLimit(ip)`; giữ trong bộ nhớ, không lưu | `src/lib/rate-limit.ts` |
| Menu "Việc khác" cho việc phụ (nhân bản, xoá, mở trang) | `Menu` với danh sách `items`; mục xoá đặt `danger`, mục mở trang đặt `href` (mở thẻ mới) | `src/components/admin/ui/Menu.tsx` |
| Vài lựa chọn có tên dài hoặc cần giải thích | `ChoiceGroup layout="stack"`, mỗi lựa chọn có `description` | `src/components/admin/ui/Field.tsx` |
| Phần nào thuộc giao diện, phần nào thuộc web | Giao diện = `ThemeDesign` (theme, blocks, headerConfig, footerConfig). Tách ra bằng `designFromSite`, ghép vào web bằng `applyDesignToSite`, làm sạch bằng `sanitizeThemeDesign`. Tên, logo, liên hệ, phòng, bài viết không đi theo giao diện | `src/lib/theme-versions.ts` |
| Nhiều giao diện của một web | Đọc, tạo, sửa, xoá, dùng qua `getThemeVersionsData`, `createThemeVersion`, `updateThemeVersion`, `deleteThemeVersion`, `activateThemeVersion`. Giao diện đang dùng luôn lấy theo web đang chạy, sửa qua Lưu nháp → Đăng lên web; giao diện khác lưu thẳng | `src/lib/cms-store.ts`, `src/app/api/admin/theme/versions/` |
| Gói giao diện (xuất, nhập) | `buildThemePackage` để xuất (bỏ liên hệ), `parseThemePackageText` / `parseThemePackage` để nhập, lỗi trả mã `package_*` | `src/lib/theme-versions.ts` |
| Thêm một gói có sẵn | Thêm tệp `<id>.theme.json` vào `src/theme-packages/` rồi khai báo trong `index.ts`; bài kiểm tra tự đọc thử và kiểm tra độ tương phản | `src/theme-packages/` |
| Danh sách giao diện trong Studio | `ThemeVersionsPanel`, nằm ở thẻ "Giao diện" của cột trái | `src/components/admin/studio/ThemeVersionsPanel.tsx` |
| Cột phải của Studio (sửa khối, đầu trang, chân trang) | `InspectorShell` (tên, mô tả, nút nhanh, thẻ), bên trong là `InspectorGroup`, `TextField`, `HrefField`, `LinkItemFields` | `src/components/admin/studio/InspectorShell.tsx`, `chrome-fields.tsx` |
| Thêm ô sửa cho một loại khối | Khai báo trong `BLOCK_FIELDS`, nhãn ở `admin.blocks.types.<loại>.fields.<key>` (hoặc `admin.blocks.fields.<key>` dùng chung). Không viết JSX riêng cho từng khối | `src/components/admin/studio/block-fields.ts` |
| Tên, mô tả, kiểu của khối và bố cục đầu/chân trang | Chỉ để mã trong code (`BLOCK_REGISTRY`, `HEADER_LAYOUT_IDS`, `FOOTER_LAYOUT_IDS`); chữ ở `admin.blocks.types.*` và `admin.studio.header/footer.layouts.*` | `src/lib/blocks/registry.ts`, `src/lib/chrome-config.ts` |
| Danh sách kéo thả trong một khối (câu hỏi, ảnh, mục menu) | `SortableNestedList` (có `max`, nút lên/xuống cho người dùng bàn phím) | `src/components/admin/studio/SortableNestedList.tsx` |
| Tiêu đề, mô tả, ảnh chia sẻ của một trang công khai | `generateMetadata` gọi `buildPageMetadata({ site, path, ... })`. Layout gốc dùng `buildRootMetadata`. Không tự viết `openGraph` ở từng trang | `src/lib/page-metadata.ts` |
| Tiêu đề, mô tả, ảnh mặc định của web | `resolveSiteSeo(site)`; rút gọn đoạn văn bằng `clipText` | `src/lib/seo.ts` |
| Dữ liệu cho Google (JSON-LD) | `<JsonLd data={buildLodgingJsonLd(...)} />` hoặc `buildRoomJsonLd`; không tự chèn thẻ script | `src/components/JsonLd.tsx`, `src/lib/seo.ts` |
| Địa chỉ web và có mở cho Google không | `getPublicSiteInfo()` (đọc `SITE_URL`, `VERCEL_*`) | `src/lib/site-url.ts` |
| Chữ trên web công khai | `getTranslations('storefront')`, file `storefront.json` | `src/locales/<ngôn ngữ>/storefront.json` |
| Dữ liệu web trong một lần tải trang | `getCmsStateForRequest()` và `loadStorefrontData()` (gọi nhiều lần trong một lần tải chỉ đọc một lần) | `src/lib/page-data.ts` |
| Đếm một việc khách làm trên web công khai | `trackEvent({ e: ... })` từ `@/lib/analytics-client`. Sự kiện mới thì thêm vào `ANALYTICS_EVENTS` và `incrementsForEvent`. Lượt xem trang và lượt bấm link liên hệ đã tự đếm ở `AnalyticsBeacon`, không đếm lại | `src/lib/analytics.ts`, `src/components/AnalyticsBeacon.tsx` |
| Nút nhắn nhanh: kênh nào hiện, đường dẫn kèm câu hỏi, giờ trả lời | `resolveQuickContact(site)`, `contactHref(link, message)`, `isWithinReplyHours`. Đọc số điện thoại, trang Facebook, Zalo OA bằng `normalizePhone`, `parseMessengerPage`, `parseZaloOaUrl` | `src/lib/quick-contact.ts` |
| Cho nút nhắn nhanh biết khách đang hỏi về phòng nào, ngày nào | `setQuickContactTopic({ room, checkIn, checkOut })`, xoá bằng `setQuickContactTopic(null)` khi rời trang | `src/lib/quick-contact-topic.ts` |
| Đọc, ghi số liệu theo ngày | `recordAnalytics`, `readAnalyticsDays`, `getAnalyticsReport` | `src/lib/analytics-store.ts` |
| Xem thử mọi thành phần | Trang `/admin/ui-kit`, chỉ có khi chạy trên máy hoặc bản xem trước. Thêm thành phần mới thì thêm vào trang này | `src/components/admin/kit/UiKitShowcase.tsx` |

## Màu và cỡ của trang quản trị

Trang quản trị dùng thẳng thang Tailwind: nền và chữ `stone-*`, màu chính `emerald-800` (di chuột `emerald-900`), lỗi `red-*`, cảnh báo `amber-*`, thành công `emerald-*`. Bo góc ô nhập và nút `rounded-lg`, thẻ `rounded-xl`. Vòng focus `focus-visible:ring-3 focus-visible:ring-emerald-600/40`. Nút và ô nhập đã có sẵn trong `src/components/admin/ui`, không tự viết lại.

## Thuật ngữ

Một khái niệm dùng một từ trong toàn bộ trang quản trị.

| Tiếng Việt | English | Nghĩa |
|---|---|---|
| Cơ sở | Location | Một địa điểm của The 18th Place, mỗi cơ sở một bản cài |
| Phòng | Room | Phòng lấy từ LOM, CMS chỉ thêm nội dung |
| Bài viết | Post | Bài giới thiệu, cẩm nang |
| Giao diện | Theme | Bộ màu, chữ và block của web |
| Giao diện (một bản đã lưu) | Theme | Một bộ giao diện đã lưu, có thể đổi qua lại. Trên màn hình gọi là "giao diện", không gọi "phiên bản" |
| Gói giao diện | Theme package | Giao diện lưu thành tệp `.theme.json` để web khác dùng lại |
| Bản nháp | Draft | Thay đổi chưa đưa lên web |
| Xuất bản | Publish | Đưa thay đổi lên web cho khách thấy |
