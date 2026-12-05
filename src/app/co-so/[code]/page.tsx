import Link from 'next/link';
import { notFound } from 'next/navigation';
import { RoomCard } from '@/components/RoomCard';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { ThemeShell } from '@/components/ThemeShell';
import { formatIsoDateVi, formatWeekendDays } from '@/lib/format';
import { loadStorefrontData } from '@/lib/page-data';

export const dynamic = 'force-dynamic';

export default async function LocationShowcasePage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ theme?: string }>;
}) {
  const [{ code }, sp] = await Promise.all([params, searchParams]);
  const [allData, scopedData] = await Promise.all([
    loadStorefrontData({ themePreview: sp.theme }),
    loadStorefrontData({ locationCode: code, themePreview: sp.theme }),
  ]);

  const loc = scopedData.catalog.locations[0];
  if (!loc) {
    notFound();
  }

  const locationPosts = scopedData.catalog.posts.filter(
    (p) => !p.locationCode || p.locationCode.toUpperCase() === loc.code.toUpperCase(),
  );
  const themeSuffix = scopedData.previewThemeId
    ? `?theme=${encodeURIComponent(scopedData.previewThemeId)}`
    : '';

  return (
    <ThemeShell
      theme={scopedData.theme}
      sourceMode={scopedData.catalog.sourceMode}
      lomUnavailable={scopedData.lomUnavailable}
    >
      <SiteHeader
        siteConfig={scopedData.cmsState.siteConfig}
        locations={allData.catalog.locations}
        theme={scopedData.theme}
        activePath={`/co-so/${loc.code.toLowerCase()}`}
        previewThemeId={scopedData.previewThemeId}
        basePathForPreview={`/co-so/${encodeURIComponent(loc.code.toLowerCase())}`}
      />

      <section className="hero-section">
        <div className="container">
          <div className="hero-frame">
            <div className="hero-content">
              <span className="hero-eyebrow">
                Cơ sở {loc.code} · {loc.type}
              </span>
              <h1 className="hero-title">{loc.name}</h1>
              <p className="hero-subtitle">{loc.description}</p>
              <div className="price-sub">
                Địa chỉ: {loc.address} · Giờ nhận/trả: {loc.defaultCheckInTime} / {loc.defaultCheckOutTime}
              </div>
              <div className="price-sub">
                Áp dụng giá cuối tuần: <strong>{formatWeekendDays(loc.weekendDays)}</strong>
              </div>
            </div>
            <div className="hero-media">
              <img
                src={loc.coverImageUrl || scopedData.cmsState.siteConfig.heroImageUrl}
                alt={loc.name}
              />
            </div>
          </div>
        </div>
      </section>

      <section className="section-block">
        <div className="container">
          <div className="section-header">
            <div>
              <h2 className="section-title">Phòng đang mở đặt tại {loc.name}</h2>
              <p className="section-subtitle">
                Tự sinh trực tiếp từ LOM · Chọn từng phòng để xem lịch trống và báo giá chi tiết.
              </p>
            </div>
          </div>

          <div className="cards-grid is-rooms">
            {loc.mergedSpaces.map((space) => (
              <RoomCard key={space.id} space={space} themeQuery={scopedData.previewThemeId} />
            ))}
          </div>
        </div>
      </section>

      {loc.activeRateRules.length > 0 && (
        <section className="section-block">
          <div className="container">
            <h2 className="section-title" style={{ marginBottom: '1rem' }}>
              Đợt Lễ & Khuyến mãi tại cơ sở {loc.code}
            </h2>
            <div className="promo-grid">
              {loc.activeRateRules.map((rule) => (
                <div key={rule.id} className="promo-card">
                  <span className="promo-badge">
                    {rule.ruleType === 'holiday' ? 'Đợt Lễ' : 'Khuyến mãi'}
                  </span>
                  <strong>{rule.name}</strong>
                  <div className="price-sub tabular-nums">
                    {formatIsoDateVi(rule.startDate)} – {formatIsoDateVi(rule.endDate)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {locationPosts.length > 0 && (
        <section className="section-block">
          <div className="container">
            <h2 className="section-title" style={{ marginBottom: '1.25rem' }}>
              Bài viết liên quan đến {loc.name}
            </h2>
            <div className="cards-grid">
              {locationPosts.map((post) => (
                <article key={post.id} className="editorial-card">
                  <div className="card-body">
                    <div className="card-meta">{post.category}</div>
                    <h3 className="card-title">
                      <Link href={`/bai-viet/${encodeURIComponent(post.slug)}${themeSuffix}`}>
                        {post.title}
                      </Link>
                    </h3>
                    <p className="card-excerpt">{post.excerpt}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      <SiteFooter siteConfig={scopedData.cmsState.siteConfig} locations={allData.catalog.locations} />
    </ThemeShell>
  );
}
