import Link from 'next/link';
import { ArrowRight, Mail, MapPin, Phone } from 'lucide-react';
import { sanitizeUrl } from '@/lib/format';
import { resolveBlockLink, strProp, type BlockRenderProps } from './types';

export function ContactBannerBlock({
  block,
  catalog,
  siteConfig,
  locationScope,
  previewThemeId,
  isFirstOfType = true,
}: BlockRenderProps) {
  const { props, variant } = block;

  const title = strProp(props, 'title', `Khám phá & Đặt phòng ${siteConfig.brandName}`);
  const subtitle = strProp(props, 'subtitle');
  const imageUrl =
    sanitizeUrl(strProp(props, 'imageUrl')) ||
    locationScope?.coverImageUrl ||
    catalog.locations[0]?.coverImageUrl ||
    siteConfig.heroImageUrl ||
    '/images/hero-courtyard.jpg';

  const primaryLabel = strProp(props, 'primaryCtaLabel', 'Đặt phòng trực tuyến');
  const primaryLink = resolveBlockLink(props.primaryCtaHref || '/phong', previewThemeId);
  const phone = strProp(props, 'phone', locationScope?.contactPhone || siteConfig.contactPhone || '');
  const email = strProp(props, 'email', siteConfig.contactEmail || '');
  const address = strProp(props, 'address', locationScope?.address || siteConfig.contactAddress || '');

  const primaryCtaEl =
    primaryLabel && primaryLink.href ? (
      primaryLink.isExternal ? (
        <a
          href={primaryLink.href}
          target="_blank"
          rel="noopener noreferrer"
          className={variant === 'warm_card' ? 'btn btn-primary' : 'editorial-btn-banner'}
        >
          <span>{primaryLabel}</span>
          <ArrowRight size={14} aria-hidden="true" className="btn-arrow" />
        </a>
      ) : primaryLink.isHash ? (
        <a
          href={primaryLink.href}
          className={variant === 'warm_card' ? 'btn btn-primary' : 'editorial-btn-banner'}
        >
          <span>{primaryLabel}</span>
          <ArrowRight size={14} aria-hidden="true" className="btn-arrow" />
        </a>
      ) : (
        <Link
          href={primaryLink.href}
          className={variant === 'warm_card' ? 'btn btn-primary' : 'editorial-btn-banner'}
        >
          <span>{primaryLabel}</span>
          <ArrowRight size={14} aria-hidden="true" className="btn-arrow" />
        </Link>
      )
    ) : null;

  if (variant === 'warm_card') {
    return (
      <section id={isFirstOfType ? 'lien-he' : undefined} className="section-block">
        <div className="container">
          <div className="blk-contact-warm">
            <div className="blk-contact-warm-copy">
              <h2 className="editorial-section-heading">{title}</h2>
              {subtitle && <p className="section-subtitle">{subtitle}</p>}
              <div className="blk-contact-warm-actions">
                {primaryCtaEl}
                {phone && (
                  <a
                    href={`tel:${phone.replace(/\s+/g, '')}`}
                    className="btn btn-secondary tabular-nums"
                  >
                    <Phone size={15} aria-hidden="true" />
                    <span>Gọi {phone}</span>
                  </a>
                )}
              </div>
            </div>

            <div className="blk-contact-warm-details">
              {phone && (
                <div className="blk-contact-detail-row">
                  <Phone size={16} aria-hidden="true" />
                  <div>
                    <div className="blk-map-meta-label">Hotline hỗ trợ</div>
                    <a
                      href={`tel:${phone.replace(/\s+/g, '')}`}
                      className="link-underline tabular-nums"
                      style={{ fontWeight: 600 }}
                    >
                      {phone}
                    </a>
                  </div>
                </div>
              )}
              {email && (
                <div className="blk-contact-detail-row">
                  <Mail size={16} aria-hidden="true" />
                  <div>
                    <div className="blk-map-meta-label">Email đặt phòng</div>
                    <a href={`mailto:${email}`} className="link-underline">
                      {email}
                    </a>
                  </div>
                </div>
              )}
              {address && (
                <div className="blk-contact-detail-row">
                  <MapPin size={16} aria-hidden="true" />
                  <div>
                    <div className="blk-map-meta-label">Địa chỉ</div>
                    <div>{address}</div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  }

  // Default: photo_banner
  return (
    <section id={isFirstOfType ? 'lien-he' : undefined} className="editorial-banner-section">
      <div className="container">
        <div className="editorial-banner-box reveal-on-scroll">
          <img src={imageUrl} alt={title} className="editorial-banner-bg" />
          <div className="editorial-banner-scrim" aria-hidden="true" />
          <div className="editorial-banner-content">
            <span className="mask-line">
              <h2 className="editorial-banner-heading">{title}</h2>
            </span>
            {subtitle && <p className="editorial-banner-subline">{subtitle}</p>}
            <div className="editorial-banner-actions">
              {primaryCtaEl}
              {phone && (
                <a
                  href={`tel:${phone.replace(/\s+/g, '')}`}
                  className="editorial-btn-hero-ghost tabular-nums"
                >
                  Gọi {phone}
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
