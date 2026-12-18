import { cx } from '@/lib/cx';
import { buttonClass } from './site-ui';

/*
 * Kiểu dáng dùng chung của đầu trang và menu điện thoại.
 * Đầu trang có 2 kiểu nền chữ: trên ảnh (chữ sáng, nền trong) và thường (theo giao diện).
 * Kiểu nền màu thương hiệu dùng lại cách của khối "nền tối": bật chế độ tối và
 * đổi bảng màu nền sang màu thương hiệu, nên các lớp dark: bên trong tự đúng màu.
 */

export type HeaderTone = 'photo' | 'default';
export type HeaderCtaStyle = 'primary' | 'outline' | 'accent';

/** Tên thương hiệu viết bằng chữ khi chưa có logo. */
export const wordmarkClass = 'font-heading text-2xl leading-tight tracking-tight whitespace-nowrap sm:text-3xl';

/** Link trong thanh điều hướng, gạch chân khi rê chuột hoặc đang ở trang đó. */
export function navLinkClass(isActive: boolean) {
  return cx(
    'decoration-current decoration-1 underline-offset-6 transition hover:underline',
    isActive && 'underline',
  );
}

/** Nút hành động chính trên đầu trang. */
export function headerCtaClass(style: HeaderCtaStyle, tone: HeaderTone, extra?: string) {
  if (style === 'outline') {
    return buttonClass('ghost', 'sm', cx('border border-current bg-transparent text-current hover:bg-current/10', extra));
  }
  if (style === 'accent') {
    return buttonClass(
      'primary',
      'sm',
      cx('bg-accent-700 text-accent-50 hover:bg-accent-800 dark:bg-accent-300 dark:text-accent-950 dark:hover:bg-accent-200', extra),
    );
  }
  return buttonClass(tone === 'photo' ? 'photo' : 'primary', 'sm', extra);
}

/** Nút nhỏ có viền (mở menu, vào trang quản trị). */
export function headerPillClass(tone: HeaderTone, extra?: string) {
  return cx(
    'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition-colors',
    tone === 'photo'
      ? 'border-white/45 bg-stone-950/30 text-stone-50 backdrop-blur-sm hover:border-white/75 hover:bg-stone-950/50'
      : 'border-base-200 bg-white text-base-900 hover:border-brand-700 hover:text-brand-800 dark:border-base-50/30 dark:bg-base-50/10 dark:text-base-50 dark:hover:border-base-50/60 dark:hover:text-base-50',
    extra,
  );
}

/** Nhãn nhỏ của dòng thông báo. */
export const announcementBadgeClass =
  'inline-block rounded-full bg-accent-600 px-2 py-0.5 text-[0.68rem] font-bold tracking-wide text-accent-50 uppercase';
