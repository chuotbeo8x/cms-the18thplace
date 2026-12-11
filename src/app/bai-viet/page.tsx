import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { ThemeShell } from '@/components/ThemeShell';
import {
  resolveEffectiveFooterConfig,
  resolveEffectiveHeaderConfig,
} from '@/lib/chrome-config';
import { loadStorefrontData } from '@/lib/page-data';
import { buildPageMetadata } from '@/lib/page-metadata';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const [{ cmsState }, t] = await Promise.all([loadStorefrontData(), getTranslations('storefront.seo.posts')]);
  const site = cmsState.siteConfig;
  return buildPageMetadata({
    site,
    path: '/bai-viet',
    title: t('title'),
    description: t('description', { brand: site.brandName }),
  });
}

export default async function ArticlesListPage() {
  const { catalog, cmsState, theme, lomUnavailable } =
    await loadStorefrontData();
  const headerConfig = resolveEffectiveHeaderConfig(cmsState.siteConfig);
  const footerConfig = resolveEffectiveFooterConfig(cmsState.siteConfig);

  return (
    <ThemeShell theme={theme} sourceMode={catalog.sourceMode} lomUnavailable={lomUnavailable}>
      <SiteHeader
        siteConfig={cmsState.siteConfig}
        locations={catalog.locations}
        theme={theme}
        headerConfig={headerConfig}
        activePath="/bai-viet"
      />

      <main className="section-block">
        <div className="container">
          <div className="section-header">
            <div>
              <span className="hero-eyebrow">CMS Nội dung & Điểm đến</span>
              <h1 className="section-title" style={{ marginTop: '0.35rem' }}>
                Bài viết giới thiệu & Cẩm nang lưu trú
              </h1>
              <p className="section-subtitle">
                Mỗi bài viết có thể gắn trực tiếp thẻ phòng LOM thực tế để khách đọc xong xem giá và đặt giữ chỗ ngay.
              </p>
            </div>
          </div>

          {catalog.posts.length === 0 ? (
            <div className="search-panel">
              Chưa có bài viết nào được xuất bản. Bạn có thể tạo bài mới trong trang Quản trị CMS.
            </div>
          ) : (
            <div className="cards-grid">
              {catalog.posts.map((post) => (
                <article key={post.id} className="editorial-card">
                  {post.coverImageUrl && (
                    <Link href={`/bai-viet/${encodeURIComponent(post.slug)}`} className="card-media">
                      <img src={post.coverImageUrl} alt={post.title} />
                      <span className="card-tag">{post.category}</span>
                    </Link>
                  )}
                  <div className="card-body">
                    <div className="card-meta">
                      <span>{post.category}</span>
                      {post.locationCode && (
                        <>
                          <span>•</span>
                          <span>Cơ sở {post.locationCode}</span>
                        </>
                      )}
                      {post.attachedSpaceIds.length > 0 && (
                        <>
                          <span>•</span>
                          <span>Gắn {post.attachedSpaceIds.length} phòng LOM</span>
                        </>
                      )}
                    </div>
                    <h2 className="card-title">
                      <Link href={`/bai-viet/${encodeURIComponent(post.slug)}`}>
                        {post.title}
                      </Link>
                    </h2>
                    <p className="card-excerpt">{post.excerpt}</p>
                    <Link
                      href={`/bai-viet/${encodeURIComponent(post.slug)}`}
                      className="btn btn-primary"
                      style={{ marginTop: 'auto', alignSelf: 'flex-start' }}
                    >
                      Đọc chi tiết
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </main>

      <SiteFooter
        siteConfig={cmsState.siteConfig}
        locations={catalog.locations}
        footerConfig={footerConfig}
      />
    </ThemeShell>
  );
}
