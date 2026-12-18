// Các chuỗi lớp Tailwind dùng chung của trang quản trị. Thành phần nào cần nhìn giống nhau
// (ô nhập, nhãn, thẻ, viền khi chọn bằng bàn phím) thì lấy từ đây, không tự viết lại.

/** Viền sáng khi chọn bằng bàn phím. */
export const focusRing = 'outline-none focus-visible:ring-3 focus-visible:ring-emerald-600/40';

/** Ô nhập, ô chọn, ô nhiều dòng. Chữ 16px trên điện thoại để iPhone không tự phóng to. */
export const controlClass =
  'block w-full min-w-0 min-h-10 rounded-lg border border-stone-300 bg-white px-3 py-2 text-base text-stone-900 shadow-xs outline-none transition placeholder:text-stone-400 focus-visible:border-emerald-600 focus-visible:ring-3 focus-visible:ring-emerald-600/30 aria-invalid:border-red-600 disabled:bg-stone-100 disabled:text-stone-500 sm:text-sm';

/** Nhãn của một ô. */
export const labelClass = 'flex items-baseline gap-2 text-sm font-semibold text-stone-900';

/** Câu gợi ý nhỏ dưới nhãn. */
export const hintClass = 'text-xs text-stone-500';

/** Dòng báo lỗi dưới ô. */
export const errorClass = 'text-sm text-red-700';

/** Thẻ nền trắng bo góc. */
export const cardClass = 'rounded-xl border border-stone-200 bg-white shadow-xs';

/** Tiêu đề nhỏ của một nhóm trong thẻ hoặc cột. */
export const sectionTitleClass = 'text-sm font-semibold text-stone-900';

/** Chữ mờ cho thông tin phụ. */
export const mutedTextClass = 'text-sm text-stone-500';

/** Một hàng nút hoặc ô nằm ngang, tự xuống dòng khi hẹp. */
export const rowClass = 'flex flex-wrap items-center gap-2';

/** Biểu mẫu chỉnh sửa: các nhóm ô xếp dọc. */
export const formClass = 'flex flex-col gap-6';

/** Đầu biểu mẫu: tên bên trái, nút bên phải. */
export const formHeadClass = 'flex flex-wrap items-center justify-between gap-3';

/** Tên của biểu mẫu đang mở. */
export const formTitleClass = 'text-xl font-semibold text-stone-900';

/** Hàng nút Lưu dính ở đáy biểu mẫu. */
export const formActionsClass =
  'sticky bottom-0 z-10 -mx-4 flex flex-wrap gap-3 border-t border-stone-200 bg-white px-4 py-3 sm:-mx-6 sm:px-6';

/** Ghi chú nhỏ cuối thẻ. */
export const footnoteClass = 'mt-3 text-sm text-stone-500';

/** Danh sách có đường kẻ giữa các dòng. */
export const dividedListClass = 'flex flex-col divide-y divide-stone-200';

/** Thanh kéo chọn số. */
export const rangeClass = 'h-6 w-full cursor-pointer accent-emerald-700';
