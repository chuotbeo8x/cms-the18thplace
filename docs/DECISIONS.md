# Quyết định

Mới nhất ở trên cùng.

## 18/12/2026: Bỏ token cũ, chuyển hết sang Tailwind
- **Bỏ toàn bộ biến `--admin-*`, `--theme-*`, `studio.css`, `admin-tokens.css` và `src/lib/color.ts`.** Trang quản trị, Studio, web công khai đều dùng class chuẩn của Tailwind v4.
  - Lý do: bạn yêu cầu dùng token chuẩn của Tailwind; một cách viết kiểu dáng cho cả dự án, không phải học bộ biến riêng.
- **Giao diện chỉ đổi qua vài biến trỏ vào thang Tailwind**: `brand-*`, `accent-*`, `base-*` (trỏ sang một bảng màu Tailwind), `--radius-*`, `--text-*`, `--font-heading`.
- **Chọn màu bằng ô màu của bảng Tailwind**, bỏ ô nhập mã hex, bỏ màu nâng cao, bỏ nút "Chỉnh cho dễ đọc" (bảng màu Tailwind đã đủ tương phản theo từng sắc độ).
  - Đã loại: giữ ô mã hex rồi tự tính thang màu (lại thành token riêng).
- **Bỏ chế độ tối của trang quản trị.** Web công khai vẫn có chế độ tối qua `data-color-mode="dark"`.
- **Giao diện đã lưu có màu dạng hex thì màu về mặc định** (emerald, stone). Không chuyển dữ liệu cũ.
- Thay cho quyết định "chưa dùng Tailwind" ở gói 1 và "CSS thuần" ở gói 2.

## 11/12/2026: Màu nâng cao và màu nền khối (gói 5)
- Màu nền, chữ, viền riêng nằm trong phần "Màu nâng cao", đóng sẵn và tắt sẵn. Bật lên thì bắt đầu từ màu gốc.
- Khi có cặp chữ và nền dưới 4,5:1, bảng Giao diện báo ngay và có nút "Chỉnh cho dễ đọc". Nút này đổi ít nhất có thể: chỉnh màu chữ trước, chưa đủ thì bỏ nền thẻ và nền phụ riêng, cuối cùng mới về màu gốc.
- Đổi giữa nền sáng và nền tối thì màu riêng quay về màu gốc, vì một bộ màu không hợp cả hai.
- Màu nền khối còn 3 lựa chọn: Mặc định, Nhạt, Đậm. Chân trang: Như nền trang, Nhạt, Đậm. Bỏ ô nhập mã màu riêng cho khối và chân trang, vì màu nên đổi ở một chỗ là bảng Giao diện. Giá trị cũ không chuyển đổi, tự về mặc định.
- Trên nền đậm, chữ phụ dùng đúng màu chữ để luôn đọc rõ, kể cả khi màu thương hiệu nhạt.
- Phương án đã loại: lưu màu riêng cho từng chế độ sáng/tối (thêm lựa chọn mà ít người cần); chặn không cho lưu khi khó đọc (người dùng có thể đang chỉnh dở).

## 11/12/2026: Một giao diện gốc thay cho 4 mẫu (gói 4)
- **Bỏ hẳn 4 mẫu cũ (Indochine Boutique, Homestay, Minimal, Nocturne), thanh đổi giao diện cho khách và giao diện riêng theo cơ sở.** Bạn chọn ngày 11/12: không giữ gì của cái cũ, không chuyển dữ liệu cũ.
  - Lý do: mỗi bản cài chỉ phục vụ một cơ sở, nên giao diện theo cơ sở không còn cần; nhiều mẫu làm Studio rối và khó giữ đồng bộ.
- **Cài đặt giao diện còn 7 lựa chọn** (`SiteConfig.theme`): màu thương hiệu, màu nhấn (mặc định giống màu thương hiệu), nền sáng hoặc tối, chữ tiêu đề có chân hoặc không chân, cỡ chữ, góc bo, khoảng cách giữa các phần. Có sẵn chỗ cho màu nền và chữ nâng cao (`colors`) để gói 5 dùng.
  - Màu nền, chữ, viền đến từ hai bảng màu gốc (sáng, tối) đã thử đủ tương phản. Màu thương hiệu chỉ quyết định nút, link, viền focus, và được chỉnh sáng tối một chút nếu chưa đủ dễ đọc.
  - Màu mặc định `#24453A`. Chỉ còn hai font: Lora (tiêu đề có chân) và Be Vietnam Pro (nội dung).
- **Trang cơ sở luôn dùng bố cục khối mặc định**, đầu trang và chân trang chỉ có một bản chung.
- **Bỏ thư viện giao diện đã lưu và nhập/xuất file màu DTCG** sớm hơn kế hoạch. Gói 7 sẽ làm phiên bản giao diện và gói giao diện theo mô hình mới.
- **Dữ liệu cũ trên Firestore (`cms_location_themes`, thư viện giao diện) để nguyên, không đọc, không xoá.** Mã giao diện cũ trong cấu hình bị bỏ qua khi đọc và xoá khi lưu lại.
- **Màu trạng thái nền sáng đậm hơn** (đỏ `#B91C1C`, xanh `#166534`, cam `#92400E`) để chữ báo lỗi, báo thành công đủ tương phản trên cả nền phụ.

## 11/12/2026: Khung admin mới (gói 3)
- **Mỗi mục một đường dẫn riêng** (`/admin`, `/admin/bai-viet`, `/admin/giao-dien`, `/admin/thong-tin`, `/admin/cai-dat`) thay cho các tab trong một trang.
  - Lý do: nút Quay lại của trình duyệt dùng được, gửi link thẳng tới một mục được, mỗi trang là một file nhỏ.
  - Dữ liệu vẫn tải một lần ở khung chung rồi dùng lại khi chuyển trang, để không tải lại phòng từ LOM mỗi lần bấm.
- **Bài viết mới mặc định là Nháp**, không còn chữ mẫu và ảnh mẫu sẵn trong bài, để tránh đăng nhầm bài dở lên web.
- **Bỏ mã phiên bản dữ liệu và chữ kỹ thuật (Firestore, Storage bucket) khỏi màn hình.** Trang Cài đặt chỉ nói bằng lời thường.
- **Ảnh bìa, tiêu đề lớn, câu chuyện chỉ sửa ở Giao diện**, không còn trùng ở Thông tin chung.

## 11/12/2026: Bộ thành phần dùng chung (gói 2)
- **Tự viết thành phần nhỏ trên CSS thuần và biến `--admin-*`**, không cài thư viện giao diện.
  - Lý do: dự án đang dùng CSS thuần, số thành phần cần ít; không thêm thư viện thì không thêm chi phí tải và bảo trì.
  - Đã loại: shadcn/ui hoặc Radix (cần Tailwind hoặc thêm nhiều gói), React Native Reusables (dành cho app Expo, không phải Next.js).
- **Hộp hỏi lại dùng thẻ `<dialog>` có sẵn của trình duyệt**: tự giữ focus trong hộp và đóng bằng Esc, không cần thư viện.
- **Đổi thứ tự ảnh có hai cách**: kéo thả và nút mũi tên (cho bàn phím và điện thoại).
- **Trang mẫu `/admin/ui-kit` không có trên bản chạy thật** (trả về trang không tìm thấy).

## 11/12/2026: Nền móng cho trang quản trị (gói 1)
- **Tách CSS theo khu vực:** `globals.css` (5.850 dòng) chia thành `site.css`, `admin.css`, `studio.css`. Admin và Studio chỉ nạp trong `/admin`.
  - Lý do: khách xem web không phải tải phần của trang quản trị; mỗi khu vực sửa độc lập, không đè nhau.
  - Đã loại: CSS Modules hoặc Tailwind ngay bây giờ (đổi quá nhiều code một lúc, gói 2 sẽ dựng thành phần dùng chung trên biến `--admin-*`).
- **Chữ nhiều ngôn ngữ dùng next-intl**, không dùng định tuyến theo ngôn ngữ (không có `/en/...`). Tạm cố định tiếng Việt; tiếng Anh đã có file để bật sau.
  - Lý do: thư viện chuẩn cho Next.js App Router, key có kiểu nên sai key là lỗi khi build, chạy được cả server và client component.
  - Đã loại: i18next (stack mặc định cho Expo, nhưng với Next.js server component thì next-intl gọn hơn); tự viết hàm dịch (thêm việc bảo trì).
- **Chỉ gửi xuống trình duyệt nhóm chữ `common` và `admin`**, và chỉ trong `/admin`. Web công khai chưa dùng chữ từ file.
- **Màu chính của trang quản trị là `#24453A`** (bạn chưa chọn màu khác nên dùng màu mặc định trong kế hoạch).

## 11/12/2026: Kế hoạch làm lại trang quản trị và Theme Studio
- Bỏ hết 4 giao diện mẫu cũ, bỏ nút đổi giao diện cho khách, bỏ giao diện riêng theo cơ sở. Dùng một giao diện gốc. Không chuyển dữ liệu cũ, không giữ tương thích ngược (đang xây dựng).
- Mỗi bản cài phục vụ một cơ sở. Trong bản cài, cơ sở lưu được nhiều phiên bản giao diện và đổi bản đang chạy. Giao diện lưu được thành gói để cơ sở mới dùng lại.
- Chữ và ảnh của block trang chủ thuộc về phiên bản giao diện. Gói giao diện chép một lần, không tự cập nhật theo bản gốc.
- Làm theo 7 gói, mỗi gói một PR, chờ duyệt rồi mới sang gói sau.

## 11/12/2026: Làm gọn Studio (gói 6)
- **Thanh trên cùng chỉ nổi bật hai nút "Lưu nháp" và "Đăng lên web".** Xem bản nháp và bỏ bản nháp vào menu "Việc khác"; bỏ bản nháp phải xác nhận vì không hoàn tác được. Đăng lên web mở một dải nhỏ để đặt tên (tuỳ chọn) rồi bấm "Đăng ngay".
  - Lý do: một màn hình một hành động chính; việc ít dùng hoặc nguy hiểm không nằm sát tay.
  - Đã loại: giữ 5–6 nút ngang hàng như trước (dễ bấm nhầm, chật trên laptop 13 inch).
- **Bố cục đầu/chân trang và loại khối chỉ lưu mã trong code**, tên và mô tả nằm trong file ngôn ngữ. Ô sửa của khối khai báo một lần trong `BLOCK_FIELDS` thay vì viết JSX riêng cho từng khối.
  - Lý do: thêm ngôn ngữ hay đổi chữ không phải sửa code; thêm khối chỉ cần khai báo.
- **Thông báo trong Studio dùng toast chung**, lỗi từ máy chủ đổi qua `useAdminErrorMessage`, không hiện nguyên văn.

## 11/12/2026: Nhiều giao diện và gói giao diện (gói 7)
- **Giao diện đang dùng luôn lấy theo web đang chạy.** Trước khi đổi sang giao diện khác, phần giao diện của web được lưu lại vào giao diện cũ.
  - Lý do: chỉ có một nơi là sự thật, không có hai bản lệch nhau.
  - Đã loại: lưu giao diện đang dùng thành bản riêng rồi chép sang web (dễ lệch khi sửa ở hai nơi).
- **Lưu nháp và Đăng lên web chỉ mang phần giao diện** (màu, chữ, khối, đầu trang, chân trang), ghép lên nội dung đang chạy.
  - Lý do: sửa tên, liên hệ ở Thông tin chung trong lúc Studio còn bản nháp thì không bị bản nháp ghi đè.
- **Giao diện chưa dùng thì lưu thẳng, khách không thấy.** Xem thử bằng `/?preview=version&id=…`, chỉ người đã đăng nhập quản trị mới xem được.
- **Tối đa 20 giao diện mỗi web.** Không xoá được giao diện đang dùng. Xoá có Hoàn tác bằng cách tạo lại đúng giao diện đó, giữ nguyên mã.
- **Gói là tệp JSON nhỏ, ảnh để dạng đường dẫn**, khi nhập thì báo có bao nhiêu ảnh lấy từ web khác. Gói không mang số điện thoại, email, địa chỉ của web xuất ra. Nhập gói thì chép một lần, không tự cập nhật theo gói gốc. Gói đọc qua cùng bộ làm sạch như khi lưu.
  - Đã loại: chép cả ảnh vào gói (tệp nặng, dễ vượt giới hạn tải lên).
- **Bỏ phần xuất, nhập tệp màu cũ**: đã bỏ ở gói 4, gói giao diện thay cho nó.

## 11/12/2026: Bốn việc còn thiếu của CMS (đặc tả đã duyệt)
- Bạn duyệt đặc tả 4 việc (lên Google, nhiều người quản trị, đếm khách xem và đặt, nút Zalo/Messenger) với 6 lựa chọn mặc định: ẩn khỏi Google đến khi có tên miền riêng; người viết bài chỉ lưu nháp; 3 vai trò; tự đếm số liệu, không dùng Google Analytics; nút Zalo, Gọi, Messenger bật, WhatsApp tắt; Zalo dùng số điện thoại.
- Thứ tự làm: lên Google → đếm khách → nút liên hệ → nhiều người quản trị. Mỗi việc một PR, hỏi lại trước khi sang việc sau.

## 11/12/2026: Lên Google (việc 1)
- **Chỉ mở cho Google khi có biến `SITE_URL`** và không phải bản xem trước. Chưa có thì thẻ "noindex", không đưa bản đồ trang.
  - Lý do: địa chỉ tạm `*.vercel.app` lên Google rồi khó gỡ, và sẽ tranh chỗ với tên miền thật.
  - Đã loại: chặn hết trong `robots.txt` (Zalo, Facebook cũng không đọc được ảnh chia sẻ).
- **Phần "Hiện trên Google" thuộc về web**, lưu trong `siteConfig.seo`, sửa ở Thông tin chung; không đi theo giao diện hay gói giao diện.
- **Ô để trống thì tự lấy từ nội dung có sẵn** (tên, khẩu hiệu, ảnh bìa, ảnh phòng), nên web có tiêu đề và ảnh tốt ngay cả khi chưa ai điền.
- **Chữ của web công khai bắt đầu dùng file ngôn ngữ** (nhóm `storefront`), mới có phần tiêu đề trang.

## 11/12/2026: Đếm lượt xem và lượt đặt phòng (việc 3)
- **Tự đếm trong CMS, lưu con số tổng theo ngày trên Firestore của cơ sở.** Không cookie, không lưu IP, không gửi dữ liệu khách ra ngoài.
  - Lý do: không cần hỏi ý khách về cookie (Luật Bảo vệ dữ liệu cá nhân từ 1/1/2026), số nằm ngay trong trang quản trị bằng tiếng Việt, không tốn tiền.
  - Đã loại: Google Analytics (cookie, khó dùng), Vercel Web Analytics (gói miễn phí không đếm được bước đặt phòng, hạn mức dùng chung cả team), Umami (phải xem ở web khác).
- **Lượt ghé = trang đầu tiên khi khách mở web từ chỗ khác**, nhận ra bằng trang khách đến từ, không lưu gì trên máy khách.
- **Bước "Chọn ngày, thấy giá" chỉ tính khi khách đã chọn ngày**, vì trang phòng tự báo giá theo ngày mặc định.
- **Đếm lượt bấm mọi link liên hệ (tel:, zalo.me, m.me, wa.me) bằng một chỗ nghe bấm chung**, nên nút nhắn nhanh ở việc 4 không cần viết thêm phần đếm.
- **Chống gửi dồn dập bằng giới hạn 60 lượt mỗi phút cho một nơi, giữ trong bộ nhớ**, không lưu IP.

## 11/12/2026: Nút nhắn nhanh (việc 4)
- **Chỉ mở đường dẫn của Zalo, Messenger, WhatsApp, không chèn mã của họ vào trang.**
  - Lý do: trang không chậm đi, không có bên ngoài theo dõi khách, không tốn tiền. Khung chat Messenger trên web đã bị Facebook ngừng từ 9/5/2024.
  - Đã loại: khung chat Zalo OA (để sau, tuỳ cơ sở), plugin WordPress, dịch vụ live chat trả phí.
- **Zalo: chép câu hỏi rồi mở Zalo**, vì chưa tìm thấy cách gắn sẵn câu hỏi vào đường dẫn Zalo. Messenger (`m.me/...?text=`) và WhatsApp (`wa.me/...?text=`) gắn sẵn được.
- **Cài đặt thuộc về web** (`siteConfig.quickContact`), sửa ở Thông tin chung, không đi theo giao diện.
- **Nút tắt sẵn**, kênh Zalo, Gọi, Messenger bật sẵn, WhatsApp tắt; số Zalo và số gọi để trống thì lấy số ở phần Liên hệ. Bật nút là xong, không phải điền lại số.
- **Trang phòng báo tên phòng và ngày đã chọn cho nút qua một kho nhỏ dùng chung** (`setQuickContactTopic`), không truyền qua nhiều lớp.
- **Nút gắn một lần ở layout gốc**, màu lấy theo giao diện đang dùng; trang quản trị tự ẩn nút.

## 11/12/2026: Nhiều người quản trị (việc 2)
- **Đăng nhập qua Firebase Auth của cơ sở (email và mật khẩu), danh sách người và vai trò lưu trong CMS.**
  - Lý do: Firebase giữ mật khẩu, tự gửi thư mời và thư quên mật khẩu, không tốn phí; mỗi cơ sở đã có Firebase riêng.
  - Đã loại: tự lưu mật khẩu trong CMS (phải tự lo băm mật khẩu và gửi thư), đăng nhập bằng tài khoản LOM (phải sửa cả LOM, để sau).
- **Mời người = tạo tài khoản Firebase với mật khẩu ngẫu nhiên không ai biết, rồi gửi thư "đặt lại mật khẩu".** Người được mời tự đặt mật khẩu; lần đầu đăng nhập thì thành "Đang hoạt động". Không cần trang nhận lời mời riêng.
- **Phiên đăng nhập mang mã tài khoản; mỗi lần gọi máy chủ đọc lại tài khoản**, nên khoá hay đổi vai trò có hiệu lực ngay mà không cần huỷ phiên.
- **Mật khẩu chung chỉ dùng khi web chưa có tài khoản riêng nào**, hoặc khi đặt `CMS_ALLOW_SHARED_PASSWORD=true` để cứu. Bỏ biến `FIREBASE_ADMIN_EMAILS`.
- **Quyền kiểm ở máy chủ cho từng API** (`requireAdmin(req, quyền)`), thanh bên chỉ ẩn cho gọn.
- **Người viết bài thấy và sửa được bài nháp của chính mình, không thấy bài người khác.** Bài cũ chưa có người tạo thì chỉ người đăng bài thấy.
- **Không xoá người, chỉ khoá**, để nhật ký và dòng "Sửa lần cuối bởi" vẫn đúng tên.
- **Nhật ký là collection riêng, mỗi việc một dòng**, chỉ ghi việc đăng hoặc thay đổi lớn (đăng giao diện, sửa thông tin chung, sửa phòng, đăng, gỡ, xoá bài, việc với người quản trị); lưu nháp bài không ghi. Mỗi lần mở nhật ký xoá bớt dòng quá 180 ngày.
- **Tên người sửa không ra web công khai**: chỉ dữ liệu trang quản trị có `createdBy`, `updatedBy`.
