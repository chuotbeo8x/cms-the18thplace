import type { MetadataRoute } from 'next';
import { loadStorefrontData } from '@/lib/page-data';
import { getPublicSiteInfo } from '@/lib/site-url';

// Phòng lấy từ LOM theo từng lượt, nên bản đồ trang luôn dựng mới (phòng ẩn trên LOM tự rời khỏi đây).
export const dynamic = 'force-dynamic';

function latest(...values: (string | null | undefined)[]): Date | undefined {
  const times = values
    .map((value) => (value ? Date.parse(value) : NaN))
    .filter((time) => Number.isFinite(time));
  return times.length > 0 ? new Date(Math.max(...times)) : undefined;
}

/** Bản đồ trang cho Google: trang chủ, phòng, bài đã đăng, trang cơ sở. Không có bài nháp, trang quản trị. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { baseUrl, indexable } = getPublicSiteInfo();
  if (!indexable) return [];
  const { catalog, cmsState } = await loadStorefrontData();
  const url = (path: string) => new URL(path, baseUrl).toString();
  const site = cmsState.siteConfig;
  const posts = catalog.posts.filter((post) => post.status === 'published');

  return [
    { url: url('/'), lastModified: latest(site.updatedAt), changeFrequency: 'weekly', priority: 1 },
    {
      url: url('/phong'),
      lastModified: latest(...catalog.spaces.map((space) => space.updatedAt)),
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    ...catalog.spaces.map((space) => ({
      url: url(`/phong/${space.slug}`),
      lastModified: latest(space.updatedAt, space.editorial?.updatedAt),
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
    ...catalog.locations.map((loc) => ({
      url: url(`/co-so/${encodeURIComponent(loc.code.toLowerCase())}`),
      lastModified: latest(loc.updatedAt),
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    })),
    {
      url: url('/bai-viet'),
      lastModified: latest(...posts.map((post) => post.updatedAt)),
      changeFrequency: 'weekly',
      priority: 0.6,
    },
    ...posts.map((post) => ({
      url: url(`/bai-viet/${post.slug}`),
      lastModified: latest(post.updatedAt, post.publishedAt),
      changeFrequency: 'monthly' as const,
      priority: 0.5,
    })),
  ];
}
