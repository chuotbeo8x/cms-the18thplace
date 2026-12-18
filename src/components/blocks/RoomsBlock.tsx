import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { RoomCard, RoomChips, RoomMeta, RoomPriceFooter, roomSummary } from '@/components/RoomCard';
import { SectionHeading } from '@/components/SiteSection';
import {
  blockFrame,
  buttonClass,
  cardClass,
  cardGridClass,
  coverImageClass,
  imageTagClass,
  mutedClass,
  panelClass,
  revealClass,
  zoomOnHoverClass,
} from '@/components/site-ui';
import { cx } from '@/lib/cx';
import { formatCurrency, translateSpaceType } from '@/lib/format';
import { boolProp, numProp, strProp, type BlockRenderProps } from './types';

export function RoomsBlock({ block, theme, catalog, siteConfig, locationScope, isFirstOfType = true }: BlockRenderProps) {
  const { props, variant } = block;
  const frame = blockFrame(block, theme);

  const title = strProp(props, 'title', 'Hệ thống phòng & không gian lưu trú');
  const subtitle = strProp(props, 'subtitle');
  const filterCode = (strProp(props, 'locationCode') || locationScope?.code || '').toUpperCase();
  const columns = numProp(props, 'columns', 2) === 3 ? 3 : 2;
  const maxItems = Math.min(24, Math.max(1, numProp(props, 'maxItems', 6)));
  const showProperties = boolProp(props, 'showProperties', true) && variant === 'properties_and_grid';
  const showCta = boolProp(props, 'showCta', true);
  const customCtaLabel = strProp(props, 'ctaLabel');

  // Chỉ đọc cơ sở và phòng thật từ danh mục LOM.
  const filteredLocations = filterCode
    ? catalog.locations.filter((loc) => loc.code.toUpperCase() === filterCode)
    : catalog.locations;

  const filteredSpaces = filterCode
    ? catalog.spaces.filter((sp) => sp.locationCode.toUpperCase() === filterCode)
    : catalog.spaces;

  const visibleSpaces = filteredSpaces.slice(0, maxItems);
  const uniqueSpaceTypes = Array.from(new Set(filteredSpaces.map((s) => translateSpaceType(s.type))));

  const ctaHref = filterCode ? `/phong?location=${encodeURIComponent(filterCode)}` : `/phong`;
  const ctaText = customCtaLabel || `Xem tất cả phòng (${filteredSpaces.length})`;

  const spotlightSpace = variant === 'featured_spotlight' ? (visibleSpaces[0] ?? null) : null;
  const gridSpaces = variant === 'featured_spotlight' ? visibleSpaces.slice(1) : visibleSpaces;

  return (
    <section id={isFirstOfType ? 'phong-nghi' : undefined} className={frame.section}>
      <div className={frame.container}>
        <SectionHeading
          title={title}
          subtitle={subtitle}
          action={
            showCta ? (
              <Link href={ctaHref} className={buttonClass('secondary')}>
                {ctaText}
              </Link>
            ) : null
          }
        />

        {showProperties && filteredLocations.length > 0 && (
          <div className="grid gap-6 md:grid-cols-2 md:gap-9">
            {filteredLocations.map((loc) => {
              const rates = loc.mergedSpaces.map((s) => s.nightlyRate).filter((r) => Number.isFinite(r) && r > 0);
              const minRate = rates.length > 0 ? Math.min(...rates) : null;
              const currency = loc.mergedSpaces[0]?.currency ?? 'VND';
              const locCover = loc.coverImageUrl || loc.mergedSpaces[0]?.primaryImageUrl || siteConfig.heroImageUrl;

              return (
                <Link
                  key={loc.id}
                  href={`/co-so/${encodeURIComponent(loc.code.toLowerCase())}`}
                  className={cx('group block border-b border-base-200 pb-4 dark:border-base-800', revealClass)}
                  data-reveal
                >
                  <div className="relative h-80 w-full overflow-hidden rounded-2xl bg-stone-800 md:h-[27rem] dark:ring-1 dark:ring-base-800">
                    <img src={locCover} alt={loc.name} className={cx(coverImageClass, zoomOnHoverClass)} />
                    <div
                      className="pointer-events-none absolute inset-0 bg-linear-to-b from-black/10 via-black/20 to-black/70"
                      aria-hidden="true"
                    />
                    <div className="absolute inset-x-0 bottom-0 flex min-h-28 flex-col justify-end gap-3 p-5 sm:flex-row sm:items-end sm:justify-between sm:px-7">
                      <div className="max-w-md">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <h3 className="font-heading text-2xl leading-tight text-white sm:text-3xl">{loc.name}</h3>
                          <span className="rounded bg-brand-800 px-2.5 py-1 text-xs leading-none text-brand-50">
                            {loc.code}
                          </span>
                        </div>
                        <p className="mt-2 line-clamp-2 text-sm text-white/85">{loc.description || loc.address}</p>
                      </div>
                      {minRate !== null && (
                        <div className="flex-none text-sm font-medium whitespace-nowrap text-white tabular-nums sm:text-right">
                          <span className="font-normal opacity-80">Từ</span> {formatCurrency(minRate, currency)}
                          <sup className="ml-0.5 text-[0.68rem] opacity-90">/đêm</sup>
                        </div>
                      )}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        {variant === 'properties_and_grid' && uniqueSpaceTypes.length > 0 && (
          <div
            className={cx('mt-5 flex flex-wrap items-center justify-between gap-x-5 gap-y-3 text-sm', mutedClass)}
            aria-label="Loại hình lưu trú đồng bộ từ LOM"
          >
            <span>{siteConfig.tagline || 'Boutique Homestay & Hotel'}</span>
            {uniqueSpaceTypes.map((label) => (
              <span key={label}>{label}</span>
            ))}
            <span>{filteredSpaces.length} không gian mở đặt trực tuyến</span>
          </div>
        )}

        {spotlightSpace && (
          <article className={cx(cardClass, 'group grid shadow-sm md:grid-cols-[1.15fr_1fr]')}>
            <Link
              href={`/phong/${encodeURIComponent(spotlightSpace.slug)}`}
              className="relative min-h-72 overflow-hidden bg-base-100 dark:bg-base-800"
            >
              <img
                src={spotlightSpace.primaryImageUrl}
                alt={spotlightSpace.displayName}
                className={cx('absolute inset-0', coverImageClass, zoomOnHoverClass)}
              />
              <span className={cx(imageTagClass, 'absolute top-3.5 left-3.5')}>
                Tiêu điểm · {spotlightSpace.locationCode} · {spotlightSpace.code}
              </span>
            </Link>
            <div className="flex flex-col gap-3.5 p-7 sm:px-8">
              <RoomMeta space={spotlightSpace} />
              <h3 className="font-heading text-2xl leading-tight text-base-900 sm:text-3xl dark:text-base-50">
                <Link href={`/phong/${encodeURIComponent(spotlightSpace.slug)}`}>{spotlightSpace.displayName}</Link>
              </h3>
              <p className={cx('text-sm', mutedClass)}>{roomSummary(spotlightSpace)}</p>
              <RoomChips space={spotlightSpace} limit={4} />
              <RoomPriceFooter
                space={spotlightSpace}
                ctaLabel={
                  <>
                    <span>Xem &amp; Đặt phòng</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </>
                }
              />
            </div>
          </article>
        )}

        <div className={showProperties || spotlightSpace ? 'mt-9' : 'mt-2'}>
          {visibleSpaces.length === 0 ? (
            <div className={panelClass}>
              Chưa có phòng nào đang mở bán trực tuyến trên LOM{filterCode ? ` tại cơ sở ${filterCode}` : ''}.
            </div>
          ) : gridSpaces.length > 0 ? (
            <div className={cardGridClass(columns)}>
              {gridSpaces.map((space) => (
                <RoomCard key={space.id} space={space} />
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
