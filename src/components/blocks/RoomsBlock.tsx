import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { RoomCard } from '@/components/RoomCard';
import { formatCurrency, translateSpaceType } from '@/lib/format';
import { boolProp, numProp, strProp, type BlockRenderProps } from './types';

export function RoomsBlock({
  block,
  catalog,
  siteConfig,
  locationScope,
  previewThemeId,
  isFirstOfType = true,
}: BlockRenderProps) {
  const { props, variant } = block;
  const themeSuffix = previewThemeId ? `?theme=${encodeURIComponent(previewThemeId)}` : '';

  const title = strProp(props, 'title', 'Hệ thống phòng & không gian lưu trú');
  const subtitle = strProp(props, 'subtitle');
  const filterCode = (strProp(props, 'locationCode') || locationScope?.code || '').toUpperCase();
  const columns = numProp(props, 'columns', 2) === 3 ? 3 : 2;
  const maxItems = Math.min(24, Math.max(1, numProp(props, 'maxItems', 6)));
  const showProperties = boolProp(props, 'showProperties', true) && variant === 'properties_and_grid';
  const showCta = boolProp(props, 'showCta', true);
  const customCtaLabel = strProp(props, 'ctaLabel');

  // LOM 1-way invariant: ONLY read real locations and spaces from catalog
  const filteredLocations = filterCode
    ? catalog.locations.filter((loc) => loc.code.toUpperCase() === filterCode)
    : catalog.locations;

  const filteredSpaces = filterCode
    ? catalog.spaces.filter((sp) => sp.locationCode.toUpperCase() === filterCode)
    : catalog.spaces;

  const visibleSpaces = filteredSpaces.slice(0, maxItems);
  const uniqueSpaceTypes = Array.from(
    new Set(filteredSpaces.map((s) => translateSpaceType(s.type))),
  );

  const ctaHref = filterCode
    ? `/phong?location=${encodeURIComponent(filterCode)}${previewThemeId ? `&theme=${encodeURIComponent(previewThemeId)}` : ''}`
    : `/phong${themeSuffix}`;
  const ctaText = customCtaLabel || `Xem tất cả phòng (${filteredSpaces.length})`;

  const spotlightSpace = variant === 'featured_spotlight' ? visibleSpaces[0] ?? null : null;
  const gridSpaces = variant === 'featured_spotlight' ? visibleSpaces.slice(1) : visibleSpaces;

  return (
    <section id={isFirstOfType ? 'phong-nghi' : undefined} className="editorial-rooms-section">
      <div className="container">
        <div className="section-header">
          <div>
            <h2 className="editorial-section-heading">{title}</h2>
            {subtitle && <p className="section-subtitle">{subtitle}</p>}
          </div>
          {showCta && (
            <Link href={ctaHref} className="btn btn-secondary">
              {ctaText}
            </Link>
          )}
        </div>

        {showProperties && filteredLocations.length > 0 && (
          <div className="editorial-properties-grid">
            {filteredLocations.map((loc, idx) => {
              const rates = loc.mergedSpaces
                .map((s) => s.nightlyRate)
                .filter((r) => Number.isFinite(r) && r > 0);
              const minRate = rates.length > 0 ? Math.min(...rates) : null;
              const currency = loc.mergedSpaces[0]?.currency ?? 'VND';
              const locCover =
                loc.coverImageUrl ||
                loc.mergedSpaces[0]?.primaryImageUrl ||
                siteConfig.heroImageUrl;

              return (
                <Link
                  key={loc.id}
                  href={`/co-so/${encodeURIComponent(loc.code.toLowerCase())}${themeSuffix}`}
                  className="editorial-property-card reveal-on-scroll"
                  data-delay={idx % 2 === 1 ? '120' : '0'}
                >
                  <div className="editorial-property-frame">
                    <div className="editorial-property-photo-reveal">
                      <img src={locCover} alt={loc.name} className="editorial-property-img" />
                    </div>
                    <div className="editorial-property-scrim" aria-hidden="true" />
                    <div className="editorial-property-band">
                      <div className="editorial-property-meta">
                        <div className="editorial-property-title-row">
                          <h3 className="editorial-property-title">{loc.name}</h3>
                          <span className="editorial-property-chip">{loc.code}</span>
                        </div>
                        <p className="editorial-property-desc">{loc.description || loc.address}</p>
                      </div>
                      {minRate !== null && (
                        <div className="editorial-property-price tabular-nums">
                          <span className="editorial-price-from">Từ</span>{' '}
                          {formatCurrency(minRate, currency)}
                          <sup>/đêm</sup>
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
          <div className="editorial-room-types-row" aria-label="Loại hình lưu trú đồng bộ từ LOM">
            <span>{siteConfig.tagline || 'Boutique Homestay & Hotel'}</span>
            {uniqueSpaceTypes.map((label) => (
              <span key={label}>{label}</span>
            ))}
            <span>{filteredSpaces.length} không gian mở đặt trực tuyến</span>
          </div>
        )}

        {spotlightSpace && (
          <article className="blk-room-spotlight">
            <Link
              href={`/phong/${encodeURIComponent(spotlightSpace.slug)}${themeSuffix}`}
              className="blk-room-spotlight-media"
            >
              <img src={spotlightSpace.primaryImageUrl} alt={spotlightSpace.displayName} />
              <span className="card-tag">
                Tiêu điểm · {spotlightSpace.locationCode} · {spotlightSpace.code}
              </span>
            </Link>
            <div className="blk-room-spotlight-body">
              <div className="card-meta">
                <span>{spotlightSpace.locationName}</span>
                <span>•</span>
                <span>{translateSpaceType(spotlightSpace.type)}</span>
                <span>•</span>
                <span className="tabular-nums">Tối đa {spotlightSpace.capacity} khách</span>
              </div>
              <h3 className="blk-room-spotlight-title">
                <Link href={`/phong/${encodeURIComponent(spotlightSpace.slug)}${themeSuffix}`}>
                  {spotlightSpace.displayName}
                </Link>
              </h3>
              <p className="card-excerpt">
                {spotlightSpace.editorial?.subtitle ||
                  spotlightSpace.description ||
                  'Không gian nghỉ dưỡng mở đặt trực tiếp theo bảng giá LOM.'}
              </p>
              <div className="chip-list">
                {(spotlightSpace.editorial?.highlights?.length
                  ? spotlightSpace.editorial.highlights
                  : spotlightSpace.amenities
                )
                  .slice(0, 4)
                  .map((item) => (
                    <span key={item} className="chip">
                      {item}
                    </span>
                  ))}
              </div>
              <div className="card-footer-price">
                <div>
                  <div className="price-figure tabular-nums">
                    {formatCurrency(spotlightSpace.nightlyRate, spotlightSpace.currency)}{' '}
                    <span className="price-sub" style={{ fontWeight: 400 }}>
                      / đêm
                    </span>
                  </div>
                  <div className="price-sub tabular-nums">
                    Cuối tuần: {formatCurrency(spotlightSpace.weekendRate, spotlightSpace.currency)} · Chuẩn{' '}
                    {spotlightSpace.includedGuests} khách
                  </div>
                </div>
                <Link
                  href={`/phong/${encodeURIComponent(spotlightSpace.slug)}${themeSuffix}`}
                  className="btn btn-primary"
                >
                  <span>Xem &amp; Đặt phòng</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </article>
        )}

        <div style={{ marginTop: showProperties || spotlightSpace ? '2.25rem' : '0.5rem' }}>
          {visibleSpaces.length === 0 ? (
            <div className="search-panel">
              Chưa có phòng nào đang mở bán trực tuyến trên LOM{filterCode ? ` tại cơ sở ${filterCode}` : ''}.
            </div>
          ) : gridSpaces.length > 0 ? (
            <div className={`cards-grid blk-rooms-grid is-cols-${columns}`}>
              {gridSpaces.map((space) => (
                <RoomCard key={space.id} space={space} themeQuery={previewThemeId} />
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
