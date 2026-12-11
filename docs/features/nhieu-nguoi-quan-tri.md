# Nhiều người quản trị

## Mục tiêu
Chủ cơ sở mời lễ tân, người viết bài, người làm nội dung vào trang quản trị bằng tài khoản riêng. Mỗi người chỉ làm được phần việc của mình, và chủ cơ sở biết ai đã sửa gì.

## Ai làm được gì

| Việc | Chủ cơ sở | Quản lý nội dung | Người viết bài |
|---|---|---|---|
| Sửa nội dung phòng | Có | Có | Không |
| Viết, sửa bài nháp | Có | Có | Chỉ bài của mình |
| Đăng, gỡ, xoá bài | Có | Có | Chỉ xoá nháp của mình |
| Giao diện (Studio) | Có | Có | Không |
| Thông tin chung, Google, nút nhắn nhanh | Có | Có | Không |
| Xem số liệu | Có | Có | Không |
| Cài đặt, mời và khoá người, nhật ký | Có | Không | Không |

## Bản này có
- Đăng nhập bằng email và mật khẩu riêng, có "Quên mật khẩu?".
- Cài đặt → Người quản trị: danh sách người, vai trò, trạng thái (Đang hoạt động, Chờ đặt mật khẩu, Đã khoá), lần đăng nhập gần nhất; mời người, đổi vai trò, khoá, mở khoá, gửi lại thư mời.
- Mời người: nhập email, tên (tuỳ chọn), vai trò. Firebase gửi thư để người đó tự đặt mật khẩu, không tốn phí.
- Thanh bên chỉ hiện mục người đó được dùng; máy chủ cũng chặn, không chỉ ẩn nút. Đầu trang hiện tên và vai trò.
- Bài viết: người viết bài chỉ thấy bài của mình và chỉ lưu nháp (nút "Lưu nháp", không có ô Trạng thái). Người đăng bài thấy bài nháp lên đầu danh sách với nhãn "Nháp chờ đăng".
- Dòng "Sửa lần cuối bởi {tên}" ở bài viết và phòng. Web công khai không hiện tên này.
- Cài đặt → Nhật ký hoạt động: ai đăng giao diện, sửa thông tin chung, sửa phòng, đăng, gỡ, xoá bài, tạo Chủ cơ sở, mời, đổi vai trò, khoá, mở khoá người, lúc nào. 100 dòng mới nhất.
- Lần đầu: đăng nhập bằng mật khẩu chung, vào Cài đặt → Người quản trị → tạo tài khoản Chủ cơ sở. Xong thì mật khẩu chung tắt hẳn.

## Bản này chưa có
- Đăng nhập bằng tài khoản LOM hoặc Google.
- Xác minh hai bước.
- Vai trò tự đặt, quyền chi tiết từng mục.
- Xoá hẳn một người khỏi danh sách (khoá là đủ; tên vẫn giữ trong nhật ký).

## Cách dùng từng bước
1. Chủ cơ sở đăng nhập bằng mật khẩu chung → Cài đặt → Người quản trị → điền tên, email, mật khẩu → "Tạo tài khoản Chủ cơ sở". Từ giờ đăng nhập bằng email.
2. Bấm "Mời người" → nhập email, chọn vai trò → "Gửi lời mời". Người đó hiện với nhãn "Chờ đặt mật khẩu".
3. Người được mời mở thư, đặt mật khẩu → đăng nhập bằng email → chỉ thấy mục của vai trò mình. Lần đầu đăng nhập thì nhãn đổi thành "Đang hoạt động".
4. Đổi vai trò: chọn vai trò khác ngay ở dòng của người đó. Khoá: menu "…" → "Khoá tài khoản" → xác nhận. Có hiệu lực ngay ở lần bấm tiếp theo của người đó.

## Các tình huống khác
- Mời trùng email: "Email này đã có trong danh sách."
- Khoá hoặc hạ vai trò Chủ cơ sở cuối cùng: "Web cần ít nhất một Chủ cơ sở."
- Tự khoá mình: không cho.
- Người viết bài mở trang không có quyền: "Bạn chưa có quyền dùng mục này. Hỏi Chủ cơ sở nếu cần." Mở /admin thì tự chuyển sang Bài viết.
- Sai mật khẩu nhiều lần: "Thử sai nhiều lần. Thử lại sau ít phút." (máy chủ giới hạn 10 lần trong 10 phút cho một nơi, Firebase cũng tự chặn).
- Quên mật khẩu: luôn báo cùng một câu, có gửi thư hay không, để người ngoài không dò được email nào là người quản trị. Chỉ gửi cho email có trong danh sách và chưa bị khoá. Mỗi nơi xin tối đa 5 thư trong 15 phút.
- Chưa bật đăng nhập email trong Firebase: vẫn dùng mật khẩu chung; Cài đặt nhắc việc cần bật và nút "Mời người" bị tắt.
- Mất hết tài khoản: đặt biến `CMS_ALLOW_SHARED_PASSWORD=true` trên Vercel thì mật khẩu chung dùng lại được để vào sửa. Xong việc nhớ tắt.

## Quy tắc
- Luôn có ít nhất một Chủ cơ sở đang hoạt động.
- Phiên đăng nhập giữ 12 giờ; mỗi lần bấm máy chủ đọc lại tài khoản nên đổi vai trò hay khoá có hiệu lực ngay.
- Tối đa 20 người quản trị mỗi web (tính cả người bị khoá).
- Nhật ký giữ 180 ngày, không ai sửa được.
- Người có tài khoản Firebase nhưng không có trong danh sách thì không vào được.

## Thông tin cần lưu
- Mỗi người (Firestore `cms_admin_users`, mã là mã tài khoản Firebase): email (thông tin cá nhân, chỉ Chủ cơ sở xem), tên, vai trò, khoá hay không, lần đăng nhập gần nhất, ai mời, lúc tạo.
- Mật khẩu do Firebase giữ, CMS không lưu.
- Nhật ký (Firestore `cms_admin_audit`): người làm (mã và tên), việc gì, tên mục (tên bài, tên phòng, email), lúc nào. Không lưu nội dung bài.
- Bài viết và phòng: thêm người tạo và người sửa cuối (mã và tên).
- Chạy trên máy không có Firebase: tệp `cms-admins.json` cạnh tệp nội dung.

## Cần cài trên Vercel và Firebase
1. Firebase Console → Authentication → Sign-in method → bật **Email/Password**.
2. Firebase Console → Project settings → **Web API Key** → thêm vào Vercel biến `FIREBASE_WEB_API_KEY`.
3. Biến `FIREBASE_ADMIN_EMAILS` cũ không còn dùng, có thể xoá.

## Tiêu chí hoàn thành
- [ ] Tạo được tài khoản Chủ cơ sở đầu tiên bằng mật khẩu chung, sau đó mật khẩu chung không đăng nhập được nữa
- [ ] Mời một email làm Người viết bài, email nhận được thư, đặt mật khẩu xong vào được trang quản trị
- [ ] Người viết bài chỉ thấy mục Bài viết, lưu nháp được, không thấy nút Đăng
- [ ] Quản lý nội dung thấy bài đó trong "Nháp chờ đăng" và đăng được
- [ ] Khoá Người viết bài, người đó bị đăng xuất ngay ở lần bấm tiếp theo
- [ ] Không khoá được Chủ cơ sở cuối cùng
- [ ] Nhật ký hiện đúng ai đã đăng bài và lúc nào
- [ ] Quên mật khẩu gửi được email đặt lại

## Công sức
Lớn.
