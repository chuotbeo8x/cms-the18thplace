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
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: code,
    maximumFractionDigits: 2,
  }).format(value);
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
