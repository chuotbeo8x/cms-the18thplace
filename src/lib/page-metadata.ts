/**
 * Tiêu đề, mô tả, ảnh chia sẻ cho mọi trang công khai: một cách làm dùng chung.
 * Trang nào cũng gọi `buildPageMetadata`, không tự dựng openGraph riêng.
 */
import type { Metadata } from 'next';
import { resolveSiteSeo } from './seo';
import { getPublicSiteInfo } from './site-url';
import type { SiteConfig } from './types';

const OG_LOCALE = 'vi_VN';

/** Phần chung của cả web, đặt ở layout gốc. */
export function buildRootMetadata(site: SiteConfig): Metadata {
  const info = getPublicSiteInfo();
  const seo = resolveSiteSeo(site);
  const brand = site.brandName.trim();
  return {
    metadataBase: new URL(info.baseUrl),
    title: { default: seo.title, template: `%s | ${brand}` },
    description: seo.description,
    applicationName: brand,
    robots: info.indexable ? undefined : { index: false, follow: false },
    verification: seo.googleVerification ? { google: seo.googleVerification } : undefined,
    openGraph: {
      type: 'website',
      siteName: brand,
      locale: OG_LOCALE,
      title: seo.title,
      description: seo.description,
      images: seo.imageUrl ? [{ url: seo.imageUrl }] : undefined,
    },
    twitter: { card: 'summary_large_image' },
  };
}

/**
 * Một trang cụ thể. `title` không có tên web: layout gốc tự thêm "| Tên web".
 * Không có ảnh riêng thì dùng ảnh chia sẻ chung của web.
 */
export function buildPageMetadata(input: {
  site: SiteConfig;
  path: string;
  title?: string;
  /** Tiêu đề đầy đủ, không thêm tên web (trang chủ). */
  absoluteTitle?: string;
  description?: string;
  imageUrl?: string;
  type?: 'website' | 'article';
  publishedTime?: string | null;
  /** Bản xem trước, bản nháp: không cho Google ghi nhớ. */
  noIndex?: boolean;
}): Metadata {
  const seo = resolveSiteSeo(input.site);
  const brand = input.site.brandName.trim();
  const description = input.description?.trim() || seo.description;
  const image = input.imageUrl || seo.imageUrl;
  const trimmedTitle = input.title?.trim();
  const brandSuffix = `| ${brand}`;
  const hasBrandSuffix = Boolean(
    trimmedTitle && brand && trimmedTitle.toLowerCase().endsWith(brandSuffix.toLowerCase()),
  );
  const shareTitle =
    input.absoluteTitle ??
    (trimmedTitle ? (hasBrandSuffix ? trimmedTitle : `${trimmedTitle} | ${brand}`) : seo.title);
  const resolvedTitle = input.absoluteTitle
    ? { absolute: input.absoluteTitle }
    : hasBrandSuffix && trimmedTitle
      ? { absolute: trimmedTitle }
      : trimmedTitle;
  return {
    title: resolvedTitle,
    description,
    alternates: { canonical: input.path },
    robots: input.noIndex ? { index: false, follow: false } : undefined,
    openGraph: {
      type: input.type ?? 'website',
      siteName: brand,
      locale: OG_LOCALE,
      url: input.path,
      title: shareTitle,
      description,
      images: image ? [{ url: image }] : undefined,
      ...(input.type === 'article' && input.publishedTime ? { publishedTime: input.publishedTime } : {}),
    },
    twitter: { card: 'summary_large_image', title: shareTitle, description },
  };
}
