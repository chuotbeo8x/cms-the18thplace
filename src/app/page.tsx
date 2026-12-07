import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { AvailabilitySearchWidget } from '@/components/AvailabilitySearchWidget';
import { RoomCard } from '@/components/RoomCard';
import { SafeMarkdown } from '@/components/SafeMarkdown';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { ThemeShell } from '@/components/ThemeShell';
import { formatCurrency, formatIsoDateVi, formatWeekendDays, translateSpaceType } from '@/lib/format';
import { loadStorefrontData } from '@/lib/page-data';

export const dynamic = 'force-dynamic';

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ theme?: string }>;
}) {
  const sp = await searchParams;
  const { catalog, cmsState, theme, previewThemeId, lomUnavailable } =
    await loadStorefrontData({ themePreview: sp.theme });
  const { siteConfig } = cmsState;
  const themeSuffix = previewThemeId ? `?theme=${encodeURIComponent(previewThemeId)}` : '';

  const enabledSections = siteConfig.sections.filter((sec) => sec.enabled);
  const heroIsFirst = enabledSections[0]?.id === 'hero';
  const useOverlayHeader = heroIsFirst && theme.headerStyle === 'overlay';

  const activeRules = catalog.locations.flatMap((loc) =>
    loc.activeRateRules.map((rule) => ({
      ...rule,
      locationName: loc.name,
      locationCode: loc.code,
      coverImageUrl: loc.coverImageUrl || siteConfig.heroImageUrl,
    })),
  );

  const uniqueSpaceTypes = Array.from(
    new Set(catalog.spaces.map((s) => translateSpaceType(s.type))),
  );

  const storyPhoto =
    catalog.locations[1]?.coverImageUrl ||
    catalog.spaces[1]?.primaryImageUrl ||
    catalog.locations[0]?.coverImageUrl ||
    siteConfig.heroImageUrl ||
    '/images/room-garden.jpg';

  const bannerPhoto =
    catalog.locations[0]?.coverImageUrl ||
    siteConfig.heroImageUrl ||
    '/images/hero-courtyard.jpg';

  return (
    <ThemeShell theme={theme} sourceMode={catalog.sourceMode} lomUnavailable={lomUnavailable}>
      {!useOverlayHeader && (
        <SiteHeader
          siteConfig={siteConfig}
          locations={catalog.locations}
          theme={theme}
          activePath="/"
          previewThemeId={previewThemeId}
          basePathForPreview="/"
          variant="solid"
        />
      )}

      <main>
        {enabledSections.map((sec, secIndex) => {
          if (sec.id === 'hero') {
            return (
              <section key="hero" className="editorial-hero" aria-label={`Giới thiệu ${siteConfig.brandName}`}>
                <img
                  src={siteConfig.heroImageUrl}
                  alt={siteConfig.brandName}
                  className="editorial-hero-bg"
                />
                <div className="editorial-hero-scrim" aria-hidden="true" />

                {useOverlayHeader && (
                  <SiteHeader
                    siteConfig={siteConfig}
                    locations={catalog.locations}
                    theme={theme}
                    activePath="/"
                    previewThemeId={previewThemeId}
                    basePathForPreview="/"
                    variant="overlay"
                  />
                )}

                <div className="container editorial-hero-content-wrap">
                  <div className="editorial-hero-copy">
                    {siteConfig.heroBadge && (
                      <span className="editorial-hero-badge">{siteConfig.heroBadge}</span>
                    )}
                    <span className="mask-line">
                      <h1 className="editorial-hero-headline">{siteConfig.heroTitle}</h1>
                    </span>
                    {siteConfig.heroSubtitle && (
                      <p className="editorial-hero-subline">{siteConfig.heroSubtitle}</p>
                    )}
                    <div className="editorial-hero-cta-wrap">
                      <a href="#tim-phong" className="editorial-btn-moss">
                        <span>Kiểm tra phòng trống &amp; giá</span>
                        <ArrowRight size={14} aria-hidden="true" className="btn-arrow" />
                      </a>
                      <Link href={`/phong${themeSuffix}`} className="editorial-btn-hero-ghost">
                        Xem {catalog.spaces.length} phòng đang mở
                      </Link>
                    </div>
                  </div>
                </div>
              </section>
            );
          }

          if (sec.id === 'booking_bar') {
            const overlapsHero = secIndex > 0 && enabledSections[secIndex - 1]?.id === 'hero';
            return (
              <section
                key="booking_bar"
                id="tim-phong"
                className={overlapsHero ? 'editorial-booking-section' : 'section-block'}
                aria-label="Tìm phòng trống và báo giá trực tiếp"
              >
                <div className="container">
                  {!overlapsHero && (
                    <div className="section-header">
                      <div>
                        <h2 className="editorial-section-heading">
                          {sec.title || 'Tìm phòng trống & nhận báo giá chuẩn'}
                        </h2>
                        {sec.subtitle && <p className="section-subtitle">{sec.subtitle}</p>}
                      </div>
                    </div>
                  )}
                  <AvailabilitySearchWidget
                    locations={catalog.locations}
                    spaces={catalog.spaces}
                    previewThemeId={previewThemeId}
                    floating={overlapsHero}
                  />
                </div>
              </section>
            );
          }

          if (sec.id === 'rooms') {
            return (
              <section key="rooms" id="phong-nghi" className="editorial-rooms-section">
                <div className="container">
                  <div className="section-header">
                    <div>
                      <h2 className="editorial-section-heading">
                        {sec.title || 'Hệ thống phòng & không gian lưu trú'}
                      </h2>
                      {sec.subtitle && <p className="section-subtitle">{sec.subtitle}</p>}
                    </div>
                    <Link href={`/phong${themeSuffix}`} className="btn btn-secondary">
                      Xem tất cả phòng ({catalog.spaces.length})
                    </Link>
                  </div>

                  {/* Khối giới thiệu cơ sở (tự sinh từ LOM) theo phong cách ảnh editorial khổ lớn */}
                  {catalog.locations.length > 0 && (
                    <div className="editorial-properties-grid">
                      {catalog.locations.map((loc, idx) => {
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
                                <img
                                  src={locCover}
                                  alt={loc.name}
                                  className="editorial-property-img"
                                />
                              </div>
                              <div className="editorial-property-scrim" aria-hidden="true" />
                              <div className="editorial-property-band">
                                <div className="editorial-property-meta">
                                  <div className="editorial-property-title-row">
                                    <h3 className="editorial-property-title">{loc.name}</h3>
                                    <span className="editorial-property-chip">{loc.code}</span>
                                  </div>
                                  <p className="editorial-property-desc">
                                    {loc.description || loc.address}
                                  </p>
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

                  {uniqueSpaceTypes.length > 0 && (
                    <div className="editorial-room-types-row" aria-label="Loại hình lưu trú đồng bộ từ LOM">
                      <span>{siteConfig.tagline || 'Boutique Homestay & Hotel'}</span>
                      {uniqueSpaceTypes.map((label) => (
                        <span key={label}>{label}</span>
                      ))}
                      <span>{catalog.spaces.length} không gian mở đặt trực tuyến</span>
                    </div>
                  )}

                  {/* Danh sách phòng thật đồng bộ 1 chiều từ LOM */}
                  <div style={{ marginTop: '2.5rem' }}>
                    {catalog.spaces.length === 0 ? (
                      <div className="search-panel">
                        Chưa có phòng nào đang mở bán trực tuyến trên LOM.
                      </div>
                    ) : (
                      <div className="cards-grid is-rooms">
                        {catalog.spaces.slice(0, 6).map((space) => (
                          <RoomCard key={space.id} space={space} themeQuery={previewThemeId} />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </section>
            );
          }

          if (sec.id === 'promotions' && activeRules.length > 0) {
            return (
              <section key="promotions" className="editorial-promo-section">
                <div className="container">
                  <h2 className="editorial-section-heading">
                    {sec.title || 'Chính sách ưu đãi & Đợt Lễ đang áp dụng'}
                  </h2>
                  {sec.subtitle && <p className="section-subtitle">{sec.subtitle}</p>}

                  <div className="editorial-promo-grid">
                    {activeRules.slice(0, 6).map((rule, idx) => (
                      <Link
                        key={rule.id}
                        href={`/co-so/${encodeURIComponent(rule.locationCode.toLowerCase())}${themeSuffix}`}
                        className="editorial-promo-card reveal-on-scroll"
                        data-delay={idx % 3 === 1 ? '90' : idx % 3 === 2 ? '180' : '0'}
                      >
                        <div className="editorial-promo-tags">
                          <span className="editorial-promo-tag">{rule.locationCode}</span>
                          <span className="editorial-promo-badge">
                            {rule.ruleType === 'holiday'
                              ? 'Đợt Lễ / Cao điểm'
                              : rule.ruleType === 'promotion'
                                ? 'Khuyến mãi'
                                : 'Điều chỉnh lịch'}
                          </span>
                        </div>

                        <h3 className="editorial-promo-title">{rule.name}</h3>

                        <div className="editorial-promo-photo-wrap">
                          <img
                            src={rule.coverImageUrl}
                            alt={rule.name}
                            className="editorial-promo-img"
                          />
                        </div>

                        <div className="editorial-promo-foot tabular-nums">
                          <div className="editorial-promo-value">
                            {rule.adjustmentType === 'percent'
                              ? `${rule.adjustmentValue > 0 ? '+' : ''}${rule.adjustmentValue}% giá phòng`
                              : rule.adjustmentType === 'fixed_delta'
                                ? `${rule.adjustmentValue > 0 ? '+' : ''}${rule.adjustmentValue.toLocaleString('vi-VN')} ₫/đêm`
                                : `Đồng giá ${rule.adjustmentValue.toLocaleString('vi-VN')} ₫/đêm`}
                          </div>
                          <div>
                            {rule.locationName} · {formatIsoDateVi(rule.startDate)} – {formatIsoDateVi(rule.endDate)}
                            {rule.minNights > 1 ? ` · Tối thiểu ${rule.minNights} đêm` : ''}
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              </section>
            );
          }

          if (sec.id === 'story') {
            return (
              <section key="story" id="co-so" className="editorial-story-section">
                <div className="container">
                  <div className="editorial-story-grid">
                    <div className="editorial-story-copy">
                      <h2 className="editorial-story-heading">{siteConfig.storyTitle}</h2>
                      <div className="editorial-story-body">
                        <SafeMarkdown markdown={siteConfig.storyMarkdown} />
                      </div>

                      {catalog.locations.length > 0 && (
                        <div className="editorial-story-locations">
                          {catalog.locations.map((loc) => (
                            <Link
                              key={loc.id}
                              href={`/co-so/${encodeURIComponent(loc.code.toLowerCase())}${themeSuffix}`}
                              className="editorial-story-loc-item"
                            >
                              <span className="editorial-story-chip">{loc.code}</span>
                              <div className="editorial-story-loc-text tabular-nums">
                                <div className="editorial-story-loc-name">{loc.name}</div>
                                <div>
                                  Nhận phòng {loc.defaultCheckInTime} – Trả phòng {loc.defaultCheckOutTime} · Cuối tuần:{' '}
                                  {formatWeekendDays(loc.weekendDays)}
                                </div>
                              </div>
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="editorial-story-photo-frame" id="storyParallaxFrame">
                      <img
                        src={storyPhoto}
                        alt={siteConfig.storyTitle}
                        className="editorial-story-img"
                        id="storyParallaxImg"
                      />
                    </div>
                  </div>
                </div>
              </section>
            );
          }

          if (sec.id === 'articles' && catalog.posts.length > 0) {
            return (
              <section key="articles" id="tap-chi" className="editorial-journal-section">
                <div className="container">
                  <div className="section-header">
                    <div>
                      <h2 className="editorial-section-heading">
                        {sec.title || 'Tạp chí điểm đến & trải nghiệm'}
                      </h2>
                      {sec.subtitle && <p className="section-subtitle">{sec.subtitle}</p>}
                    </div>
                    <Link href={`/bai-viet${themeSuffix}`} className="btn btn-secondary">
                      Tất cả bài viết ({catalog.posts.length})
                    </Link>
                  </div>

                  <div className="editorial-journal-grid">
                    {catalog.posts.slice(0, 3).map((post) => (
                      <Link
                        key={post.id}
                        href={`/bai-viet/${encodeURIComponent(post.slug)}${themeSuffix}`}
                        className="editorial-journal-card"
                      >
                        {post.coverImageUrl && (
                          <div className="editorial-journal-photo-wrap">
                            <img
                              src={post.coverImageUrl}
                              alt={post.title}
                              className="editorial-journal-img"
                            />
                          </div>
                        )}
                        <div className="editorial-journal-body">
                          <div>
                            <h3 className="editorial-journal-title">{post.title}</h3>
                            {post.excerpt && (
                              <p className="editorial-journal-excerpt">{post.excerpt}</p>
                            )}
                          </div>
                          <div className="editorial-journal-meta">
                            <span>{post.category}</span>
                            <span aria-hidden="true">&bull;</span>
                            <span>
                              {post.locationCode ? `Cơ sở ${post.locationCode}` : siteConfig.brandName}
                            </span>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              </section>
            );
          }

          if (sec.id === 'contact') {
            return (
              <section key="contact" id="lien-he" className="editorial-banner-section">
                <div className="container">
                  <div className="editorial-banner-box reveal-on-scroll">
                    <img
                      src={bannerPhoto}
                      alt={siteConfig.brandName}
                      className="editorial-banner-bg"
                    />
                    <div className="editorial-banner-scrim" aria-hidden="true" />
                    <div className="editorial-banner-content">
                      <span className="mask-line">
                        <h2 className="editorial-banner-heading">
                          {sec.title || `Khám phá & Đặt phòng ${siteConfig.brandName}`}
                        </h2>
                      </span>
                      {sec.subtitle && (
                        <p className="editorial-banner-subline">{sec.subtitle}</p>
                      )}
                      <div className="editorial-banner-actions">
                        <Link href={`/phong${themeSuffix}`} className="editorial-btn-banner">
                          <span>Đặt phòng trực tuyến</span>
                          <ArrowRight size={14} aria-hidden="true" className="btn-arrow" />
                        </Link>
                        {siteConfig.contactPhone && (
                          <a
                            href={`tel:${siteConfig.contactPhone.replace(/\s+/g, '')}`}
                            className="editorial-btn-hero-ghost tabular-nums"
                          >
                            Gọi {siteConfig.contactPhone}
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            );
          }

          return null;
        })}
      </main>

      <SiteFooter siteConfig={siteConfig} locations={catalog.locations} />
    </ThemeShell>
  );
}
