import { cx } from '@/lib/cx';

// Khung chọn khối trong bản xem trước của Theme Studio. Khối thường và đầu/chân trang dùng chung.
// Màu ở đây là màu của admin (xanh emerald), không theo giao diện của trang đang xem.

/** Vỏ ngoài của một khối có thể chọn. */
export function studioOverlayClass({
  selected,
  hidden = false,
  overlayHeaderSlot = false,
}: {
  selected: boolean;
  hidden?: boolean;
  overlayHeaderSlot?: boolean;
}) {
  return cx(
    'group/overlay relative cursor-pointer outline-2 -outline-offset-2 outline-transparent transition-[outline-color] hover:outline-emerald-600/45',
    selected && 'outline-emerald-700 hover:outline-emerald-700',
    overlayHeaderSlot && 'z-40 w-full',
    overlayHeaderSlot && selected && 'outline-amber-500 hover:outline-amber-500',
    hidden && '[&>[data-overlay-body]]:opacity-40 [&>[data-overlay-body]]:grayscale-[.45]',
  );
}

/** Hàng nhãn và nút nằm đè lên khối, hiện khi rê chuột, khi khối đang chọn hoặc đang ẩn. */
export function studioOverlayBarClass({
  visible,
  position,
}: {
  visible: boolean;
  position: 'top' | 'bottom' | 'below';
}) {
  return cx(
    'pointer-events-none absolute z-40 flex items-center justify-between gap-2 opacity-0 transition-opacity group-hover/overlay:opacity-100',
    visible && 'opacity-100',
    position === 'top' && 'inset-x-2.5 top-2',
    position === 'bottom' && 'inset-x-3 bottom-3',
    position === 'below' && '-bottom-3.5 left-3.5',
  );
}

/** Nhãn tên khối. */
export const studioOverlayLabelClass =
  'pointer-events-auto inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/25 bg-emerald-800/95 px-2.5 py-1 font-sans text-xs font-semibold text-white shadow-md';

/** Nhãn phụ (tên kiểu bố cục). */
export const studioOverlayVariantClass = 'font-normal opacity-80';

/** Chip "Đang ẩn". */
export const studioOverlayHiddenClass =
  'inline-flex items-center gap-1 rounded-full bg-amber-50 px-1.5 py-px font-normal text-amber-800';

/** Nhóm nút thao tác nhanh. */
export const studioOverlayActionsClass =
  'pointer-events-auto inline-flex items-center gap-0.5 rounded-lg border border-stone-200 bg-white/95 p-0.5 shadow-md';

/** Một nút thao tác nhanh. */
export function studioOverlayActionClass(danger = false) {
  return cx(
    'inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-stone-700 disabled:cursor-not-allowed disabled:opacity-30',
    danger ? 'enabled:hover:bg-red-50 enabled:hover:text-red-700' : 'enabled:hover:bg-emerald-50 enabled:hover:text-emerald-800',
  );
}
