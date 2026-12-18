import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { RoomCard } from '@/components/RoomCard';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { SectionHeading } from '@/components/SiteSection';
import {
  buttonClass,
  cardGridClass,
  containerClass,
  filterPillClass,
  filterRowClass,
  panelClass,
  sectionPadClass,
} from '@/components/site-ui';
import { cx } from '@/lib/cx';
import { ThemeShell } from '@/components/ThemeShell';
import {
  resolveEffectiveFooterConfig,
  resolveEffectiveHeaderConfig,
} from '@/lib/chrome-config';
import { loadStorefrontData } from '@/lib/page-data';
import { buildPageMetadata } from '@/lib/page-metadata';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const [{ cmsState }, t] = await Promise.all([loadStorefrontData(), getTranslations('storefront.seo.rooms')]);
  const site = cmsState.siteConfig;
  return buildPageMetadata({
    site,
    path: '/phong',
    title: t('title'),
    description: t('description', { brand: site.brandName }),
  });
}

export default async function RoomsCatalogPage({
  searchParams,
}: {
  searchParams: Promise<{ location?: string }>;
}) {
  const sp = await searchParams;
  const activeLocFilter = sp.location?.trim().toUpperCase() || '';
  const { catalog, cmsState, theme, lomUnavailable } =
    await loadStorefrontData();
  const headerConfig = resolveEffectiveHeaderConfig(cmsState.siteConfig);
  const footerConfig = resolveEffectiveFooterConfig(cmsState.siteConfig);

  const filteredSpaces = activeLocFilter
    ? catalog.spaces.filter((s) => s.locationCode.toUpperCase() === activeLocFilter)
    : catalog.spaces;

  return (
    <ThemeShell theme={theme} sourceMode={catalog.sourceMode} lomUnavailable={lomUnavailable}>
      <SiteHeader
        siteConfig={cmsState.siteConfig}
        locations={catalog.locations}
        theme={theme}
        headerConfig={headerConfig}
        activePath="/phong"
      />

      <main className={sectionPadClass(theme.density, 'lg')}>
        <div className={containerClass()}>
          <SectionHeading
            as="h1"
            eyebrow="Danh mục phòng nghỉ"
            title="Tất cả phòng đang mở đặt trực tuyến"
            subtitle="Khám phá hạng phòng phù hợp và kiểm tra giá cùng lịch trống cập nhật theo ngày lưu trú của bạn."
          />

          {catalog.locations.length > 1 && (
            <div className={filterRowClass} role="navigation" aria-label="Lọc theo cơ sở">
              <Link
                href={`/phong`}
                className={filterPillClass(!activeLocFilter)}
              >
                Tất cả cơ sở ({catalog.spaces.length})
              </Link>
              {catalog.locations.map((loc) => (
                <Link
                  key={loc.id}
                  href={`/phong?location=${encodeURIComponent(loc.code)}`}
                  className={filterPillClass(activeLocFilter === loc.code.toUpperCase())}
                >
                  {loc.name} ({loc.mergedSpaces.length})
                </Link>
              ))}
            </div>
          )}

          {filteredSpaces.length === 0 ? (
            <div className={cx(panelClass, 'flex flex-col items-start gap-3.5')}>
              <p>Hiện chưa có phòng nào phù hợp với bộ lọc này.</p>
              {activeLocFilter && (
                <Link href="/phong" className={buttonClass('secondary')}>
                  Xem tất cả phòng
                </Link>
              )}
            </div>
          ) : (
            <div className={cardGridClass(3)}>
              {filteredSpaces.map((space) => (
                <RoomCard key={space.id} space={space} />
              ))}
            </div>
          )}
        </div>
      </main>

      <SiteFooter
        siteConfig={cmsState.siteConfig}
        locations={catalog.locations}
        footerConfig={footerConfig}
        activePath="/phong"
      />
    </ThemeShell>
  );
}
