/**
 * Nút nhắn nhanh trên web công khai: Zalo, Gọi điện, Messenger, WhatsApp. Một nơi duy nhất.
 * Cài đặt nằm trong Thông tin chung (thuộc về web, không đi theo giao diện).
 * File này không đọc gì của máy chủ nên dùng được cả ở trang quản trị và trên trình duyệt.
 * Không chèn mã của Zalo hay Facebook vào trang: chỉ mở đường dẫn của họ.
 * Lượt bấm được đếm tự động theo đường dẫn (xem contactChannelFromHref trong analytics.ts).
 */
import { CONTACT_CHANNELS, type ContactChannel } from './analytics';
import type { QuickContactSettings, SiteConfig } from './types';

export const QUICK_CONTACT_CHANNELS: readonly ContactChannel[] = CONTACT_CHANNELS;
export const QUICK_CONTACT_GREETING_MAX = 120;
/** Giờ trả lời tính theo giờ Việt Nam, đơn vị giờ (0 đến 24). */
export const QUICK_CONTACT_TIME_ZONE = 'Asia/Ho_Chi_Minh';

export const DEFAULT_QUICK_CONTACT: QuickContactSettings = {
  enabled: false,
  channels: { zalo: true, phone: true, messenger: true, whatsapp: false },
  zaloPhone: '',
  zaloOaUrl: '',
  callPhone: '',
  messengerPage: '',
  whatsappPhone: '',
  replyFrom: 7,
  replyTo: 22,
  greeting: '',
};

// ---------------------------------------------------------------------------
// Đọc số điện thoại, trang Facebook, đường dẫn Zalo OA

/**
 * Số điện thoại viết gọn: số Việt Nam ở dạng 0xxxxxxxxx, số nước ngoài ở dạng +xxxxxxxx.
 * Trả về null khi không đọc được (để báo lỗi trong trang quản trị).
 */
export function normalizePhone(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const compact = raw.replace(/[\s.\-()]/g, '');
  if (/^0\d{9,10}$/.test(compact)) return compact;
  if (/^(\+?84)\d{9,10}$/.test(compact)) return `0${compact.replace(/^\+?84/, '')}`;
  if (/^\+\d{8,15}$/.test(compact)) return compact;
  return null;
}

/** Ô số điện thoại có chữ nhưng không đọc được. Ô trống không tính là lỗi. */
export function isPhoneInvalid(raw: string): boolean {
  return raw.trim() !== '' && normalizePhone(raw) === null;
}

/** Số dạng quốc tế chỉ có chữ số (84912345678), dùng cho đường dẫn WhatsApp. */
export function internationalDigits(phone: string): string {
  return phone.startsWith('0') ? `84${phone.slice(1)}` : phone.replace(/^\+/, '');
}

const FACEBOOK_HOSTS = ['facebook.com', 'fb.com', 'm.facebook.com', 'm.me', 'messenger.com'];
const PAGE_NAME_RE = /^[A-Za-z0-9](?:[A-Za-z0-9.-]{1,78}[A-Za-z0-9])$/;
const FACEBOOK_RESERVED = new Set([
  'sharer',
  'share',
  'dialog',
  'login',
  'watch',
  'groups',
  'events',
  'marketplace',
  'reels',
  'stories',
  'hashtag',
  'photo',
  'video',
  'profile.php',
  'people',
  'pg',
  'help',
  'settings',
  'privacy',
  'policies',
  'business',
]);

/**
 * Tên trang Facebook để mở Messenger. Nhận "facebook.com/ten-trang", "m.me/ten-trang",
 * "facebook.com/pages/ten/123", "facebook.com/profile.php?id=123" hoặc chỉ tên trang. Không đọc được thì trả về chuỗi rỗng.
 */
export function parseMessengerPage(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const value = raw.trim();
  if (!value) return '';
  if (PAGE_NAME_RE.test(value) && !FACEBOOK_RESERVED.has(value.toLowerCase())) {
    return value;
  }
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    return '';
  }
  const host = url.host.toLowerCase().replace(/^www\./, '');
  if (!FACEBOOK_HOSTS.includes(host)) return '';
  const id = url.searchParams.get('id');
  if (url.pathname === '/profile.php') return id && /^\d{5,30}$/.test(id) ? id : '';
  const segments = url.pathname.split('/').filter(Boolean);
  if (segments.length === 0) return '';
  const firstLower = segments[0].toLowerCase();
  if (firstLower === 'pages') {
    const pageId = segments[2] && /^\d{5,30}$/.test(segments[2]) ? segments[2] : '';
    if (pageId) return pageId;
    const named = segments[1] ?? '';
    return PAGE_NAME_RE.test(named) && !FACEBOOK_RESERVED.has(named.toLowerCase()) ? named : '';
  }
  if (FACEBOOK_RESERVED.has(firstLower)) return '';
  const first = segments[0];
  return PAGE_NAME_RE.test(first) ? first : '';
}

/** Đường dẫn Zalo OA dạng https://zalo.me/<mã> hoặc https://zalo.me/s/<mã>. Không đọc được thì trả về chuỗi rỗng. */
export function parseZaloOaUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const value = raw.trim();
  if (!value) return '';
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    return '';
  }
  const host = url.host.toLowerCase().replace(/^www\./, '');
  if (host !== 'zalo.me' && host !== 'oa.zalo.me') return '';
  const segments = url.pathname.split('/').filter(Boolean);
  if (segments[0]?.toLowerCase() === 's') {
    const id = segments[1] ?? '';
    return /^[A-Za-z0-9._-]{4,50}$/.test(id) ? `https://zalo.me/s/${id}` : '';
  }
  const id = segments[0] ?? '';
  return /^[A-Za-z0-9._-]{4,50}$/.test(id) ? `https://zalo.me/${id}` : '';
}

function cleanHour(value: unknown, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isInteger(n) && n >= 0 && n <= 24 ? n : fallback;
}

/** Làm sạch cài đặt nút nhắn nhanh trước khi lưu hoặc khi đọc dữ liệu cũ. Ô sai bị bỏ trống. */
export function sanitizeQuickContact(raw: unknown): QuickContactSettings {
  const base = DEFAULT_QUICK_CONTACT;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...base, channels: { ...base.channels } };
  }
  const obj = raw as Record<string, unknown>;
  const rawChannels =
    obj.channels && typeof obj.channels === 'object' ? (obj.channels as Record<string, unknown>) : {};
  const channels = Object.fromEntries(
    QUICK_CONTACT_CHANNELS.map((ch) => [
      ch,
      typeof rawChannels[ch] === 'boolean' ? (rawChannels[ch] as boolean) : base.channels[ch],
    ]),
  ) as QuickContactSettings['channels'];
  return {
    enabled: obj.enabled === true,
    channels,
    zaloPhone: normalizePhone(obj.zaloPhone) ?? '',
    zaloOaUrl: parseZaloOaUrl(obj.zaloOaUrl),
    callPhone: normalizePhone(obj.callPhone) ?? '',
    messengerPage: parseMessengerPage(obj.messengerPage),
    whatsappPhone: normalizePhone(obj.whatsappPhone) ?? '',
    replyFrom: cleanHour(obj.replyFrom, base.replyFrom),
    replyTo: cleanHour(obj.replyTo, base.replyTo),
    greeting:
      typeof obj.greeting === 'string'
        ? obj.greeting.replace(/\s+/g, ' ').trim().slice(0, QUICK_CONTACT_GREETING_MAX)
        : '',
  };
}

// ---------------------------------------------------------------------------
// Những kênh khách thấy trên web

export interface QuickContactLink {
  channel: ContactChannel;
  /** Đường dẫn mở kênh, chưa gắn câu hỏi. */
  href: string;
  /** Messenger và WhatsApp gắn sẵn câu hỏi vào đường dẫn được. */
  acceptsText: boolean;
  /** Số hiện cạnh nút Gọi điện để khách dùng máy tính tự gọi. */
  number?: string;
}

export interface ResolvedQuickContact {
  links: QuickContactLink[];
  replyFrom: number;
  replyTo: number;
  greeting: string;
}

/**
 * Các kênh đã bật và có đủ thông tin, theo thứ tự cố định. Số Zalo và số gọi để trống thì
 * lấy số điện thoại ở phần Liên hệ. Nút tắt hoặc không còn kênh nào thì trả về null (nút không hiện).
 */
export function resolveQuickContact(
  site: Pick<SiteConfig, 'contactPhone' | 'quickContact'>,
): ResolvedQuickContact | null {
  const settings = sanitizeQuickContact(site.quickContact);
  if (!settings.enabled) return null;
  const sitePhone = normalizePhone(site.contactPhone ?? '') ?? '';
  const links: QuickContactLink[] = [];
  for (const channel of QUICK_CONTACT_CHANNELS) {
    if (!settings.channels[channel]) continue;
    if (channel === 'zalo') {
      const phone = settings.zaloPhone || sitePhone;
      const href = settings.zaloOaUrl || (phone ? `https://zalo.me/${phone.replace(/^\+/, '')}` : '');
      if (href) links.push({ channel, href, acceptsText: false });
    } else if (channel === 'phone') {
      const phone = settings.callPhone || sitePhone;
      if (phone) links.push({ channel, href: `tel:${phone}`, acceptsText: false, number: phone });
    } else if (channel === 'messenger') {
      if (settings.messengerPage) {
        links.push({ channel, href: `https://m.me/${settings.messengerPage}`, acceptsText: true });
      }
    } else if (settings.whatsappPhone) {
      links.push({
        channel,
        href: `https://wa.me/${internationalDigits(settings.whatsappPhone)}`,
        acceptsText: true,
      });
    }
  }
  if (links.length === 0) return null;
  return { links, replyFrom: settings.replyFrom, replyTo: settings.replyTo, greeting: settings.greeting };
}

/** Đường dẫn kèm câu hỏi soạn sẵn (với kênh nhận được). */
export function contactHref(link: QuickContactLink, message: string): string {
  if (!link.acceptsText || !message) return link.href;
  return `${link.href}?text=${encodeURIComponent(message)}`;
}

/** Giờ hiện tại (0 đến 23) theo giờ Việt Nam. */
export function replyHourNow(now: Date = new Date()): number {
  const hour = new Intl.DateTimeFormat('en-GB', {
    hour: 'numeric',
    hourCycle: 'h23',
    timeZone: QUICK_CONTACT_TIME_ZONE,
  }).format(now);
  return Number(hour) % 24;
}

/** Đang trong giờ trả lời không. Giờ bắt đầu bằng giờ kết thúc nghĩa là trả lời cả ngày. */
export function isWithinReplyHours(from: number, to: number, hour: number): boolean {
  if (from === to || (from === 0 && to === 24)) return true;
  if (from < to) return hour >= from && hour < to;
  return hour >= from || hour < to;
}
