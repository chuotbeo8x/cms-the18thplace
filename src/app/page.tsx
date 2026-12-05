import Link from 'next/link';
import { AvailabilitySearchWidget } from '@/components/AvailabilitySearchWidget';
import { RoomCard } from '@/components/RoomCard';
import { SafeMarkdown } from '@/components/SafeMarkdown';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { ThemeShell } from '@/components/ThemeShell';
import { formatIsoDateVi, formatWeekendDays } from '@/lib/format';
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
  const activeRules = catalog.locations.flatMap((loc) =>
    loc.activeRateRules.map((rule) => ({ ...rule, locationName: loc.name, locationCode: loc.code })),
  );

  return (
    <ThemeShell theme={theme} sourceMode={catalog.sourceMode} lomUnavailable={lomUnavailable}>
      <SiteHeader
        siteConfig={siteConfig}
        locations={catalog.locations}
        theme={theme}
        activePath="/"
        previewThemeId={previewThemeId}
        basePathForPreview="/"
      />

      <main>
        {siteConfig.sections
          .filter((sec) => sec.enabled)
          .map((sec) => {
            if (sec.id === 'hero') {
              return (
                <section key="hero" className="hero-section">
                  <div className="container">
                    <div className="hero-frame">
                      <div className="hero-content">
                        {siteConfig.heroBadge && <span className="hero-eyebrow">{siteConfig.heroBadge}</span>}
                        <h1 className="hero-title">{siteConfig.heroTitle}</h1>
                        <p className="hero-subtitle">{siteConfig.heroSubtitle}</p>
                        <div className="hero-actions">
                          <a href="#tim-phong" className="btn btn-primary">
                            Kiểm tra phòng trống & giá LOM
                          </a>
                          <Link href={`/phong${themeSuffix}`} className="btn btn-secondary">
                            Xem {catalog.spaces.length} phòng đang mở
                          </Link>
                        </div>
                      </div>
                      <div className="hero-media">
                        <img src={siteConfig.heroImageUrl} alt={siteConfig.brandName} />
                      </div>
                    </div>
                  </div>
                </section>
              );
            }

            if (sec.id === 'booking_bar') {
              return (
                <section key="booking_bar" id="tim-phong" className="section-block">
                  <div className="container">
                    <div className="section-header">
                      <div>
                        <h2 className="section-title">
                          {sec.title || 'Tìm phòng trống & nhận báo giá chuẩn'}
                        </h2>
                        <p className="section-subtitle">
                          {sec.subtitle ||
                            'Chọn ngày nhận – trả phòng, số khách và mã ưu đãi để xem giá thực tế từ LOM.'}
                        </p>
                      </div>
                    </div>
                    <AvailabilitySearchWidget
                      locations={catalog.locations}
                      spaces={catalog.spaces}
                      previewThemeId={previewThemeId}
                    />
                  </div>
                </section>
              );
            }

            if (sec.id === 'rooms') {
              return (
                <section key="rooms" className="section-block">
                  <div className="container">
                    <div className="section-header">
                      <div>
                        <h2 className="section-title">
                          {sec.title || 'Hệ thống phòng & không gian lưu trú'}
                        </h2>
                        <p className="section-subtitle">
                          {sec.subtitle ||
                            'Toàn bộ phòng bên dưới tự động sinh từ danh mục đang mở bán của LOM.'}
                        </p>
                      </div>
                      <Link href={`/phong${themeSuffix}`} className="btn btn-secondary">
                        Xem tất cả phòng ({catalog.spaces.length})
                      </Link>
                    </div>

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
                </section>
              );
            }

            if (sec.id === 'story') {
              return (
                <section key="story" className="section-block">
                  <div className="container">
                    <div className="story-split">
                      <div>
                        <span className="hero-eyebrow">Câu chuyện thương hiệu</span>
                        <h2 className="section-title" style={{ marginTop: '0.5rem' }}>
                          {siteConfig.storyTitle}
                        </h2>
                        {catalog.locations.length > 0 && (
                          <div style={{ marginTop: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                            {catalog.locations.map((loc) => (
                              <div
                                key={loc.id}
                                style={{
                                  padding: '0.85rem 1rem',
                                  borderRadius: 'var(--theme-radius-sm)',
                                  background: 'var(--theme-bg)',
                                  border: '1px solid var(--theme-border)',
                                }}
                              >
                                <div style={{ fontWeight: 700 }}>
                                  <Link href={`/co-so/${encodeURIComponent(loc.code.toLowerCase())}${themeSuffix}`}>
                                    {loc.name} ({loc.code})
                                  </Link>
                                </div>
                                <div className="price-sub">
                                  Cuối tuần: {formatWeekendDays(loc.weekendDays)} · Nhận phòng {loc.defaultCheckInTime} – Trả {loc.defaultCheckOutTime}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                      <div>
                        <SafeMarkdown markdown={siteConfig.storyMarkdown} />
                      </div>
                    </div>
                  </div>
                </section>
              );
            }

            if (sec.id === 'promotions' && activeRules.length > 0) {
              return (
                <section key="promotions" className="section-block">
                  <div className="container">
                    <div className="section-header">
                      <div>
                        <h2 className="section-title">
                          {sec.title || 'Chính sách giá Lễ & Khuyến mãi đang mở'}
                        </h2>
                        <p className="section-subtitle">
                          {sec.subtitle || 'Áp dụng tự động khi khách chọn ngày lưu trú phù hợp.'}
                        </p>
                      </div>
                    </div>
                    <div className="promo-grid">
                      {activeRules.map((rule) => (
                        <div key={rule.id} className="promo-card">
                          <span className="promo-badge">
                            {rule.ruleType === 'holiday'
                              ? 'Đợt Lễ / Cao điểm'
                              : rule.ruleType === 'promotion'
                                ? 'Khuyến mãi'
                                : 'Điều chỉnh lịch'}
                            {' · '}
                            {rule.locationCode}
                          </span>
                          <div style={{ fontWeight: 700, fontSize: '1.05rem' }}>{rule.name}</div>
                          <div className="price-sub tabular-nums">
                            {formatIsoDateVi(rule.startDate)} – {formatIsoDateVi(rule.endDate)}
                            {rule.minNights > 1 ? ` · Tối thiểu ${rule.minNights} đêm` : ''}
                          </div>
                          <div style={{ fontWeight: 600, color: 'var(--theme-primary)' }} className="tabular-nums">
                            {rule.adjustmentType === 'percent'
                              ? `${rule.adjustmentValue > 0 ? '+' : ''}${rule.adjustmentValue}% giá phòng`
                              : rule.adjustmentType === 'fixed_delta'
                                ? `${rule.adjustmentValue > 0 ? '+' : ''}${rule.adjustmentValue.toLocaleString('vi-VN')} ₫/đêm`
                                : `Đồng giá ${rule.adjustmentValue.toLocaleString('vi-VN')} ₫/đêm`}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
              );
            }

            if (sec.id === 'articles' && catalog.posts.length > 0) {
              return (
                <section key="articles" className="section-block">
                  <div className="container">
                    <div className="section-header">
                      <div>
                        <h2 className="section-title">
                          {sec.title || 'Tạp chí điểm đến & trải nghiệm'}
                        </h2>
                        <p className="section-subtitle">
                          {sec.subtitle || 'Bài viết giới thiệu cơ sở, trải nghiệm lưu trú và gợi ý chọn phòng.'}
                        </p>
                      </div>
                      <Link href={`/bai-viet${themeSuffix}`} className="btn btn-secondary">
                        Tất cả bài viết ({catalog.posts.length})
                      </Link>
                    </div>
                    <div className="cards-grid">
                      {catalog.posts.slice(0, 3).map((post) => (
                        <article key={post.id} className="editorial-card">
                          {post.coverImageUrl && (
                            <Link href={`/bai-viet/${encodeURIComponent(post.slug)}${themeSuffix}`} className="card-media">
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
                            </div>
                            <h3 className="card-title">
                              <Link href={`/bai-viet/${encodeURIComponent(post.slug)}${themeSuffix}`}>
                                {post.title}
                              </Link>
                            </h3>
                            <p className="card-excerpt">{post.excerpt}</p>
                            <Link
                              href={`/bai-viet/${encodeURIComponent(post.slug)}${themeSuffix}`}
                              className="btn btn-ghost"
                              style={{ alignSelf: 'flex-start', marginTop: 'auto', paddingInline: 0 }}
                            >
                              Đọc bài viết →
                            </Link>
                          </div>
                        </article>
                      ))}
                    </div>
                  </div>
                </section>
              );
            }

            if (sec.id === 'contact') {
              return (
                <section key="contact" className="section-block">
                  <div className="container">
                    <div className="search-panel" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1.25rem' }}>
                      <div>
                        <h2 className="section-title" style={{ fontSize: '1.45rem' }}>
                          {sec.title || 'Hỗ trợ đặt phòng trực tiếp'}
                        </h2>
                        <p className="section-subtitle">
                          {sec.subtitle || 'Liên hệ trực tiếp để được lễ tân tư vấn ghép phòng hoặc đoàn khách lớn.'}
                        </p>
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                        {siteConfig.contactPhone && (
                          <a href={`tel:${siteConfig.contactPhone.replace(/\s+/g, '')}`} className="btn btn-primary">
                            Gọi {siteConfig.contactPhone}
                          </a>
                        )}
                        <Link href={`/phong${themeSuffix}`} className="btn btn-secondary">
                          Đặt phòng trực tuyến
                        </Link>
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
