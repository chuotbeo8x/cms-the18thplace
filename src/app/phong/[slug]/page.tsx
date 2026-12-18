import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { JsonLd } from '@/components/JsonLd';
import { RoomBookingPanel } from '@/components/RoomBookingPanel';
import { SafeMarkdown } from '@/components/SafeMarkdown';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import {
  cardTitleClass,
  chipClass,
  containerClass,
  coverImageClass,
  linkClass,
  metaClass,
  panelClass,
  proseClass,
  sectionLeadClass,
  sectionTitleClass,
} from '@/components/site-ui';
import { cx } from '@/lib/cx';
import { ThemeShell } from '@/components/ThemeShell';
import { sanitizeVideoEmbedUrl } from '@/lib/blocks/schema';
import {
  resolveEffectiveFooterConfig,
  resolveEffectiveHeaderConfig,
} from '@/lib/chrome-config';
import { formatCurrency, formatWeekendDays, todayIsoInTz, translateSpaceType } from '@/lib/format';
import { loadStorefrontData } from '@/lib/page-data';
import { buildPageMetadata } from '@/lib/page-metadata';
import { buildRoomJsonLd, clipText } from '@/lib/seo';
import { getPublicSiteInfo } from '@/lib/site-url';
import type { MergedSpace } from '@/lib/types';


const GALLERY_TILE = 'overflow-hidden rounded-xl border border-base-200 dark:border-base-800';

export const dynamic = 'force-dynamic';

/** Mô tả của phòng: ô mô tả Google, không có thì phụ đề, nội dung giới thiệu, rồi mô tả gốc. */
function roomDescription(space: MergedSpace): string {
  return (
    space.editorial?.seoDescription?.trim() ||
    space.editorial?.subtitle?.trim() ||
    clipText(space.editorial?.editorialMarkdown) ||
    clipText(space.description)
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { catalog, cmsState } = await loadStorefrontData();
  const space = catalog.spaces.find((s) => s.slug === slug || s.id === slug);
  if (!space) {
    const t = await getTranslations('storefront.seo');
    return { title: t('roomNotFound'), robots: { index: false, follow: false } };
  }
  return buildPageMetadata({
    site: cmsState.siteConfig,
    path: `/phong/${space.slug}`,
    title: space.editorial?.seoTitle?.trim() || space.displayName,
    description: roomDescription(space),
    imageUrl: space.hasOwnImages === false ? undefined : space.galleryUrls[0],
  });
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
  }>;
}) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const initialLoad = await loadStorefrontData();
  const foundSpace = initialLoad.catalog.spaces.find((s) => s.slug === slug || s.id === slug);

  // Bắt buộc: Nếu LOM không còn phòng này (đã xóa hoặc tắt public_bookable), trả 404 ngay.
  if (!foundSpace) {
    notFound();
  }

  const locationScoped = await loadStorefrontData({ locationCode: foundSpace.locationCode });

  const space =
    locationScoped.catalog.spaces.find((s) => s.id === foundSpace.id) ?? foundSpace;
  const theme = initialLoad.theme;
  const headerConfig = resolveEffectiveHeaderConfig(initialLoad.cmsState.siteConfig);
  const footerConfig = resolveEffectiveFooterConfig(initialLoad.cmsState.siteConfig);
  const extraImages = space.galleryUrls.slice(1, 3);
  const moreImages = space.galleryUrls.slice(3);
  const safeVideoUrl = space.editorial?.videoUrl ? sanitizeVideoEmbedUrl(space.editorial.videoUrl) : '';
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
      />

      <JsonLd
        data={buildRoomJsonLd({
          site: initialLoad.cmsState.siteConfig,
          space,
          description: roomDescription(space),
          baseUrl: getPublicSiteInfo().baseUrl,
        })}
      />

      <main className={containerClass()}>
        <div className="grid grid-cols-1 gap-8 pt-8 pb-14 lg:grid-cols-[minmax(0,1.35fr)_minmax(22rem,0.95fr)] lg:items-start">
          <div className="flex min-w-0 flex-col gap-6">
            <div>
              <div className={cx(metaClass, 'mb-2 flex flex-wrap items-center gap-1.5 text-xs')}>
                <Link href="/phong" className={linkClass}>
                  Phòng nghỉ
                </Link>
                <span aria-hidden="true">/</span>
                <Link
                  className={linkClass}
                  href={`/co-so/${encodeURIComponent(space.locationCode.toLowerCase())}`}
                >
                  {space.locationName} ({space.locationCode})
                </Link>
                <span aria-hidden="true">/</span>
                <span>{space.code}</span>
              </div>
              <h1 className={sectionTitleClass}>{space.displayName}</h1>
              {space.editorial?.subtitle && (
                <p className={sectionLeadClass}>{space.editorial.subtitle}</p>
              )}
            </div>

            <div className={cx('grid grid-cols-1 gap-3', extraImages.length > 0 && 'sm:grid-cols-[2fr_1fr]')}>
              <div className={cx(GALLERY_TILE, 'aspect-16/10')}>
                <img src={space.primaryImageUrl} alt={space.displayName} className={coverImageClass} />
              </div>
              {extraImages.length > 0 && (
                <div className="grid gap-3">
                  {extraImages.map((imgUrl, idx) => (
                    <div key={`${imgUrl}-${idx}`} className={cx(GALLERY_TILE, 'aspect-3/2')}>
                      <img src={imgUrl} alt={`${space.displayName} — ảnh ${idx + 2}`} className={coverImageClass} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {moreImages.length > 0 && (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-3">
                {moreImages.map((imgUrl, idx) => (
                  <div key={`${imgUrl}-more-${idx}`} className={cx(GALLERY_TILE, 'aspect-3/2')}>
                    <img src={imgUrl} alt={`${space.displayName} — ảnh ${idx + 4}`} className={coverImageClass} />
                  </div>
                ))}
              </div>
            )}

            <div className={cx(panelClass, 'p-5')}>
              <h2 className={cx(cardTitleClass, 'mb-3.5')}>
                Thông số & Chính sách giá
              </h2>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] gap-3 rounded-lg border border-base-200 bg-base-50 p-3.5 text-sm tabular-nums dark:border-base-800 dark:bg-base-950">
                <div>
                  <div className={cx(metaClass, 'text-xs')}>Loại không gian</div>
                  <strong>{translateSpaceType(space.type)} · {space.floorZone || space.code}</strong>
                </div>
                <div>
                  <div className={cx(metaClass, 'text-xs')}>Sức chứa tối đa</div>
                  <strong>{space.capacity} khách</strong>
                </div>
                <div>
                  <div className={cx(metaClass, 'text-xs')}>Số khách tiêu chuẩn</div>
                  <strong>{space.includedGuests} khách</strong>
                </div>
                <div>
                  <div className={cx(metaClass, 'text-xs')}>Phụ thu khách thêm</div>
                  <strong>
                    {space.extraGuestFee > 0
                      ? `${formatCurrency(space.extraGuestFee, space.currency)}/khách/đêm`
                      : 'Miễn phí'}
                  </strong>
                </div>
                <div>
                  <div className={cx(metaClass, 'text-xs')}>Giá ngày thường</div>
                  <strong>{formatCurrency(space.nightlyRate, space.currency)}/đêm</strong>
                </div>
                <div>
                  <div className={cx(metaClass, 'text-xs')}>Giá cuối tuần ({formatWeekendDays(space.weekendDays)})</div>
                  <strong>{formatCurrency(space.weekendRate, space.currency)}/đêm</strong>
                </div>
                <div>
                  <div className={cx(metaClass, 'text-xs')}>Phí vệ sinh</div>
                  <strong>
                    {space.cleaningFee > 0 ? formatCurrency(space.cleaningFee, space.currency) : 'Miễn phí'}
                  </strong>
                </div>
                <div>
                  <div className={cx(metaClass, 'text-xs')}>Giờ nhận / trả</div>
                  <strong>{space.defaultCheckInTime} / {space.defaultCheckOutTime}</strong>
                </div>
              </div>
            </div>

            <div>
              <h2 className={cx(cardTitleClass, 'mb-2.5')}>
                Giới thiệu chi tiết
              </h2>
              {space.editorial?.editorialMarkdown ? (
                <SafeMarkdown markdown={space.editorial.editorialMarkdown} />
              ) : (
                <p className={proseClass}>{space.description}</p>
              )}
            </div>

            {safeVideoUrl && (
              <div>
                <h2 className={cx(cardTitleClass, 'mb-2.5')}>
                  Video giới thiệu không gian
                </h2>
                <div className={cx(GALLERY_TILE, 'relative aspect-video bg-base-100 dark:bg-base-900')}>
                  <iframe
                    className="absolute inset-0 size-full border-0"
                    src={safeVideoUrl}
                    title={`Video giới thiệu ${space.displayName}`}
                    loading="lazy"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              </div>
            )}

            {(space.editorial?.highlights?.length || space.amenities.length > 0) && (
              <div>
                <h2 className={cx(cardTitleClass, 'mb-2.5')}>
                  Tiện nghi & Điểm nổi bật
                </h2>
                <div className="flex flex-wrap gap-2">
                  {[...(space.editorial?.highlights ?? []), ...space.amenities].map((item, idx) => (
                    <span key={`${item}-${idx}`} className={chipClass}>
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
            todayIso={todayIsoInTz(space.timezone || 'Asia/Ho_Chi_Minh')}
          />
        </div>
      </main>

      <SiteFooter
        siteConfig={initialLoad.cmsState.siteConfig}
        locations={initialLoad.catalog.locations}
        footerConfig={footerConfig}
        activePath="/phong"
      />
    </ThemeShell>
  );
}
