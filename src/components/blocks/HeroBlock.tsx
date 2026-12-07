import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { formatWeekendDays, sanitizeUrl } from '@/lib/format';
import { numProp, resolveBlockLink, strProp, type BlockRenderProps } from './types';

function BlockCtaLink({
  href,
  isExternal,
  isHash,
  className,
  children,
}: {
  href: string;
  isExternal: boolean;
  isHash: boolean;
  className: string;
  children: React.ReactNode;
}) {
  if (!href) return null;
  if (isExternal) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
        {children}
      </a>
    );
  }
  if (isHash) {
    return (
      <a href={href} className={className}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}

export function HeroBlock({
  block,
  catalog,
  siteConfig,
  locationScope,
  previewThemeId,
  overlayHeader,
}: BlockRenderProps) {
  const { props, variant } = block;

  const badge = strProp(props, 'badge', locationScope ? `Cơ sở ${locationScope.code} · ${locationScope.type}` : siteConfig.heroBadge);
  const title = strProp(props, 'title', locationScope ? locationScope.name : siteConfig.heroTitle || siteConfig.brandName);
  const subtitle = strProp(props, 'subtitle', locationScope ? locationScope.description : siteConfig.heroSubtitle);
  const imageUrl =
    sanitizeUrl(strProp(props, 'imageUrl')) ||
    locationScope?.coverImageUrl ||
    siteConfig.heroImageUrl ||
    '/images/hero-courtyard.jpg';

  const primaryText = strProp(props, 'primaryCtaText');
  const primaryLink = resolveBlockLink(props.primaryCtaHref, previewThemeId);

  const rawSecondaryText = strProp(props, 'secondaryCtaText');
  const secondaryLink = resolveBlockLink(props.secondaryCtaHref, previewThemeId);
  const secondaryText =
    rawSecondaryText ||
    (secondaryLink.href && catalog.spaces.length > 0
      ? `Xem ${catalog.spaces.length} phòng đang mở`
      : '');

  const overlayOpacity = Math.min(85, Math.max(0, numProp(props, 'overlayOpacity', 52)));
  const align = props.align === 'center' ? 'center' : 'left';

  if (variant === 'split_editorial') {
    return (
      <section className="hero-section blk-hero-split" aria-label={title}>
        <div className="container">
          <div className="hero-frame">
            <div className={`hero-content${align === 'center' ? ' is-centered' : ''}`}>
              {badge && <span className="hero-eyebrow">{badge}</span>}
              <h1 className="hero-title">{title}</h1>
              {subtitle && <p className="hero-subtitle">{subtitle}</p>}

              {locationScope && (
                <div className="blk-hero-loc-meta">
                  <div className="price-sub">
                    Địa chỉ: {locationScope.address} · Giờ nhận/trả: {locationScope.defaultCheckInTime} /{' '}
                    {locationScope.defaultCheckOutTime}
                  </div>
                  <div className="price-sub">
                    Áp dụng giá cuối tuần: <strong>{formatWeekendDays(locationScope.weekendDays)}</strong>
                  </div>
                </div>
              )}

              {(primaryText || secondaryText) && (
                <div className="hero-actions">
                  {primaryText && primaryLink.href && (
                    <BlockCtaLink {...primaryLink} className="btn btn-primary">
                      <span>{primaryText}</span>
                      <ArrowRight size={15} aria-hidden="true" className="btn-arrow" />
                    </BlockCtaLink>
                  )}
                  {secondaryText && secondaryLink.href && (
                    <BlockCtaLink {...secondaryLink} className="btn btn-secondary">
                      {secondaryText}
                    </BlockCtaLink>
                  )}
                </div>
              )}
            </div>

            <div className="hero-media">
              <img src={imageUrl} alt={title} />
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (variant === 'minimal_compact') {
    return (
      <section className="blk-hero-minimal" aria-label={title}>
        <div className="container">
          <div className={`blk-hero-minimal-inner${align === 'center' ? ' is-centered' : ''}`}>
            {badge && <span className="hero-eyebrow">{badge}</span>}
            <h1 className="blk-hero-minimal-title">{title}</h1>
            {subtitle && <p className="blk-hero-minimal-sub">{subtitle}</p>}

            {locationScope && (
              <div className="blk-hero-minimal-meta">
                <span>{locationScope.address}</span>
                <span aria-hidden="true">&bull;</span>
                <span>
                  Nhận/trả {locationScope.defaultCheckInTime} – {locationScope.defaultCheckOutTime}
                </span>
              </div>
            )}

            {(primaryText || secondaryText) && (
              <div className="hero-actions">
                {primaryText && primaryLink.href && (
                  <BlockCtaLink {...primaryLink} className="btn btn-primary">
                    <span>{primaryText}</span>
                    <ArrowRight size={15} aria-hidden="true" className="btn-arrow" />
                  </BlockCtaLink>
                )}
                {secondaryText && secondaryLink.href && (
                  <BlockCtaLink {...secondaryLink} className="btn btn-secondary">
                    {secondaryText}
                  </BlockCtaLink>
                )}
              </div>
            )}
          </div>
        </div>
      </section>
    );
  }

  // Default: full_bleed Editorial Hero
  const scrimTop = Math.max(0.18, (overlayOpacity / 100) * 0.72).toFixed(2);
  const scrimMid = Math.max(0.08, (overlayOpacity / 100) * 0.35).toFixed(2);
  const scrimBottom = Math.min(0.88, Math.max(0.35, (overlayOpacity / 100) * 1.25)).toFixed(2);

  return (
    <section className="editorial-hero" aria-label={`Giới thiệu ${title}`}>
      <img src={imageUrl} alt={title} className="editorial-hero-bg" />
      <div
        className="editorial-hero-scrim"
        aria-hidden="true"
        style={{
          background: `linear-gradient(to bottom, rgba(20, 26, 21, ${scrimTop}) 0%, rgba(20, 26, 21, ${scrimMid}) 42%, rgba(18, 24, 19, ${scrimBottom}) 100%)`,
        }}
      />

      {overlayHeader}

      <div
        className={`container editorial-hero-content-wrap${align === 'center' ? ' is-centered' : ''}`}
      >
        <div className={`editorial-hero-copy${align === 'center' ? ' is-centered' : ''}`}>
          {badge && <span className="editorial-hero-badge">{badge}</span>}
          <span className="mask-line">
            <h1 className="editorial-hero-headline">{title}</h1>
          </span>
          {subtitle && <p className="editorial-hero-subline">{subtitle}</p>}

          {(primaryText || secondaryText) && (
            <div className="editorial-hero-cta-wrap">
              {primaryText && primaryLink.href && (
                <BlockCtaLink {...primaryLink} className="editorial-btn-moss">
                  <span>{primaryText}</span>
                  <ArrowRight size={14} aria-hidden="true" className="btn-arrow" />
                </BlockCtaLink>
              )}
              {secondaryText && secondaryLink.href && (
                <BlockCtaLink {...secondaryLink} className="editorial-btn-hero-ghost">
                  {secondaryText}
                </BlockCtaLink>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
