import { extractVisitorIp } from '@/lib/api-utils';
import { incrementsForEvent, isBotUserAgent, parseAnalyticsEvent } from '@/lib/analytics';
import { recordAnalytics } from '@/lib/analytics-store';
import { getAdminPrincipal } from '@/lib/auth';
import { createRateLimiter } from '@/lib/rate-limit';
import { getPublicSiteInfo } from '@/lib/site-url';

/**
 * Nhận một lượt đếm từ web công khai (xem src/components/AnalyticsBeacon.tsx).
 * Luôn trả 204 để trình duyệt không báo lỗi; lượt không hợp lệ thì bỏ qua.
 * Không lưu IP: IP chỉ dùng trong bộ nhớ vài chục giây để chặn gửi dồn dập.
 */

const overLimit = createRateLimiter(60_000, 60);

const NO_CONTENT = () => new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });

function resolveOwnHost(req: Request): string | null {
  const forwardedHost = req.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  if (forwardedHost) return forwardedHost;
  const hostHeader = req.headers.get('host')?.trim();
  if (hostHeader) return hostHeader;
  const site = getPublicSiteInfo();
  if (site.siteUrl) {
    try {
      return new URL(site.siteUrl).host;
    } catch {
      // ignore
    }
  }
  try {
    return new URL(req.url).host;
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  // Chỉ nhận từ chính web này.
  const fetchSite = req.headers.get('sec-fetch-site');
  if (fetchSite && fetchSite !== 'same-origin') return NO_CONTENT();

  const ownHost = resolveOwnHost(req);
  const origin = req.headers.get('origin');
  if (origin && ownHost) {
    try {
      if (new URL(origin).host.toLowerCase() !== ownHost.toLowerCase()) return NO_CONTENT();
    } catch {
      return NO_CONTENT();
    }
  }

  const userAgent = req.headers.get('user-agent');
  // Người quản trị đang đăng nhập và máy tìm kiếm không tính.
  if (isBotUserAgent(userAgent) || (await getAdminPrincipal(req))) return NO_CONTENT();

  const ip = extractVisitorIp(req) ?? 'unknown';
  if (overLimit(ip)) return NO_CONTENT();

  let raw: unknown;
  try {
    const text = await req.text();
    if (text.length > 2000) return NO_CONTENT();
    raw = JSON.parse(text);
  } catch {
    return NO_CONTENT();
  }

  const event = parseAnalyticsEvent(raw);
  if (!event) return NO_CONTENT();

  try {
    await recordAnalytics(incrementsForEvent(event, { userAgent, ownHost }));
  } catch (err) {
    // Đếm lỗi thì chỉ mất lượt đó, khách vẫn xem web bình thường.
    console.error('[cms] Failed to record analytics event:', err);
  }
  return NO_CONTENT();
}
