const DAY_LABELS: Record<number, string> = {
  1: 'T2',
  2: 'T3',
  3: 'T4',
  4: 'T5',
  5: 'T6',
  6: 'T7',
  7: 'CN',
};

export function formatCurrency(amount: number | null | undefined, currency = 'VND'): string {
  const value = Number.isFinite(amount) ? Number(amount) : 0;
  const code = (currency || 'VND').trim().toUpperCase();
  if (code === 'VND') {
    return `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(Math.round(value))} ₫`;
  }
  try {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: code,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(value)} ${code}`;
  }
}

/** Ngày YYYY-MM-DD hiện tại theo múi giờ (mặc định giờ Việt Nam). */
/**
 * Múi giờ dùng để tính "hôm nay" cho thanh tìm phòng: múi giờ của cơ sở được chọn sẵn,
 * không có thì của cơ sở đầu tiên. LOM cũng tính ngày theo múi giờ của cơ sở.
 */
export function bookingTimezone(
  locations: ReadonlyArray<{ code: string; timezone?: string | null }>,
  locationCode?: string | null,
): string {
  const code = locationCode?.trim().toUpperCase();
  const match = (code && locations.find((l) => l.code.toUpperCase() === code)) || locations[0];
  return match?.timezone?.trim() || 'Asia/Ho_Chi_Minh';
}

export function todayIsoInTz(tz = 'Asia/Ho_Chi_Minh', now: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
  } catch {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
  }
}

/** Cộng hoặc trừ `days` ngày từ chuỗi YYYY-MM-DD. */
export function addDaysIso(baseIso: string, days: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/** Kiểm tra chuỗi ngày YYYY-MM-DD hợp lệ theo lịch thật (tránh 2026-02-31). */
export function isValidIsoDate(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return false;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** Ngày giờ theo giờ Việt Nam, ví dụ "11/12/2026, 10:21". Chuỗi không đọc được thì trả lại nguyên văn. */
export function formatDateTime(iso: string, locale = 'vi-VN', timeZone = 'Asia/Ho_Chi_Minh'): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short', timeZone }).format(date);
}

export function formatWeekendDays(days: number[] | null | undefined): string {
  if (!Array.isArray(days) || days.length === 0) return 'Không áp dụng cuối tuần';
  return [...days]
    .sort((a, b) => a - b)
    .map((d) => DAY_LABELS[d] ?? `T${d}`)
    .join(', ');
}

export function formatIsoDateVi(dateStr: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return dateStr;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

/** "2026-12-20" thành "20/12" (ngày ngắn, không có năm). */
export function formatIsoDayMonth(dateStr: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return dateStr;
  return `${match[3]}/${match[2]}`;
}

export function slugifyVi(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96);
}

export function sanitizeUrl(raw: string | null | undefined): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || /[\u0000-\u001F\\]/.test(trimmed)) return '';
  if (trimmed.startsWith('/')) {
    return trimmed.startsWith('//') ? '' : trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function translateSpaceType(type: string): string {
  switch (type) {
    case 'bedroom':
      return 'Phòng nghỉ';
    case 'living_room':
      return 'Phòng khách';
    case 'meeting_room':
      return 'Phòng họp';
    case 'event_area':
      return 'Khu sự kiện';
    case 'garden':
      return 'Sân vườn';
    case 'swimming_pool':
      return 'Hồ bơi';
    case 'bbq_area':
      return 'Khu BBQ';
    default:
      return 'Không gian lưu trú';
  }
}
