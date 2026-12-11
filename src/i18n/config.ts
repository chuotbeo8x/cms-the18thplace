/**
 * Cấu hình đa ngôn ngữ dùng chung cho cả app (một nguồn duy nhất).
 * Thêm ngôn ngữ: thêm mã vào LOCALES và tạo thư mục src/locales/<mã>/ với đủ các file
 * trong MESSAGE_NAMESPACES. `npm run check-i18n` báo thiếu hoặc thừa key.
 */
export const LOCALES = ['vi', 'en'] as const;
export type AppLocale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: AppLocale = 'vi';

/** Mỗi namespace là một file JSON trong src/locales/<mã>/. `storefront` là chữ của web công khai. */
export const MESSAGE_NAMESPACES = ['common', 'admin', 'storefront'] as const;
export type MessageNamespace = (typeof MESSAGE_NAMESPACES)[number];

/** Các cơ sở đều ở Việt Nam; đặt cố định để giờ hiển thị giống nhau giữa máy chủ và trình duyệt. */
export const APP_TIME_ZONE = 'Asia/Ho_Chi_Minh';

export function isAppLocale(value: unknown): value is AppLocale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}
