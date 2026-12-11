import { extractVisitorIp } from '@/lib/api-utils';
import { incrementsForEvent, isBotUserAgent, parseAnalyticsEvent } from '@/lib/analytics';
import { recordAnalytics } from '@/lib/analytics-store';
import { isAdminRequest } from '@/lib/auth';

/**
 * Nhận một lượt đếm từ web công khai (xem src/components/AnalyticsBeacon.tsx).
 * Luôn trả 204 để trình duyệt không báo lỗi; lượt không hợp lệ thì bỏ qua.
 * Không lưu IP: IP chỉ dùng trong bộ nhớ vài chục giây để chặn gửi dồn dập.
 */

const WINDOW_MS = 60_000;
const MAX_EVENTS_PER_WINDOW = 60;
const recent = new Map<string, { count: number; resetAt: number }>();

function overLimit(key: string, now = Date.now()): boolean {
  if (recent.size > 5000) recent.clear();
  const entry = recent.get(key);
  if (!entry || entry.resetAt <= now) {
    recent.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_EVENTS_PER_WINDOW;
}

const NO_CONTENT = () => new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });

export async function POST(req: Request) {
  // Chỉ nhận từ chính web này.
  const fetchSite = req.headers.get('sec-fetch-site');
  if (fetchSite && fetchSite !== 'same-origin') return NO_CONTENT();

  const userAgent = req.headers.get('user-agent');
  // Người quản trị đang đăng nhập và máy tìm kiếm không tính.
  if (isBotUserAgent(userAgent) || isAdminRequest(req)) return NO_CONTENT();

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

  let ownHost: string | null = null;
  try {
    ownHost = new URL(req.url).host;
  } catch {
    ownHost = req.headers.get('host');
  }

  try {
    await recordAnalytics(incrementsForEvent(event, { userAgent, ownHost }));
  } catch (err) {
    // Đếm lỗi thì chỉ mất lượt đó, khách vẫn xem web bình thường.
    console.error('[cms] Failed to record analytics event:', err);
  }
  return NO_CONTENT();
}
