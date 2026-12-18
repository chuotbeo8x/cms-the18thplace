import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { ArticleCard } from '@/components/ArticleCard';
import { SectionHeading } from '@/components/SiteSection';
import { cardGridClass, containerClass, panelClass, sectionPadClass } from '@/components/site-ui';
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

      <main className={sectionPadClass(theme.density, 'lg')}>
        <div className={containerClass()}>
          <SectionHeading
            as="h1"
            eyebrow="Tạp chí & Điểm đến"
            title="Bài viết giới thiệu & Cẩm nang lưu trú"
            subtitle="Gợi ý trải nghiệm địa phương, câu chuyện không gian và các hạng phòng phù hợp cho kỳ nghỉ của bạn."
          />

          {catalog.posts.length === 0 ? (
            <div className={panelClass}>Chưa có bài viết nào được xuất bản.</div>
          ) : (
            <div className={cardGridClass(3)}>
              {catalog.posts.map((post) => (
                <ArticleCard key={post.id} post={post} headingAs="h2" fallbackMeta={cmsState.siteConfig.brandName} />
              ))}
            </div>
          )}
        </div>
      </main>

      <SiteFooter
        siteConfig={cmsState.siteConfig}
        locations={catalog.locations}
        footerConfig={footerConfig}
        activePath="/bai-viet"
      />
    </ThemeShell>
  );
}
