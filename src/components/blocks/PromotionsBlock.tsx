import Link from 'next/link';
import { ArrowRight, CalendarRange } from 'lucide-react';
import { formatIsoDateVi } from '@/lib/format';
import { numProp, strProp, type BlockRenderProps } from './types';

function formatAdjustmentLabel(
  adjustmentType: string,
  adjustmentValue: number,
): string {
  if (adjustmentType === 'percent') {
    return `${adjustmentValue > 0 ? '+' : ''}${adjustmentValue}% giá phòng`;
  }
  if (adjustmentType === 'fixed_delta') {
    return `${adjustmentValue > 0 ? '+' : ''}${adjustmentValue.toLocaleString('vi-VN')} ₫/đêm`;
  }
  return `Đồng giá ${adjustmentValue.toLocaleString('vi-VN')} ₫/đêm`;
}

function formatRuleTypeBadge(ruleType: string): string {
  if (ruleType === 'holiday') return 'Đợt Lễ / Cao điểm';
  if (ruleType === 'promotion') return 'Khuyến mãi';
  return 'Điều chỉnh lịch';
}

export function PromotionsBlock({
  block,
  catalog,
  siteConfig,
  locationScope,
  previewThemeId,
  isStudioPreview,
}: BlockRenderProps) {
  const { props, variant } = block;
  const themeSuffix = previewThemeId ? `?theme=${encodeURIComponent(previewThemeId)}` : '';

  const title = strProp(props, 'title', 'Chính sách ưu đãi & Đợt Lễ đang áp dụng');
  const subtitle = strProp(props, 'subtitle');
  const filterCode = (strProp(props, 'locationCode') || locationScope?.code || '').toUpperCase();
  const maxItems = Math.min(12, Math.max(1, numProp(props, 'maxItems', 6)));

  const sourceLocations = filterCode
    ? catalog.locations.filter((loc) => loc.code.toUpperCase() === filterCode)
    : catalog.locations;

  const activeRules = sourceLocations
    .flatMap((loc) =>
      loc.activeRateRules.map((rule) => ({
        ...rule,
        locationName: loc.name,
        locationCode: loc.code,
        coverImageUrl: loc.coverImageUrl || siteConfig.heroImageUrl,
      })),
    )
    .slice(0, maxItems);

  if (activeRules.length === 0) {
    if (!isStudioPreview) return null;
    return (
      <section className="editorial-promo-section">
        <div className="container">
          <h2 className="editorial-section-heading">{title}</h2>
          <div className="blk-empty-studio-note" style={{ marginTop: '1rem' }}>
            Hiện chưa có đợt Lễ / Khuyến mãi nào (activeRateRules) đang hiệu lực từ LOM
            {filterCode ? ` cho cơ sở ${filterCode}` : ''}. Khối này sẽ tự ẩn trên website công khai khi rỗng.
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="editorial-promo-section">
      <div className="container">
        <h2 className="editorial-section-heading">{title}</h2>
        {subtitle && <p className="section-subtitle">{subtitle}</p>}

        {variant === 'compact_list' && (
          <div className="blk-promo-list">
            {activeRules.map((rule) => (
              <Link
                key={rule.id}
                href={`/co-so/${encodeURIComponent(rule.locationCode.toLowerCase())}${themeSuffix}`}
                className="blk-promo-list-row"
              >
                <div className="blk-promo-list-left">
                  <div className="editorial-promo-tags">
                    <span className="editorial-promo-tag">{rule.locationCode}</span>
                    <span className="editorial-promo-badge">{formatRuleTypeBadge(rule.ruleType)}</span>
                  </div>
                  <strong className="blk-promo-list-title">{rule.name}</strong>
                  <div className="blk-promo-list-dates tabular-nums">
                    <CalendarRange size={13} aria-hidden="true" />
                    <span>
                      {rule.locationName} · {formatIsoDateVi(rule.startDate)} – {formatIsoDateVi(rule.endDate)}
                      {rule.minNights > 1 ? ` · Tối thiểu ${rule.minNights} đêm` : ''}
                    </span>
                  </div>
                </div>
                <div className="blk-promo-list-right tabular-nums">
                  <span className="editorial-promo-value">
                    {formatAdjustmentLabel(rule.adjustmentType, rule.adjustmentValue)}
                  </span>
                  <ArrowRight size={15} aria-hidden="true" />
                </div>
              </Link>
            ))}
          </div>
        )}

        {variant === 'banner_strip' && (
          <div className="blk-promo-strip">
            {activeRules.map((rule) => (
              <Link
                key={rule.id}
                href={`/co-so/${encodeURIComponent(rule.locationCode.toLowerCase())}${themeSuffix}`}
                className="blk-promo-strip-card"
              >
                <div className="editorial-promo-tags">
                  <span className="editorial-promo-tag">{rule.locationCode}</span>
                  <span className="editorial-promo-badge">{formatRuleTypeBadge(rule.ruleType)}</span>
                </div>
                <h3 className="blk-promo-strip-title">{rule.name}</h3>
                <div className="blk-promo-strip-value tabular-nums">
                  {formatAdjustmentLabel(rule.adjustmentType, rule.adjustmentValue)}
                </div>
                <div className="blk-promo-strip-meta tabular-nums">
                  {formatIsoDateVi(rule.startDate)} – {formatIsoDateVi(rule.endDate)}
                  {rule.minNights > 1 ? ` · ≥ ${rule.minNights} đêm` : ''}
                </div>
              </Link>
            ))}
          </div>
        )}

        {variant !== 'compact_list' && variant !== 'banner_strip' && (
          <div className="editorial-promo-grid">
            {activeRules.map((rule, idx) => (
              <Link
                key={rule.id}
                href={`/co-so/${encodeURIComponent(rule.locationCode.toLowerCase())}${themeSuffix}`}
                className="editorial-promo-card reveal-on-scroll"
                data-delay={idx % 3 === 1 ? '90' : idx % 3 === 2 ? '180' : '0'}
              >
                <div className="editorial-promo-tags">
                  <span className="editorial-promo-tag">{rule.locationCode}</span>
                  <span className="editorial-promo-badge">{formatRuleTypeBadge(rule.ruleType)}</span>
                </div>

                <h3 className="editorial-promo-title">{rule.name}</h3>

                <div className="editorial-promo-photo-wrap">
                  <img src={rule.coverImageUrl} alt={rule.name} className="editorial-promo-img" />
                </div>

                <div className="editorial-promo-foot tabular-nums">
                  <div className="editorial-promo-value">
                    {formatAdjustmentLabel(rule.adjustmentType, rule.adjustmentValue)}
                  </div>
                  <div>
                    {rule.locationName} · {formatIsoDateVi(rule.startDate)} – {formatIsoDateVi(rule.endDate)}
                    {rule.minNights > 1 ? ` · Tối thiểu ${rule.minNights} đêm` : ''}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
