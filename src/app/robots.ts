import type { MetadataRoute } from 'next';
import { getPublicSiteInfo } from '@/lib/site-url';

export const dynamic = 'force-dynamic';

/**
 * Luôn chặn trang quản trị, API và bản xem trước. Phần còn lại để mở, kể cả khi chưa có tên miền riêng:
 * lúc đó mọi trang tự gắn "không cho Google ghi nhớ" (xem site-url.ts), còn Zalo, Facebook vẫn đọc được ảnh chia sẻ.
 */
export default function robots(): MetadataRoute.Robots {
  const { baseUrl, indexable } = getPublicSiteInfo();
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/admin', '/api/', '/*?*preview='],
    },
    sitemap: indexable ? new URL('/sitemap.xml', baseUrl).toString() : undefined,
  };
}
