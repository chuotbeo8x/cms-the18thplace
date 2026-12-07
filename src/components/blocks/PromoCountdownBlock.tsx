import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { PromoCountdownClient } from './PromoCountdownClient';
import { resolveBlockLink, strProp, type BlockRenderProps } from './types';

export function PromoCountdownBlock({ block, previewThemeId }: BlockRenderProps) {
  const { props, variant } = block;
  const badge = strProp(props, 'badge');
  const title = strProp(props, 'title', 'Ưu đãi đặt trực tiếp');
  const description = strProp(props, 'description');
  const endAt = strProp(props, 'endAt');
  const voucherCode = strProp(props, 'voucherCode').toUpperCase();
  const ctaLabel = strProp(props, 'ctaLabel');
  const ctaLink = resolveBlockLink(props.ctaHref, previewThemeId);

  const normalizedVariant = variant === 'card_warm' ? 'card_warm' : 'banner_moss';

  const ctaButton =
    ctaLabel && ctaLink.href ? (
      ctaLink.isExternal ? (
        <a
          href={ctaLink.href}
          target="_blank"
          rel="noopener noreferrer"
          className={normalizedVariant === 'banner_moss' ? 'blk-countdown-cta-light' : 'btn btn-primary'}
        >
          <span>{ctaLabel}</span>
          <ArrowRight size={15} aria-hidden="true" />
        </a>
      ) : ctaLink.isHash ? (
        <a
          href={ctaLink.href}
          className={normalizedVariant === 'banner_moss' ? 'blk-countdown-cta-light' : 'btn btn-primary'}
        >
          <span>{ctaLabel}</span>
          <ArrowRight size={15} aria-hidden="true" />
        </a>
      ) : (
        <Link
          href={ctaLink.href}
          className={normalizedVariant === 'banner_moss' ? 'blk-countdown-cta-light' : 'btn btn-primary'}
        >
          <span>{ctaLabel}</span>
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      )
    ) : null;

  return (
    <section className="section-block">
      <div className="container">
        <div className={`blk-countdown-shell is-${normalizedVariant}`}>
          <div className="blk-countdown-copy">
            {badge && <span className="blk-countdown-badge">{badge}</span>}
            <h2 className="blk-countdown-title">{title}</h2>
            {description && <p className="blk-countdown-desc">{description}</p>}
            {ctaButton && <div className="blk-countdown-cta-wrap">{ctaButton}</div>}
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
