import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { RoomBookingPanel } from '@/components/RoomBookingPanel';
import { SafeMarkdown } from '@/components/SafeMarkdown';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { ThemeShell } from '@/components/ThemeShell';
import {
  resolveEffectiveFooterConfig,
  resolveEffectiveHeaderConfig,
} from '@/lib/chrome-config';
import { formatCurrency, formatWeekendDays, translateSpaceType } from '@/lib/format';
import { loadStorefrontData } from '@/lib/page-data';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { catalog } = await loadStorefrontData();
  const space = catalog.spaces.find((s) => s.slug === slug || s.id === slug);
  if (!space) return { title: 'Không tìm thấy phòng' };
  return {
    title: space.editorial?.seoTitle || `${space.displayName} — ${space.locationName}`,
    description:
      space.editorial?.seoDescription ||
      space.editorial?.subtitle ||
      space.description,
  };
}

export default async function RoomDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{
    checkIn?: string;
    checkOut?: string;
    guests?: string;
    voucher?: string;
    theme?: string;
  }>;
}) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const initialLoad = await loadStorefrontData({ themePreview: sp.theme });
  const foundSpace = initialLoad.catalog.spaces.find((s) => s.slug === slug || s.id === slug);

  // Bắt buộc: Nếu LOM không còn phòng này (đã xóa hoặc tắt public_bookable), trả 404 ngay.
  if (!foundSpace) {
    notFound();
  }

  const locationScoped = sp.theme
    ? initialLoad
    : await loadStorefrontData({ locationCode: foundSpace.locationCode });

  const space =
    locationScoped.catalog.spaces.find((s) => s.id === foundSpace.id) ?? foundSpace;
  const theme = sp.theme ? initialLoad.theme : locationScoped.theme;
  const locOverride = sp.theme
    ? null
    : locationScoped.cmsState.locationThemes[foundSpace.locationCode.toUpperCase()] ?? null;
  const headerConfig = resolveEffectiveHeaderConfig(initialLoad.cmsState.siteConfig, locOverride);
  const footerConfig = resolveEffectiveFooterConfig(
    initialLoad.cmsState.siteConfig,
    theme,
    locOverride,
  );
  const previewSuffix = initialLoad.previewThemeId
    ? `?theme=${encodeURIComponent(initialLoad.previewThemeId)}`
    : '';
  const extraImages = space.galleryUrls.slice(1, 3);
  const initialGuestsNum = sp.guests ? Number(sp.guests) : undefined;

  return (
    <ThemeShell
      theme={theme}
      sourceMode={initialLoad.catalog.sourceMode}
      lomUnavailable={initialLoad.lomUnavailable}
    >
      <SiteHeader
        siteConfig={initialLoad.cmsState.siteConfig}
        locations={initialLoad.catalog.locations}
        theme={theme}
        headerConfig={headerConfig}
        activePath="/phong"
        previewThemeId={initialLoad.previewThemeId}
        basePathForPreview={`/phong/${encodeURIComponent(space.slug)}`}
      />

      <main className="container">
        <div className="room-detail-layout">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <div>
              <div className="card-meta" style={{ marginBottom: '0.5rem' }}>
                <Link href={`/phong${previewSuffix}`}>Phòng nghỉ</Link>
                <span>/</span>
                <Link
                  href={`/co-so/${encodeURIComponent(space.locationCode.toLowerCase())}${previewSuffix}`}
                >
                  {space.locationName} ({space.locationCode})
                </Link>
                <span>/</span>
                <span>{space.code}</span>
              </div>
              <h1 className="section-title">{space.displayName}</h1>
              {space.editorial?.subtitle && (
                <p className="section-subtitle">{space.editorial.subtitle}</p>
              )}
            </div>

            <div className={`room-gallery ${extraImages.length > 0 ? 'has-multiple' : ''}`}>
              <div className="room-gallery-main">
                <img src={space.primaryImageUrl} alt={space.displayName} />
              </div>
              {extraImages.length > 0 && (
                <div className="room-gallery-thumbs">
                  {extraImages.map((imgUrl, idx) => (
                    <div key={`${imgUrl}-${idx}`} className="room-gallery-thumb">
                      <img src={imgUrl} alt={`${space.displayName} — ảnh ${idx + 2}`} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="search-panel" style={{ padding: '1.25rem' }}>
              <h2 className="card-title" style={{ marginBottom: '0.9rem' }}>
                Thông số & Chính sách giá chuẩn từ LOM
              </h2>
              <div className="readonly-spec-grid tabular-nums" style={{ marginBottom: 0, background: 'var(--theme-bg)', borderColor: 'var(--theme-border)' }}>
                <div>
                  <div className="price-sub">Loại không gian</div>
                  <strong>{translateSpaceType(space.type)} · {space.floorZone || space.code}</strong>
                </div>
                <div>
                  <div className="price-sub">Sức chứa tối đa</div>
                  <strong>{space.capacity} khách</strong>
                </div>
                <div>
                  <div className="price-sub">Số khách tiêu chuẩn</div>
                  <strong>{space.includedGuests} khách</strong>
                </div>
                <div>
                  <div className="price-sub">Phụ thu khách thêm</div>
                  <strong>
                    {space.extraGuestFee > 0
                      ? `${formatCurrency(space.extraGuestFee, space.currency)}/khách/đêm`
                      : 'Miễn phí'}
                  </strong>
                </div>
                <div>
                  <div className="price-sub">Giá ngày thường</div>
                  <strong>{formatCurrency(space.nightlyRate, space.currency)}/đêm</strong>
                </div>
                <div>
                  <div className="price-sub">Giá cuối tuần ({formatWeekendDays(space.weekendDays)})</div>
                  <strong>{formatCurrency(space.weekendRate, space.currency)}/đêm</strong>
                </div>
                <div>
                  <div className="price-sub">Phí vệ sinh</div>
                  <strong>
                    {space.cleaningFee > 0 ? formatCurrency(space.cleaningFee, space.currency) : 'Miễn phí'}
                  </strong>
                </div>
                <div>
                  <div className="price-sub">Giờ nhận / trả</div>
                  <strong>{space.defaultCheckInTime} / {space.defaultCheckOutTime}</strong>
                </div>
              </div>
            </div>

            <div>
              <h2 className="card-title" style={{ marginBottom: '0.65rem' }}>
                Giới thiệu chi tiết
              </h2>
              {space.editorial?.editorialMarkdown ? (
                <SafeMarkdown markdown={space.editorial.editorialMarkdown} />
              ) : (
                <p className="prose">{space.description}</p>
              )}
            </div>

            {(space.editorial?.highlights?.length || space.amenities.length > 0) && (
              <div>
                <h2 className="card-title" style={{ marginBottom: '0.65rem' }}>
                  Tiện nghi & Điểm nổi bật
                </h2>
                <div className="chip-list">
                  {[...(space.editorial?.highlights ?? []), ...space.amenities].map((item, idx) => (
                    <span key={`${item}-${idx}`} className="chip">
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <RoomBookingPanel
            space={space}
            initialCheckIn={sp.checkIn}
            initialCheckOut={sp.checkOut}
            initialGuests={
              initialGuestsNum && Number.isFinite(initialGuestsNum) ? initialGuestsNum : undefined
            }
            initialVoucher={sp.voucher}
          />
        </div>
      </main>

      <SiteFooter
        siteConfig={initialLoad.cmsState.siteConfig}
        locations={initialLoad.catalog.locations}
        footerConfig={footerConfig}
        footerStyle={theme.footerStyle}
        theme={theme}
        previewThemeId={initialLoad.previewThemeId}
      />
    </ThemeShell>
  );
}
