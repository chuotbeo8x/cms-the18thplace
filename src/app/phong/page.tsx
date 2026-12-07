import Link from 'next/link';
import { RoomCard } from '@/components/RoomCard';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { ThemeShell } from '@/components/ThemeShell';
import {
  resolveEffectiveFooterConfig,
  resolveEffectiveHeaderConfig,
} from '@/lib/chrome-config';
import { loadStorefrontData } from '@/lib/page-data';

export const dynamic = 'force-dynamic';

export default async function RoomsCatalogPage({
  searchParams,
}: {
  searchParams: Promise<{ location?: string; theme?: string }>;
}) {
  const sp = await searchParams;
  const activeLocFilter = sp.location?.trim().toUpperCase() || '';
  const { catalog, cmsState, theme, previewThemeId, lomUnavailable } =
    await loadStorefrontData({ themePreview: sp.theme });
  const headerConfig = resolveEffectiveHeaderConfig(cmsState.siteConfig);
  const footerConfig = resolveEffectiveFooterConfig(cmsState.siteConfig, theme);
  const themeSuffix = previewThemeId ? `&theme=${encodeURIComponent(previewThemeId)}` : '';
  const themeOnlySuffix = previewThemeId ? `?theme=${encodeURIComponent(previewThemeId)}` : '';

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
        previewThemeId={previewThemeId}
        basePathForPreview="/phong"
      />

      <main className="section-block">
        <div className="container">
          <div className="section-header">
            <div>
              <span className="hero-eyebrow">Danh mục tự sinh từ LOM</span>
              <h1 className="section-title" style={{ marginTop: '0.35rem' }}>
                Tất cả phòng đang mở bán trực tuyến
              </h1>
              <p className="section-subtitle">
                Mọi hạng phòng dưới đây đều được kéo trực tiếp từ hệ thống LOM. Trang quản trị CMS chỉ bổ sung bài viết giới thiệu & hình ảnh, không tự tạo phòng.
              </p>
            </div>
          </div>

          {catalog.locations.length > 1 && (
            <div className="theme-pills" style={{ marginBottom: '1.5rem' }} role="navigation" aria-label="Lọc theo cơ sở">
              <Link
                href={`/phong${themeOnlySuffix}`}
                className={`theme-pill ${!activeLocFilter ? 'is-active' : ''}`}
              >
                Tất cả cơ sở ({catalog.spaces.length})
              </Link>
              {catalog.locations.map((loc) => (
                <Link
                  key={loc.id}
                  href={`/phong?location=${encodeURIComponent(loc.code)}${themeSuffix}`}
                  className={`theme-pill ${activeLocFilter === loc.code.toUpperCase() ? 'is-active' : ''}`}
                >
                  {loc.name} ({loc.mergedSpaces.length})
                </Link>
              ))}
            </div>
          )}

          {filteredSpaces.length === 0 ? (
            <div className="search-panel">
              Không có phòng nào mở đặt trực tuyến phù hợp bộ lọc này trên LOM.
            </div>
          ) : (
            <div className="cards-grid is-rooms">
              {filteredSpaces.map((space) => (
                <RoomCard key={space.id} space={space} themeQuery={previewThemeId} />
              ))}
            </div>
          )}
        </div>
      </main>

      <SiteFooter
        siteConfig={cmsState.siteConfig}
        locations={catalog.locations}
        footerConfig={footerConfig}
        footerStyle={theme.footerStyle}
        theme={theme}
        previewThemeId={previewThemeId}
      />
    </ThemeShell>
  );
}
