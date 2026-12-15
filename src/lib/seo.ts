/**
 * Cách web hiện trên Google và khi chia sẻ link (Zalo, Facebook): một nơi duy nhất.
 * File này không đọc biến môi trường nên dùng được cả ở trang quản trị (xem trước).
 * Địa chỉ web và việc có mở cho Google hay không nằm ở `site-url.ts` (chỉ chạy trên máy chủ).
 */
import { sanitizeUrl } from './format';
import type { MergedLocation, MergedSpace, PropertyKind, SiteConfig, SiteSeoSettings } from './types';

/** Google thường cắt tiêu đề quá khoảng 60 ký tự và mô tả quá khoảng 160 ký tự. Quá thì chỉ cảnh báo. */
export const SEO_TITLE_SOFT_MAX = 60;
export const SEO_DESCRIPTION_SOFT_MAX = 160;
/** Giới hạn cứng khi lưu. */
export const SEO_TITLE_MAX = 120;
export const SEO_DESCRIPTION_MAX = 320;
const VERIFICATION_MAX = 100;

export const PROPERTY_KINDS: readonly PropertyKind[] = ['hotel', 'resort'];

export const DEFAULT_SITE_SEO: SiteSeoSettings = {
  title: '',
  description: '',
  shareImageUrl: '',
  propertyKind: 'hotel',
  googleVerification: '',
};

function cleanLine(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, max);
}

/**
 * Lấy mã xác minh Google. Người dùng có thể dán cả thẻ
 * `<meta name="google-site-verification" content="abc" />` hoặc chỉ mã "abc".
 */
export function parseGoogleVerification(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const fromTag = /content\s*=\s*["']([^"']*)["']/i.exec(raw);
  const code = (fromTag ? fromTag[1] : raw).trim();
  return /^[A-Za-z0-9_-]+$/.test(code) ? code.slice(0, VERIFICATION_MAX) : '';
}

/** Làm sạch phần "Hiện trên Google" trước khi lưu hoặc khi đọc dữ liệu cũ. */
export function sanitizeSiteSeo(raw: unknown): SiteSeoSettings {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ...DEFAULT_SITE_SEO };
  const obj = raw as Record<string, unknown>;
  const kind = PROPERTY_KINDS.includes(obj.propertyKind as PropertyKind)
    ? (obj.propertyKind as PropertyKind)
    : DEFAULT_SITE_SEO.propertyKind;
  return {
    title: cleanLine(obj.title, SEO_TITLE_MAX),
    description: cleanLine(obj.description, SEO_DESCRIPTION_MAX),
    shareImageUrl: sanitizeUrl(typeof obj.shareImageUrl === 'string' ? obj.shareImageUrl : ''),
    propertyKind: kind,
    googleVerification: parseGoogleVerification(obj.googleVerification),
  };
}

/** Rút gọn một đoạn chữ (có thể là markdown) cho phần mô tả, cắt ở chỗ hết từ. */
export function clipText(text: string | null | undefined, max = SEO_DESCRIPTION_SOFT_MAX): string {
  if (!text) return '';
  const plain = text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/(^|\n)\s*[-*]\s+/g, ' ')
    .replace(/[#>*_`~|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (plain.length <= max) return plain;
  const cut = plain.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

/** Ảnh bìa đang hiện ở trang chủ: ảnh của khối ảnh lớn đầu tiên, không có thì ảnh bìa của web, rồi logo. */
export function siteCoverImage(site: SiteConfig): string {
  const hero = (site.blocks ?? []).find((block) => block.type === 'hero' && block.enabled);
  const heroImage =
    hero && typeof (hero.props as { imageUrl?: unknown }).imageUrl === 'string'
      ? sanitizeUrl((hero.props as { imageUrl: string }).imageUrl)
      : '';
  return heroImage || sanitizeUrl(site.heroImageUrl) || sanitizeUrl(site.headerConfig?.logoUrl) || '';
}

export interface ResolvedSiteSeo {
  title: string;
  description: string;
  imageUrl: string;
  propertyKind: PropertyKind;
  googleVerification: string;
}

/** Tiêu đề, mô tả, ảnh dùng thật: ô người dùng điền, để trống thì lấy theo tên, khẩu hiệu, ảnh bìa. */
export function resolveSiteSeo(site: SiteConfig): ResolvedSiteSeo {
  const seo = sanitizeSiteSeo(site.seo);
  const brand = site.brandName.trim();
  const tagline = site.tagline.trim();
  const defaultTitle = tagline ? `${brand} | ${tagline}` : brand;
  return {
    title: seo.title || defaultTitle,
    description: seo.description || clipText(tagline || site.heroSubtitle),
    imageUrl: seo.shareImageUrl || siteCoverImage(site),
    propertyKind: seo.propertyKind,
    googleVerification: seo.googleVerification,
  };
}

/* ------------------------------------------------------------------ */
/* Dữ liệu có cấu trúc (schema.org) cho Google                         */
/* ------------------------------------------------------------------ */

type JsonLd = Record<string, unknown>;

/** Đổi đường dẫn tương đối (/images/a.jpg) thành địa chỉ đầy đủ. */
export function toAbsoluteUrl(url: string, baseUrl: string): string {
  if (!url) return '';
  try {
    return new URL(url, baseUrl).toString();
  } catch {
    return '';
  }
}

function lodgingType(kind: PropertyKind): 'Hotel' | 'Resort' {
  return kind === 'resort' ? 'Resort' : 'Hotel';
}

function withoutEmpty(obj: JsonLd): JsonLd {
  return Object.fromEntries(
    Object.entries(obj).filter(([, value]) => {
      if (value === undefined || value === null || value === '') return false;
      if (Array.isArray(value)) return value.length > 0;
      return true;
    }),
  );
}

/** Cơ sở (khách sạn hoặc resort) cho trang chủ. */
export function buildLodgingJsonLd(input: {
  site: SiteConfig;
  location?: MergedLocation | null;
  baseUrl: string;
}): JsonLd {
  const { site, location, baseUrl } = input;
  const seo = resolveSiteSeo(site);
  const address = site.contactAddress.trim() || location?.address?.trim() || '';
  return withoutEmpty({
    '@context': 'https://schema.org',
    '@type': lodgingType(seo.propertyKind),
    name: site.brandName.trim(),
    description: seo.description,
    url: toAbsoluteUrl('/', baseUrl),
    image: [toAbsoluteUrl(seo.imageUrl, baseUrl)].filter(Boolean),
    telephone: site.contactPhone.trim() || location?.contactPhone?.trim() || '',
    email: site.contactEmail.trim(),
    address: address
      ? { '@type': 'PostalAddress', streetAddress: address, addressCountry: 'VN' }
      : undefined,
    checkinTime: location?.defaultCheckInTime || '',
    checkoutTime: location?.defaultCheckOutTime || '',
  });
}

/** Một phòng: sức chứa và giá từ, lấy thẳng từ LOM. */
export function buildRoomJsonLd(input: {
  site: SiteConfig;
  space: MergedSpace;
  description: string;
  baseUrl: string;
}): JsonLd {
  const { site, space, description, baseUrl } = input;
  const prices = [space.nightlyRate, space.weekendRate].filter((n) => Number.isFinite(n) && n > 0);
  const fromPrice = prices.length > 0 ? Math.min(...prices) : 0;
  const seo = resolveSiteSeo(site);
  return withoutEmpty({
    '@context': 'https://schema.org',
    '@type': 'HotelRoom',
    name: space.displayName,
    description,
    url: toAbsoluteUrl(`/phong/${space.slug}`, baseUrl),
    image: space.galleryUrls.map((url) => toAbsoluteUrl(url, baseUrl)).filter(Boolean).slice(0, 5),
    occupancy:
      space.capacity > 0
        ? { '@type': 'QuantitativeValue', maxValue: space.capacity, unitCode: 'C62' }
        : undefined,
    amenityFeature: space.amenities
      .filter(Boolean)
      .slice(0, 20)
      .map((name) => ({ '@type': 'LocationFeatureSpecification', name, value: true })),
    containedInPlace: {
      '@type': lodgingType(seo.propertyKind),
      name: site.brandName.trim(),
      url: toAbsoluteUrl('/', baseUrl),
    },
    offers:
      fromPrice > 0
        ? {
            '@type': 'Offer',
            businessFunction: 'http://purl.org/goodrelations/v1#LeaseOut',
            priceSpecification: {
              '@type': 'UnitPriceSpecification',
              price: fromPrice,
              priceCurrency: space.currency || 'VND',
              unitCode: 'DAY',
            },
          }
        : undefined,
  });
}

/**
 * Chuyển dữ liệu có cấu trúc thành chữ để đặt trong thẻ script.
 * Thay dấu < để nội dung (tên phòng, mô tả) không đóng được thẻ script.
 */
export function serializeJsonLd(data: JsonLd): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
