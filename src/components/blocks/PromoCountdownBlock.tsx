import { SmartLink } from '@/components/SiteSection';
import { blockFrame, buttonClass } from '@/components/site-ui';
import { cx } from '@/lib/cx';
import { ArrowRight } from 'lucide-react';
import { PromoCountdownClient } from './PromoCountdownClient';
import { resolveBlockLink, strProp, type BlockRenderProps } from './types';

export function PromoCountdownBlock({ block, theme }: BlockRenderProps) {
  const { props, variant } = block;
  const badge = strProp(props, 'badge');
  const title = strProp(props, 'title', 'Ưu đãi đặt trực tiếp');
  const description = strProp(props, 'description');
  const endAt = strProp(props, 'endAt');
  const voucherCode = strProp(props, 'voucherCode').toUpperCase();
  const ctaLabel = strProp(props, 'ctaLabel');
  const ctaLink = resolveBlockLink(props.ctaHref);

  const normalizedVariant = variant === 'card_warm' ? 'card_warm' : 'banner_moss';

  const isBanner = normalizedVariant === 'banner_moss';
  const frame = blockFrame(block, theme);
  const ctaButton =
    ctaLabel && ctaLink.href ? (
      <SmartLink link={ctaLink} className={buttonClass(isBanner ? 'inverse' : 'primary')}>
        <span>{ctaLabel}</span>
        <ArrowRight size={16} aria-hidden="true" />
      </SmartLink>
    ) : null;

  return (
    <section className={frame.section}>
      <div className={frame.container}>
        <div
          className={cx(
            'grid items-center gap-7 rounded-2xl p-7 sm:p-10 lg:grid-cols-[6fr_5fr]',
            isBanner
              ? 'bg-brand-800 text-brand-50 shadow-lg dark:bg-brand-900'
              : 'border border-base-200 bg-base-100 text-base-900 dark:border-base-800 dark:bg-base-900 dark:text-base-50',
          )}
        >
          <div className="min-w-0">
            {badge && (
              <span className="mb-3 inline-block rounded-full bg-accent-600 px-3 py-1 text-xs font-semibold text-white">
                {badge}
              </span>
            )}
            <h2 className="font-heading text-3xl leading-tight text-balance sm:text-4xl">{title}</h2>
            {description && <p className="mt-3 max-w-prose text-sm opacity-90">{description}</p>}
            {ctaButton && <div className="mt-5">{ctaButton}</div>}
          </div>

          <PromoCountdownClient
            endAt={endAt}
            voucherCode={voucherCode}
            variant={normalizedVariant}
          />
        </div>
      </div>
    </section>
  );
}
