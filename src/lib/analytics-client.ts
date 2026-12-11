import type { AnalyticsEvent } from './analytics';

/**
 * Gửi một lượt đếm lên máy chủ (chỉ chạy trên trình duyệt). Không cookie, không lưu gì trên máy khách.
 * Trang quản trị và link xem thử không đếm.
 */
export function trackEvent(event: AnalyticsEvent): void {
  if (typeof window === 'undefined') return;
  const { pathname, search } = window.location;
  if (pathname.startsWith('/admin') || new URLSearchParams(search).has('preview')) return;
  const body = JSON.stringify(event);
  try {
    // text/plain để trình duyệt gửi ngay, không hỏi trước; máy chủ tự đọc JSON.
    if (navigator.sendBeacon?.('/api/track', new Blob([body], { type: 'text/plain' }))) return;
  } catch {
    // Dùng cách dưới.
  }
  fetch('/api/track', { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'text/plain' } }).catch(
    () => undefined,
  );
}
