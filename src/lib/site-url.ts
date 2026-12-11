/**
 * Địa chỉ web và việc có mở cho Google hay không. Chỉ chạy trên máy chủ (đọc biến môi trường).
 *
 * - SITE_URL: địa chỉ chính của web, ví dụ https://the18thplace.vn. Chỉ điền khi đã gắn tên miền riêng.
 * - Chưa có SITE_URL, hoặc đang là bản xem trước của Vercel: mọi trang gắn "không cho Google ghi nhớ",
 *   để Google không ghi nhớ địa chỉ tạm .vercel.app rồi phải chuyển sau này.
 * - Link chia sẻ qua Zalo, Facebook vẫn có ảnh và mô tả trong mọi trường hợp.
 */

export interface PublicSiteInfo {
  /** Địa chỉ dùng để tạo link đầy đủ (ảnh chia sẻ, bản đồ trang). Luôn có. */
  baseUrl: string;
  /** Địa chỉ chính lấy từ SITE_URL; null khi chưa gắn tên miền riêng. */
  siteUrl: string | null;
  /** Có cho Google tìm và ghi nhớ trang không. */
  indexable: boolean;
}

type Env = Record<string, string | undefined>;

function toOrigin(raw: string | undefined, assumeHttps = false): string | null {
  const value = raw?.trim();
  if (!value) return null;
  const withProtocol = /^https?:\/\//i.test(value) ? value : assumeHttps ? `https://${value}` : '';
  if (!withProtocol) return null;
  try {
    const url = new URL(withProtocol);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function getPublicSiteInfo(env: Env = process.env): PublicSiteInfo {
  const siteUrl = toOrigin(env.SITE_URL, true);
  const isVercelPreview = env.VERCEL_ENV === 'preview' || env.VERCEL_ENV === 'development';
  const deploymentUrl = toOrigin(env.VERCEL_URL, true);
  const productionUrl = toOrigin(env.VERCEL_PROJECT_PRODUCTION_URL, true);
  // Bản xem trước dùng địa chỉ của chính nó, để ảnh chia sẻ khớp với bản đang xem.
  const baseUrl = isVercelPreview
    ? (deploymentUrl ?? siteUrl ?? productionUrl ?? 'http://localhost:3000')
    : (siteUrl ?? productionUrl ?? deploymentUrl ?? 'http://localhost:3000');
  return {
    baseUrl,
    siteUrl,
    indexable: Boolean(siteUrl) && !isVercelPreview,
  };
}
