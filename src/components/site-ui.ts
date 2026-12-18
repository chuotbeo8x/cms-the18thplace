import { cx } from '@/lib/cx';
import type { BlockPadding, BlockWidth, PageBlock, SectionDensity, ThemeTokens } from '@/lib/types';

/*
 * Kiểu dáng dùng chung của web công khai. Mọi trang, khối, đầu trang và chân trang lấy
 * lớp từ đây để trông giống nhau và chỉ có một cách cho mỗi loại việc.
 *
 * Chỉ dùng token chuẩn của Tailwind. Màu đi qua 3 tên gọi (xem src/styles/theme.css):
 * brand-* (màu thương hiệu), accent-* (màu nhấn), base-* (nền, chữ, viền).
 * Chế độ tối dùng biến thể dark: theo data-color-mode trên khung trang.
 */

/* ---------- Khung trang ---------- */

/** Bề ngang nội dung. Mặc định rộng như cũ; khối có thể chọn hẹp, vừa, rộng hoặc tràn. */
export function containerClass(width?: BlockWidth) {
  return cx(
    'mx-auto w-full px-5 sm:px-6 lg:px-8',
    width === 'narrow' ? 'max-w-3xl' : width === 'normal' ? 'max-w-6xl' : width === 'wide' ? 'max-w-screen-2xl' : width === 'full' ? 'max-w-none px-3 sm:px-3 lg:px-3' : 'max-w-7xl',
  );
}

const SECTION_PADDING: Record<SectionDensity, Record<BlockPadding, string>> = {
  compact: { none: 'py-0', sm: 'py-4', md: 'py-8 sm:py-10', lg: 'py-12 sm:py-16' },
  normal: { none: 'py-0', sm: 'py-6', md: 'py-12 sm:py-14', lg: 'py-16 sm:py-20' },
  airy: { none: 'py-0', sm: 'py-8', md: 'py-16 sm:py-20', lg: 'py-20 sm:py-28' },
};

/** Khoảng cách trên dưới của một phần, theo mật độ của giao diện. */
export function sectionPadClass(density: SectionDensity, pad: BlockPadding = 'md') {
  return SECTION_PADDING[density][pad];
}

/**
 * Khung của một khối: lớp cho thẻ section (khoảng cách) và lớp cho phần nội dung (bề ngang).
 * Khối tự chọn khoảng cách mặc định; người dùng có thể đổi trong Studio.
 */
export function blockFrame(block: PageBlock, theme: ThemeTokens, defaultPad: BlockPadding = 'md') {
  return {
    section: sectionPadClass(theme.density, block.style?.paddingY ?? defaultPad),
    container: containerClass(block.style?.containerWidth),
  };
}

/** Nền và chữ của toàn trang. */
export const pageShellClass =
  'flex min-h-dvh flex-col bg-base-50 font-sans text-base text-base-900 antialiased dark:bg-base-950 dark:text-base-100';

/* ---------- Bề mặt ---------- */

/** Thẻ nền trắng có viền. */
export const surfaceClass = 'border border-base-200 bg-white dark:border-base-800 dark:bg-base-900';

/** Thẻ bo góc lớn (phòng, bài viết, ưu đãi). */
export const cardClass = cx(surfaceClass, 'overflow-hidden rounded-2xl');

/** Dải nền phụ (nhạt hơn nền trang một bậc). */
export const altSurfaceClass = 'bg-base-100 dark:bg-base-900';

/** Đường kẻ ngăn. */
export const dividerClass = 'border-base-200 dark:border-base-800';

/* ---------- Chữ ---------- */

/** Dòng chữ nhỏ viết hoa phía trên tiêu đề. */
export const eyebrowClass = 'text-xs font-semibold tracking-widest text-accent-700 uppercase dark:text-accent-300';

/** Tiêu đề lớn nhất (đầu trang chủ). */
export const displayTitleClass =
  'font-heading text-4xl leading-tight tracking-tight text-balance sm:text-5xl lg:text-6xl';

/** Tiêu đề của một phần. */
export const sectionTitleClass =
  'font-heading text-3xl leading-tight tracking-tight text-balance text-base-900 sm:text-4xl dark:text-base-50';

/** Câu dẫn dưới tiêu đề phần. */
export const sectionLeadClass = 'mt-3 max-w-2xl text-base text-pretty text-base-600 dark:text-base-400';

/** Đầu một phần: tiêu đề bên trái, nút bên phải. */
export const sectionHeadClass = 'mb-8 flex flex-wrap items-end justify-between gap-4';

/** Tiêu đề của một thẻ. */
export const cardTitleClass = 'font-heading text-xl leading-snug text-base-900 dark:text-base-50';

/** Chữ phụ. */
export const mutedClass = 'text-base-600 dark:text-base-400';

/** Chữ nhỏ phụ (ngày, địa chỉ, ghi chú). */
export const metaClass = 'text-sm text-base-600 dark:text-base-400';

/** Đường link có gạch chân mảnh. */
export const linkClass =
  'underline decoration-current/30 decoration-1 underline-offset-4 transition-colors hover:decoration-current';

/** Chữ màu thương hiệu (giá, số liệu nổi bật). */
export const brandTextClass = 'text-brand-800 dark:text-brand-300';

/** Viền nét khi chọn bằng bàn phím. */
export const focusRingClass =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 dark:focus-visible:outline-brand-300';

/* ---------- Nút ---------- */

/** photo và photoGhost dùng khi nút nằm trên ảnh tối, giữ nguyên màu ở cả hai chế độ sáng tối. */
export type SiteButtonVariant = 'primary' | 'secondary' | 'ghost' | 'inverse' | 'photo' | 'photoGhost';
export type SiteButtonSize = 'sm' | 'md' | 'lg';

const BUTTON_VARIANTS: Record<SiteButtonVariant, string> = {
  primary:
    'bg-brand-800 text-brand-50 hover:bg-brand-900 dark:bg-brand-300 dark:text-brand-950 dark:hover:bg-brand-200',
  secondary:
    'border border-base-300 bg-white text-base-900 hover:bg-base-100 dark:border-base-700 dark:bg-transparent dark:text-base-50 dark:hover:bg-base-800',
  ghost: 'text-brand-800 hover:bg-base-100 dark:text-brand-300 dark:hover:bg-base-800',
  inverse: 'bg-white text-base-900 hover:bg-base-100',
  photo: 'bg-brand-800 text-brand-50 hover:bg-brand-900',
  photoGhost: 'border border-white/45 bg-stone-950/30 text-stone-50 backdrop-blur-sm hover:border-white/80 hover:bg-stone-950/50',
};

const BUTTON_SIZES: Record<SiteButtonSize, string> = {
  sm: 'min-h-9 px-3 text-sm',
  md: 'min-h-11 px-5 text-sm',
  lg: 'min-h-12 px-6 text-base',
};

/** Nút và link trông như nút. */
export function buttonClass(variant: SiteButtonVariant = 'primary', size: SiteButtonSize = 'md', extra?: string) {
  return cx(
    'inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-55',
    focusRingClass,
    BUTTON_VARIANTS[variant],
    BUTTON_SIZES[size],
    extra,
  );
}

/* ---------- Ô nhập ---------- */

/** Nhãn của ô nhập. */
export const fieldLabelClass = 'text-sm font-semibold text-base-900 dark:text-base-100';

/** Một ô nhập (chữ, ngày, chọn). */
export const fieldInputClass =
  'min-h-11 w-full rounded-lg border border-base-300 bg-white px-3 py-2 text-base text-base-900 placeholder:text-base-400 focus:border-brand-700 focus:ring-3 focus:ring-brand-700/20 focus:outline-none sm:text-sm dark:border-base-700 dark:bg-base-900 dark:text-base-50 dark:focus:border-brand-300 dark:focus:ring-brand-300/25';

/** Nhãn và ô nhập xếp dọc. */
export const fieldGroupClass = 'flex min-w-0 flex-col gap-1.5';

/* ---------- Thông báo ---------- */

export type SiteNoticeTone = 'info' | 'success' | 'warning' | 'danger';

const NOTICE_TONES: Record<SiteNoticeTone, string> = {
  info: 'border-base-200 bg-base-100 text-base-800 dark:border-base-700 dark:bg-base-800 dark:text-base-100',
  success: 'border-green-200 bg-green-50 text-green-900 dark:border-green-800 dark:bg-green-950 dark:text-green-100',
  warning: 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100',
  danger: 'border-red-200 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-100',
};

/** Hộp thông báo nhỏ. */
export function noticeClass(tone: SiteNoticeTone = 'info', extra?: string) {
  return cx('rounded-lg border px-4 py-3 text-sm', NOTICE_TONES[tone], extra);
}

/** Nhãn nhỏ (ưu đãi, trạng thái). */
export const tagClass =
  'inline-flex items-center gap-1 rounded-full bg-accent-100 px-2.5 py-0.5 text-xs font-semibold text-accent-900 dark:bg-accent-900 dark:text-accent-100';

/** Ảnh lấp đầy khung. */
export const coverImageClass = 'size-full object-cover';

/** Hộp ghi chú trong Studio khi khối chưa có dữ liệu. */
export const studioNoteClass =
  'rounded-lg border border-dashed border-base-300 bg-base-100 p-6 text-center text-sm text-base-600 dark:border-base-700 dark:bg-base-900 dark:text-base-400';

/** Nhãn nhỏ nằm đè lên ảnh. */
export const imageTagClass =
  'rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-semibold text-base-900 dark:bg-base-950/85 dark:text-base-50 dark:ring-1 dark:ring-white/20';

/* ---------- Nội dung dài ---------- */

/** Kiểu chữ cho nội dung Markdown (đoạn văn, tiêu đề, danh sách, trích dẫn, link). */
export const proseClass = cx(
  'text-base leading-7 text-base-800 dark:text-base-200',
  '[&_h2]:mt-6 [&_h2]:mb-2.5 [&_h2]:font-heading [&_h2]:text-2xl [&_h2]:leading-tight [&_h2]:text-base-900 dark:[&_h2]:text-base-50',
  '[&_h3]:mt-6 [&_h3]:mb-2.5 [&_h3]:font-heading [&_h3]:text-xl [&_h3]:leading-tight [&_h3]:text-base-900 dark:[&_h3]:text-base-50',
  '[&_p]:my-3 [&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_li+li]:mt-1.5',
  '[&_blockquote]:my-5 [&_blockquote]:rounded-r-md [&_blockquote]:border-l-3 [&_blockquote]:border-accent-600 [&_blockquote]:bg-base-100 [&_blockquote]:px-4 [&_blockquote]:py-3 dark:[&_blockquote]:bg-base-900',
  '[&_a]:text-brand-800 [&_a]:underline [&_a]:underline-offset-4 dark:[&_a]:text-brand-300',
  '[&_figure]:my-5 [&_figure_img]:h-auto [&_figure_img]:w-full [&_figure_img]:rounded-lg',
  '[&>:first-child]:mt-0 [&>:last-child]:mb-0',
);

/* ---------- Chuyển động ---------- */

/**
 * Hiện dần khi cuộn tới. Chỉ ẩn trước khi hiện khi trang đã chạy chuyển động
 * (khung trang có data-motion="ready"), nên không có JavaScript vẫn thấy nội dung.
 */
export const revealClass =
  'transition duration-700 ease-out motion-reduce:transition-none [[data-motion=ready]_&:not([data-inview])]:translate-y-6 [[data-motion=ready]_&:not([data-inview])]:opacity-0';

/* ---------- Danh sách thẻ ---------- */

/** Lưới thẻ: 1 cột trên điện thoại, 2 cột từ máy tính bảng, 3 cột khi chọn 3. */
export function cardGridClass(columns: 2 | 3 = 3) {
  return cx('grid gap-5 sm:grid-cols-2', columns === 3 && 'lg:grid-cols-3');
}

/** Khung nội dung có viền (ô tìm kiếm, thông báo trống, biểu mẫu). */
export const panelClass = cx(surfaceClass, 'rounded-2xl p-6 shadow-xs');

/** Nhãn nhỏ của tiện ích, điểm nổi bật. */
export const chipClass =
  'inline-flex items-center rounded-full border border-base-200 bg-base-50 px-2.5 py-0.5 text-xs text-base-700 dark:border-base-700 dark:bg-base-800 dark:text-base-200';

/** Giá tiền nổi bật. */
export const priceClass = cx('text-lg font-bold tabular-nums', brandTextClass);

/** Ảnh phóng nhẹ khi rê chuột lên thẻ chứa nó (thẻ cha có lớp group). */
export const zoomOnHoverClass =
  'transition-transform duration-300 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100';

/** Mã cơ sở nhỏ (VD: HN1) trên thẻ ưu đãi, đánh giá. */
export const codeTagClass =
  'inline-block rounded bg-base-900/8 px-2.5 py-1 text-xs text-base-900 dark:bg-base-50/10 dark:text-base-50';

/** Nút lọc dạng viên thuốc (lọc phòng theo cơ sở, bài viết theo chủ đề). */
export function filterPillClass(active: boolean) {
  return cx(
    'inline-flex min-h-9 items-center rounded-full border px-4 text-sm font-medium transition-colors',
    focusRingClass,
    active
      ? 'border-brand-800 bg-brand-800 text-brand-50 dark:border-brand-300 dark:bg-brand-300 dark:text-brand-950'
      : 'border-base-300 bg-white text-base-800 hover:border-brand-700 hover:text-brand-800 dark:border-base-700 dark:bg-base-900 dark:text-base-200 dark:hover:border-brand-300 dark:hover:text-brand-300',
  );
}

/** Hàng nút lọc. */
export const filterRowClass = 'mb-6 flex flex-wrap gap-2';
