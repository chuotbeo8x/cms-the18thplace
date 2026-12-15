/**
 * Đếm lượt xem và lượt đặt phòng (việc 3). Phần này không đụng tới máy chủ hay trình duyệt,
 * nên dùng được ở cả hai nơi và kiểm thử dễ.
 *
 * Nguyên tắc: không cookie, không lưu IP hay bất cứ gì nhận ra một người.
 * Chỉ cộng dồn con số theo ngày (giờ Việt Nam).
 */

export const ANALYTICS_TIME_ZONE = 'Asia/Ho_Chi_Minh';
/** Giữ số theo ngày 13 tháng để so cùng kỳ năm trước. */
export const ANALYTICS_RETENTION_DAYS = 400;

export const TRAFFIC_SOURCES = ['google', 'facebook', 'zalo', 'instagram', 'tiktok', 'direct', 'other'] as const;
export type TrafficSource = (typeof TRAFFIC_SOURCES)[number];

export const DEVICE_KINDS = ['mobile', 'tablet', 'desktop'] as const;
export type DeviceKind = (typeof DEVICE_KINDS)[number];

export const CONTACT_CHANNELS = ['zalo', 'phone', 'messenger', 'whatsapp'] as const;
export type ContactChannel = (typeof CONTACT_CHANNELS)[number];

/** Các bước đặt phòng theo thứ tự: xem phòng → chọn ngày thấy giá → bấm gửi đơn → gửi thành công. */
export const FUNNEL_STEPS = ['view', 'quote', 'submit', 'booked'] as const;
export type FunnelStep = (typeof FUNNEL_STEPS)[number];

export const ANALYTICS_EVENTS = ['pageview', 'quote', 'submit', 'booked', 'book_error', 'contact'] as const;
export type AnalyticsEventName = (typeof ANALYTICS_EVENTS)[number];

/** Dữ liệu trình duyệt gửi lên. Tên trường ngắn để gói tin nhỏ. */
export interface AnalyticsEvent {
  e: AnalyticsEventName;
  /** Đường dẫn trang (chỉ với pageview). */
  p?: string;
  /** Trang khách đến từ (document.referrer), chỉ với lượt ghé mới. */
  r?: string;
  /** utm_source trên link. */
  s?: string;
  /** utm_campaign trên link. */
  c?: string;
  /** 1 nếu đây là trang đầu tiên của một lượt ghé. */
  v?: 1;
  /** Kênh nhắn tin (chỉ với contact). */
  ch?: ContactChannel;
}

/** Con số của một ngày. Mọi trường đều là bộ đếm cộng dồn. */
export interface DailyAnalytics {
  visits: number;
  pageviews: number;
  pages: Record<string, number>;
  sources: Partial<Record<TrafficSource, number>>;
  campaigns: Record<string, number>;
  devices: Partial<Record<DeviceKind, number>>;
  funnel: Partial<Record<FunnelStep, number>>;
  bookErrors: number;
  contacts: Partial<Record<ContactChannel, number>>;
}

/** Một bộ đếm cần cộng 1: tên nhóm và (nếu là nhóm có nhiều mục) tên mục. */
export type CounterIncrement =
  | { field: 'visits' | 'pageviews' | 'bookErrors' }
  | { field: 'pages' | 'campaigns' | 'sources' | 'devices' | 'funnel' | 'contacts'; key: string };

export function emptyDailyAnalytics(): DailyAnalytics {
  return { visits: 0, pageviews: 0, pages: {}, sources: {}, campaigns: {}, devices: {}, funnel: {}, bookErrors: 0, contacts: {} };
}

// ---------------------------------------------------------------------------
// Ngày theo giờ Việt Nam

const DAY_FORMAT = new Intl.DateTimeFormat('en-CA', {
  timeZone: ANALYTICS_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Ngày dạng YYYY-MM-DD theo giờ Việt Nam. */
export function analyticsDayKey(date: Date = new Date()): string {
  return DAY_FORMAT.format(date);
}

/** Lùi hoặc tiến `delta` ngày từ một ngày YYYY-MM-DD. */
export function shiftDayKey(dayKey: string, delta: number): string {
  const [y, m, d] = dayKey.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + delta));
  return date.toISOString().slice(0, 10);
}

/** Danh sách ngày từ `endDay` lùi về `count` ngày, cũ nhất trước. */
export function dayRange(endDay: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => shiftDayKey(endDay, i - count + 1));
}

export const ANALYTICS_RANGES = ['today', '7d', '30d'] as const;
export type AnalyticsRange = (typeof ANALYTICS_RANGES)[number];

export function rangeLength(range: AnalyticsRange): number {
  return range === 'today' ? 1 : range === '7d' ? 7 : 30;
}

export function isAnalyticsRange(value: unknown): value is AnalyticsRange {
  return typeof value === 'string' && (ANALYTICS_RANGES as readonly string[]).includes(value);
}

// ---------------------------------------------------------------------------
// Đọc và làm sạch dữ liệu trình duyệt gửi lên

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,99}$/;
const CODE_RE = /^[a-z0-9][a-z0-9_-]{0,39}$/;
const TAG_RE = /^[a-z0-9][a-z0-9._-]{0,39}$/;
export const FORBIDDEN_ANALYTICS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Chỉ nhận đường dẫn của các trang công khai, đưa về một dạng chuẩn
 * (chữ thường, bỏ dấu / cuối, bỏ ?...). Trang khác trả null để không đếm.
 */
export function normalizeTrackedPath(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.length > 300 || !raw.startsWith('/')) return null;
  let pathname = raw.split(/[?#]/)[0];
  try {
    pathname = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  pathname = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  if (pathname === '/' || pathname === '/phong' || pathname === '/bai-viet') return pathname;
  const parts = pathname.split('/').filter(Boolean);
  if (parts.length !== 2) return null;
  const [section, slug] = parts;
  if (FORBIDDEN_ANALYTICS_KEYS.has(slug)) return null;
  if ((section === 'phong' || section === 'bai-viet') && SLUG_RE.test(slug)) return `/${section}/${slug}`;
  if (section === 'co-so' && CODE_RE.test(slug)) return `/co-so/${slug}`;
  return null;
}

/** Nhãn ngắn từ link (utm_source, utm_campaign): chữ thường, chỉ chữ, số, . _ -; tối đa 40 ký tự. */
export function sanitizeTag(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const value = raw.trim().toLowerCase().replace(/\s+/g, '-');
  if (!TAG_RE.test(value) || FORBIDDEN_ANALYTICS_KEYS.has(value)) return undefined;
  return value;
}

function sanitizeReferrer(raw: unknown): string | undefined {
  if (typeof raw !== 'string' || !raw || raw.length > 500) return undefined;
  try {
    const url = new URL(raw);
    return url.protocol === 'http:' || url.protocol === 'https:' || url.protocol === 'android-app:' ? raw : undefined;
  } catch {
    return undefined;
  }
}

export function parseAnalyticsEvent(raw: unknown): AnalyticsEvent | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const name = obj.e;
  if (typeof name !== 'string' || !(ANALYTICS_EVENTS as readonly string[]).includes(name)) return null;
  const event: AnalyticsEvent = { e: name as AnalyticsEventName };

  if (event.e === 'pageview') {
    const path = normalizeTrackedPath(obj.p);
    if (!path) return null;
    event.p = path;
    if (obj.v === 1 || obj.v === true) {
      event.v = 1;
      const referrer = sanitizeReferrer(obj.r);
      if (referrer) event.r = referrer;
      const source = sanitizeTag(obj.s);
      if (source) event.s = source;
      const campaign = sanitizeTag(obj.c);
      if (campaign) event.c = campaign;
    }
  }

  if (event.e === 'contact') {
    if (typeof obj.ch !== 'string' || !(CONTACT_CHANNELS as readonly string[]).includes(obj.ch)) return null;
    event.ch = obj.ch as ContactChannel;
  }

  return event;
}

// ---------------------------------------------------------------------------
// Nhận ra nguồn khách, loại máy, máy tìm kiếm

const BOT_RE =
  /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|facebookcatalog|zalo.*(preview|crawler)|whatsapp|telegrambot|skypeuripreview|embedly|headless|lighthouse|pagespeed|preview|python-requests|curl|wget|httpclient|axios|node-fetch|go-http-client|java\//i;

/** Máy tìm kiếm, bot xem trước link, công cụ đo tốc độ: không đếm. Không có thông tin trình duyệt cũng không đếm. */
export function isBotUserAgent(userAgent: string | null | undefined): boolean {
  if (!userAgent || userAgent.length < 20) return true;
  return BOT_RE.test(userAgent);
}

export function classifyDevice(userAgent: string | null | undefined): DeviceKind {
  const ua = userAgent ?? '';
  if (/ipad|tablet|kindle|silk|playbook/i.test(ua) || (/android/i.test(ua) && !/mobile/i.test(ua))) return 'tablet';
  if (/mobi|iphone|ipod|android|windows phone|zalo/i.test(ua)) return 'mobile';
  return 'desktop';
}

function sourceFromTag(tag: string): TrafficSource | null {
  if (/^(google|gg|adwords|gads)(?:$|[._-])/.test(tag)) return 'google';
  if (/^(facebook|fb|meta|messenger)(?:$|[._-])/.test(tag)) return 'facebook';
  if (/^(zalo|za)(?:$|[._-])/.test(tag)) return 'zalo';
  if (/^(instagram|ig)(?:$|[._-])/.test(tag)) return 'instagram';
  if (/^(tiktok|tt)(?:$|[._-])/.test(tag)) return 'tiktok';
  return null;
}

function hostMatches(host: string, domains: string[]): boolean {
  return domains.some((domain) => host === domain || host.endsWith(`.${domain}`));
}

function sourceFromHost(host: string): TrafficSource | null {
  if (/(^|\.)google\.(com|com\.vn|vn|co\.[a-z]{2}|[a-z]{2})$/.test(host) || host === 'com.google.android.googlequicksearchbox') return 'google';
  if (hostMatches(host, ['facebook.com', 'fb.com', 'fb.me', 'messenger.com', 'm.me']) || host === 'com.facebook.katana') return 'facebook';
  if (hostMatches(host, ['zalo.me', 'zaloapp.com', 'zalo.vn']) || host === 'com.zing.zalo') return 'zalo';
  if (hostMatches(host, ['instagram.com']) || host === 'com.instagram.android') return 'instagram';
  if (hostMatches(host, ['tiktok.com']) || host.startsWith('com.zhiliaoapp') || host.startsWith('com.ss.android')) return 'tiktok';
  return null;
}

function sourceFromUserAgent(userAgent: string): TrafficSource | null {
  // Trình duyệt bên trong ứng dụng thường không gửi trang khách đến từ, nhưng tự xưng tên trong User-Agent.
  if (/zalo/i.test(userAgent)) return 'zalo';
  if (/fban|fbav|fb_iab|messenger/i.test(userAgent)) return 'facebook';
  if (/instagram/i.test(userAgent)) return 'instagram';
  if (/musical_ly|bytedancewebview|tiktok/i.test(userAgent)) return 'tiktok';
  return null;
}

/**
 * Khách đến từ đâu, theo thứ tự tin cậy: mã gắn trên link (utm_source) → trang khách đến từ →
 * ứng dụng đang mở web (Zalo, Facebook...) → gõ thẳng địa chỉ.
 */
export function classifySource(input: {
  referrer?: string;
  utmSource?: string;
  userAgent?: string | null;
  ownHost?: string | null;
}): TrafficSource {
  if (input.utmSource) {
    const fromTag = sourceFromTag(input.utmSource);
    if (fromTag) return fromTag;
  }
  if (input.referrer) {
    try {
      const host = new URL(input.referrer).host.toLowerCase().replace(/^www\./, '');
      const own = input.ownHost?.toLowerCase().replace(/^www\./, '');
      if (host && host !== own) {
        return sourceFromHost(host) ?? sourceFromUserAgent(input.userAgent ?? '') ?? 'other';
      }
    } catch {
      // Bỏ qua trang khách đến từ không đọc được.
    }
  }
  const fromApp = sourceFromUserAgent(input.userAgent ?? '');
  if (fromApp) return fromApp;
  return input.utmSource ? 'other' : 'direct';
}

/** Link liên hệ thuộc kênh nào (tel:, zalo.me, m.me, wa.me...). Không phải link liên hệ thì null. */
export function contactChannelFromHref(href: string | null | undefined): ContactChannel | null {
  if (!href) return null;
  const value = href.trim().toLowerCase();
  if (value.startsWith('tel:')) return 'phone';
  let host: string;
  try {
    host = new URL(value).host.replace(/^www\./, '');
  } catch {
    return null;
  }
  if (hostMatches(host, ['zalo.me', 'oa.zalo.me', 'chat.zalo.me'])) return 'zalo';
  if (hostMatches(host, ['m.me', 'messenger.com'])) return 'messenger';
  if (hostMatches(host, ['wa.me', 'whatsapp.com'])) return 'whatsapp';
  return null;
}

// ---------------------------------------------------------------------------
// Một sự kiện cộng vào những bộ đếm nào

const ROOM_PATH_RE = /^\/phong\/[^/]+$/;

export function incrementsForEvent(
  event: AnalyticsEvent,
  context: { userAgent?: string | null; ownHost?: string | null },
): CounterIncrement[] {
  switch (event.e) {
    case 'pageview': {
      const out: CounterIncrement[] = [{ field: 'pageviews' }, { field: 'pages', key: event.p! }];
      if (ROOM_PATH_RE.test(event.p!)) out.push({ field: 'funnel', key: 'view' });
      if (event.v) {
        out.push({ field: 'visits' });
        out.push({
          field: 'sources',
          key: classifySource({
            referrer: event.r,
            utmSource: event.s,
            userAgent: context.userAgent,
            ownHost: context.ownHost,
          }),
        });
        out.push({ field: 'devices', key: classifyDevice(context.userAgent) });
        if (event.c) out.push({ field: 'campaigns', key: event.c });
      }
      return out;
    }
    case 'quote':
    case 'submit':
    case 'booked':
      return [{ field: 'funnel', key: event.e }];
    case 'book_error':
      return [{ field: 'bookErrors' }];
    case 'contact':
      return [{ field: 'contacts', key: event.ch! }];
    default:
      return [];
  }
}

/** Cộng các bộ đếm vào bản tổng của một ngày (dùng cho kho lưu trên máy và kiểm thử). */
export function applyIncrements(day: DailyAnalytics, increments: CounterIncrement[]): DailyAnalytics {
  const next: DailyAnalytics = {
    ...day,
    pages: { ...day.pages },
    sources: { ...day.sources },
    campaigns: { ...day.campaigns },
    devices: { ...day.devices },
    funnel: { ...day.funnel },
    contacts: { ...day.contacts },
  };
  for (const inc of increments) {
    if ('key' in inc) {
      if (FORBIDDEN_ANALYTICS_KEYS.has(inc.key)) continue;
      const bucket = next[inc.field] as Record<string, number>;
      const prev = Object.hasOwn(bucket, inc.key) ? bucket[inc.key] : 0;
      bucket[inc.key] = prev + 1;
    } else {
      next[inc.field] += 1;
    }
  }
  return next;
}

// ---------------------------------------------------------------------------
// Đọc lại và cộng nhiều ngày thành báo cáo

function toCount(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

function toCountMap(value: unknown): Record<string, number> {
  if (!value || typeof value !== 'object') return {};
  const out: Record<string, number> = {};
  for (const [key, count] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_ANALYTICS_KEYS.has(key)) continue;
    const n = toCount(count);
    if (n > 0) out[key] = n;
  }
  return out;
}

/** Đọc bản tổng một ngày từ kho, bỏ mọi giá trị lạ. */
export function parseDailyAnalytics(raw: unknown): DailyAnalytics {
  if (!raw || typeof raw !== 'object') return emptyDailyAnalytics();
  const obj = raw as Record<string, unknown>;
  return {
    visits: toCount(obj.visits),
    pageviews: toCount(obj.pageviews),
    pages: toCountMap(obj.pages),
    sources: toCountMap(obj.sources),
    campaigns: toCountMap(obj.campaigns),
    devices: toCountMap(obj.devices),
    funnel: toCountMap(obj.funnel),
    bookErrors: toCount(obj.bookErrors),
    contacts: toCountMap(obj.contacts),
  };
}

export interface AnalyticsTotals {
  visits: number;
  pageviews: number;
  booked: number;
  contacts: number;
}

export interface AnalyticsSummary {
  totals: AnalyticsTotals;
  /** Trang xem nhiều nhất, nhiều trước, tối đa 10. */
  topPages: { path: string; views: number }[];
  sources: { source: TrafficSource; visits: number }[];
  campaigns: { name: string; visits: number }[];
  devices: { device: DeviceKind; visits: number }[];
  funnel: { step: FunnelStep; count: number }[];
  bookErrors: number;
  contacts: { channel: ContactChannel; clicks: number }[];
}

export interface AnalyticsReport {
  range: AnalyticsRange;
  from: string;
  to: string;
  current: AnalyticsSummary;
  previous: AnalyticsTotals;
  /** Có ngày nào đã đếm được gì chưa (trong kỳ này hoặc kỳ trước). */
  hasData: boolean;
}

function sumMaps(days: DailyAnalytics[], pick: (day: DailyAnalytics) => Record<string, number | undefined>) {
  const out: Record<string, number> = {};
  for (const day of days) {
    for (const [key, count] of Object.entries(pick(day))) {
      if (FORBIDDEN_ANALYTICS_KEYS.has(key)) continue;
      const prev = Object.hasOwn(out, key) ? out[key] : 0;
      out[key] = prev + (count ?? 0);
    }
  }
  return out;
}

function byCountDesc<T extends string>(map: Record<string, number>, limit?: number): [T, number][] {
  const sorted = (Object.entries(map) as [T, number][])
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return limit ? sorted.slice(0, limit) : sorted;
}

export function totalsOf(days: DailyAnalytics[]): AnalyticsTotals {
  return {
    visits: days.reduce((n, d) => n + d.visits, 0),
    pageviews: days.reduce((n, d) => n + d.pageviews, 0),
    booked: days.reduce((n, d) => n + (d.funnel.booked ?? 0), 0),
    contacts: days.reduce((n, d) => n + Object.values(d.contacts).reduce<number>((a, b) => a + (b ?? 0), 0), 0),
  };
}

export function summarizeAnalytics(days: DailyAnalytics[]): AnalyticsSummary {
  const sources = sumMaps(days, (d) => d.sources);
  const devices = sumMaps(days, (d) => d.devices);
  const funnel = sumMaps(days, (d) => d.funnel);
  const contacts = sumMaps(days, (d) => d.contacts);
  return {
    totals: totalsOf(days),
    topPages: byCountDesc(sumMaps(days, (d) => d.pages), 10).map(([path, views]) => ({ path, views })),
    sources: TRAFFIC_SOURCES.map((source) => ({ source, visits: sources[source] ?? 0 }))
      .filter((row) => row.visits > 0)
      .sort((a, b) => b.visits - a.visits),
    campaigns: byCountDesc(sumMaps(days, (d) => d.campaigns), 10).map(([name, visits]) => ({ name, visits })),
    devices: DEVICE_KINDS.map((device) => ({ device, visits: devices[device] ?? 0 })),
    funnel: FUNNEL_STEPS.map((step) => ({ step, count: funnel[step] ?? 0 })),
    bookErrors: days.reduce((n, d) => n + d.bookErrors, 0),
    contacts: CONTACT_CHANNELS.map((channel) => ({ channel, clicks: contacts[channel] ?? 0 })),
  };
}

/** Phần trăm khách dừng lại giữa bước này và bước sau. Bước đầu chưa có ai thì null. */
export function dropOffPercent(current: number, next: number): number | null {
  if (current <= 0) return null;
  return Math.max(0, Math.round(((current - Math.min(next, current)) / current) * 100));
}

/** Tăng giảm so với kỳ trước, làm tròn phần trăm. Kỳ trước bằng 0 thì null (không so được). */
export function changePercent(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}
