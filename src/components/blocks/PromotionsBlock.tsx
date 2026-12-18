import Link from 'next/link';
import { ArrowRight, CalendarRange } from 'lucide-react';
import { SectionHeading, StudioEmptyNote } from '@/components/SiteSection';
import {
  blockFrame,
  brandTextClass,
  codeTagClass,
  coverImageClass,
  metaClass,
  revealClass,
  surfaceClass,
  zoomOnHoverClass,
} from '@/components/site-ui';
import { cx } from '@/lib/cx';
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
  theme,
  catalog,
  siteConfig,
  locationScope,
  isStudioPreview,
}: BlockRenderProps) {
  const { props, variant } = block;
  const frame = blockFrame(block, theme);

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
      <section className={frame.section}>
        <div className={frame.container}>
          <SectionHeading title={title} className="mb-4" />
          <StudioEmptyNote>
            Hiện chưa có đợt Lễ / Khuyến mãi nào đang hiệu lực từ LOM
            {filterCode ? ` cho cơ sở ${filterCode}` : ''}. Khối này sẽ tự ẩn trên website công khai khi rỗng.
          </StudioEmptyNote>
        </div>
      </section>
    );
  }

  const tags = (rule: (typeof activeRules)[number]) => (
    <div className="flex flex-wrap items-center gap-2">
      <span className={codeTagClass}>{rule.locationCode}</span>
      <span className="rounded bg-accent-700 px-2 py-1 text-xs font-semibold text-accent-50 dark:bg-accent-300 dark:text-accent-950">
        {formatRuleTypeBadge(rule.ruleType)}
      </span>
    </div>
  );
  const ruleHref = (rule: (typeof activeRules)[number]) => `/co-so/${encodeURIComponent(rule.locationCode.toLowerCase())}`;
  const liftOnHover = 'transition hover:-translate-y-0.5 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0';
  const valueClass = cx('font-semibold tabular-nums', brandTextClass);

  return (
    <section className={frame.section}>
      <div className={frame.container}>
        <SectionHeading title={title} subtitle={subtitle} className="mb-6" />

        {variant === 'compact_list' && (
          <div className="flex flex-col gap-3">
            {activeRules.map((rule) => (
              <Link
                key={rule.id}
                href={ruleHref(rule)}
                className={cx(
                  surfaceClass,
                  'flex flex-wrap items-center justify-between gap-5 rounded-xl px-5 py-4 shadow-xs transition hover:-translate-y-px hover:border-brand-700 motion-reduce:transition-none dark:hover:border-brand-300',
                )}
              >
                <div className="flex min-w-0 flex-col gap-1.5">
                  {tags(rule)}
                  <strong className="font-heading text-xl font-medium">{rule.name}</strong>
                  <div className={cx('inline-flex items-center gap-1.5 tabular-nums', metaClass)}>
                    <CalendarRange size={13} aria-hidden="true" />
                    <span>
                      {rule.locationName} · {formatIsoDateVi(rule.startDate)} – {formatIsoDateVi(rule.endDate)}
                      {rule.minNights > 1 ? ` · Tối thiểu ${rule.minNights} đêm` : ''}
                    </span>
                  </div>
                </div>
                <div className={cx('inline-flex items-center gap-2.5', valueClass)}>
                  <span>{formatAdjustmentLabel(rule.adjustmentType, rule.adjustmentValue)}</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </div>
              </Link>
            ))}
          </div>
        )}

        {variant === 'banner_strip' && (
          <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(16rem,1fr))]">
            {activeRules.map((rule) => (
              <Link
                key={rule.id}
                href={ruleHref(rule)}
                className={cx(surfaceClass, 'flex flex-col gap-2 rounded-xl border-t-3 border-t-accent-600 p-5', liftOnHover)}
              >
                {tags(rule)}
                <h3 className="mt-1 font-heading text-xl font-medium">{rule.name}</h3>
                <div className={cx('text-lg font-bold', valueClass)}>
                  {formatAdjustmentLabel(rule.adjustmentType, rule.adjustmentValue)}
                </div>
                <div className={cx('mt-auto tabular-nums', metaClass)}>
                  {formatIsoDateVi(rule.startDate)} – {formatIsoDateVi(rule.endDate)}
                  {rule.minNights > 1 ? ` · ≥ ${rule.minNights} đêm` : ''}
                </div>
              </Link>
            ))}
          </div>
        )}

        {variant !== 'compact_list' && variant !== 'banner_strip' && (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {activeRules.map((rule) => (
              <Link
                key={rule.id}
                href={ruleHref(rule)}
                className={cx(
                  'group flex flex-col rounded-xl border border-base-200 bg-base-100 p-6 pb-5 lg:min-h-[25.5rem] dark:border-base-800 dark:bg-base-900',
                  liftOnHover,
                  revealClass,
                )}
                data-reveal
              >
                {tags(rule)}
                <h3 className="mt-4 font-heading text-2xl leading-snug text-base-900 dark:text-base-50">{rule.name}</h3>
                <div className="mt-4 h-56 w-full overflow-hidden rounded-2xl bg-base-200 dark:bg-base-800">
                  <img src={rule.coverImageUrl} alt={rule.name} className={cx(coverImageClass, zoomOnHoverClass)} />
                </div>
                <div className={cx('mt-4 flex flex-col gap-1 tabular-nums', metaClass)}>
                  <div className={valueClass}>{formatAdjustmentLabel(rule.adjustmentType, rule.adjustmentValue)}</div>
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
