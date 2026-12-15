'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { contactChannelFromHref } from '@/lib/analytics';
import { trackEvent } from '@/lib/analytics-client';

/**
 * Đếm lượt xem trang và lượt bấm link liên hệ (gọi điện, Zalo, Messenger, WhatsApp) trên web công khai.
 * Gắn một lần ở layout gốc. Xem cách đếm ở src/lib/analytics.ts.
 */
export function AnalyticsBeacon() {
  const pathname = usePathname();
  const firstView = useRef(true);
  const lastTrackedRef = useRef<{ path: string; at: number } | null>(null);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (
      url.pathname.startsWith('/admin') ||
      url.searchParams.has('preview') ||
      document.querySelector('[data-page-not-found]')
    ) {
      return;
    }

    const now = Date.now();
    const last = lastTrackedRef.current;
    if (last && last.path === url.pathname && now - last.at < 1000) {
      return;
    }
    lastTrackedRef.current = { path: url.pathname, at: now };

    const isFirst = firstView.current;
    firstView.current = false;
    // Trang đầu tiên của một lần mở web, đến từ chỗ khác (hoặc gõ thẳng địa chỉ), là một lượt ghé.
    let newVisit = false;
    if (isFirst) {
      try {
        newVisit = !document.referrer || new URL(document.referrer).host !== url.host;
      } catch {
        newVisit = true;
      }
    }
    trackEvent({
      e: 'pageview',
      p: url.pathname,
      ...(newVisit
        ? {
            v: 1 as const,
            r: document.referrer || undefined,
            s: url.searchParams.get('utm_source') ?? undefined,
            c: url.searchParams.get('utm_campaign') ?? undefined,
          }
        : {}),
    });
  }, [pathname]);

  useEffect(() => {
    function handleClick(event: MouseEvent) {
      const target = event.target instanceof Element ? event.target.closest('a[href]') : null;
      const channel = contactChannelFromHref(target?.getAttribute('href'));
      if (channel) trackEvent({ e: 'contact', ch: channel });
    }
    document.addEventListener('click', handleClick, { capture: true });
    return () => document.removeEventListener('click', handleClick, { capture: true });
  }, []);

  return null;
}
