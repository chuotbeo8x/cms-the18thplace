import Link from 'next/link';
import type React from 'react';
import { ArrowRight, ArrowUp, Clock, Mail, MapPin, Phone, Settings } from 'lucide-react';
import {
  formatFooterCopyright,
  resolveChromeHref,
  resolveEffectiveFooterConfig,
  type SiteFooterConfig,
} from '@/lib/chrome-config';
import { sanitizeUrl } from '@/lib/format';
import { computeContrastRatio, pickReadableInk, sanitizeHexColor } from '@/lib/themes';
import type { FooterStyle, MergedLocation, SiteConfig, ThemeTokens } from '@/lib/types';

interface SiteFooterProps {
  siteConfig: SiteConfig;
  locations: MergedLocation[];
  footerConfig?: SiteFooterConfig;
  footerStyle?: FooterStyle;
  theme?: ThemeTokens;
  previewThemeId?: string | null;
  studioWrapper?: (node: React.ReactNode) => React.ReactNode;
}

const SOCIAL_META: ReadonlyArray<{
  key: keyof SiteFooterConfig['socials'];
  label: string;
  short: string;
}> = [
  { key: 'facebook', label: 'Facebook', short: 'FB' },
  { key: 'instagram', label: 'Instagram', short: 'IG' },
  { key: 'tiktok', label: 'TikTok', short: 'TikTok' },
  { key: 'youtube', label: 'YouTube', short: 'YouTube' },
  { key: 'zalo', label: 'Zalo OA', short: 'Zalo' },
];

function FooterNavAnchor({
  href,
  isExternal,
  isHash,
  isTel,
  openInNewTab,
  className,
  style,
  children,
}: {
  href: string;
  isExternal: boolean;
  isHash: boolean;
  isTel: boolean;
  openInNewTab?: boolean;
  className: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  if (!href) return null;
  if (isExternal || openInNewTab) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
        style={style}
      >
        {children}
      </a>
    );
  }
  if (isHash || isTel) {
    return (
      <a href={href} className={className} style={style}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={className} style={style}>
      {children}
    </Link>
  );
}

export function SiteFooter({
  siteConfig,
  locations,
  footerConfig,
  footerStyle,
  theme,
  previewThemeId,
  studioWrapper,
}: SiteFooterProps) {
  const effectiveThemeHint = theme ?? (footerStyle ? { footerStyle } : undefined);
  const cfg = footerConfig ?? resolveEffectiveFooterConfig(siteConfig, effectiveThemeHint);
  const themeSuffix = previewThemeId ? `?theme=${encodeURIComponent(previewThemeId)}` : '';

  const safeLogoUrl = sanitizeUrl(cfg.logoUrl);
  const safeCustomBg = sanitizeHexColor(cfg.customBg, '');
  const copyrightLine = formatFooterCopyright(cfg.copyrightText, siteConfig.brandName);
  const ctaResolved = resolveChromeHref(cfg.ctaBanner.buttonHref, previewThemeId, '/');

  const activeSocials = SOCIAL_META.map((item) => ({
    ...item,
    url: sanitizeUrl(cfg.socials[item.key]),
  })).filter((s) => Boolean(s.url));

  let footerToneStyle: React.CSSProperties | undefined;
  if (safeCustomBg) {
    const fg = pickReadableInk(safeCustomBg);
    const isLightFg = fg === '#FFFFFF';
    const highContrastBg = computeContrastRatio(safeCustomBg, fg) >= 6.2;
    footerToneStyle = {
      backgroundColor: safeCustomBg,
      color: fg,
      '--theme-ink': fg,
      '--theme-muted': highContrastBg
        ? isLightFg
          ? 'rgba(255, 255, 255, 0.86)'
          : 'rgba(17, 24, 39, 0.84)'
        : fg,
      '--theme-border': isLightFg ? 'rgba(255, 255, 255, 0.28)' : 'rgba(17, 24, 39, 0.22)',
      '--theme-primary': fg,
      '--theme-primary-ink': safeCustomBg,
    } as React.CSSProperties;
  }

  const brandBlock = (
    <div className="footer-brand-col">
      {safeLogoUrl ? (
        <img
          src={safeLogoUrl}
          alt={siteConfig.brandName}
          className="footer-logo-img"
        />
      ) : (
        <div className="editorial-footer-wordmark">{siteConfig.brandName}</div>
      )}
      {siteConfig.tagline && (
        <div className="editorial-footer-compact-tagline">{siteConfig.tagline}</div>
      )}
      {cfg.description && <div className="editorial-footer-meta">{cfg.description}</div>}

      {activeSocials.length > 0 && (
        <div className="footer-socials-row" aria-label="Mạng xã hội">
          {activeSocials.map((soc) => (
            <a
              key={soc.key}
              href={soc.url}
              target="_blank"
              rel="noopener noreferrer"
              className="footer-social-pill"
              aria-label={`${soc.label} của ${siteConfig.brandName}`}
              title={soc.label}
            >
              <span>{soc.short}</span>
            </a>
          ))}
        </div>
      )}
    </div>
  );

  const contactBlock = cfg.showContactBlock && (
    <div className="footer-contact-col">
      <div className="footer-col-heading">Liên hệ &amp; Lễ tân</div>
      <div className="editorial-footer-contact">
        {siteConfig.contactAddress && (
          <div className="editorial-footer-address-row">
            <MapPin size={14} aria-hidden="true" style={{ flexShrink: 0, marginTop: '3px' }} />
            <span>{siteConfig.contactAddress}</span>
          </div>
        )}
        {siteConfig.contactEmail && (
          <div className="editorial-footer-address-row" style={{ marginTop: '0.45rem' }}>
            <Mail size={14} aria-hidden="true" style={{ flexShrink: 0, marginTop: '3px' }} />
            <a href={`mailto:${siteConfig.contactEmail}`} className="link-underline">
              {siteConfig.contactEmail}
            </a>
          </div>
        )}
      </div>

      {siteConfig.contactPhone && (
        <div className="editorial-footer-phone tabular-nums">
          <a
            href={`tel:${siteConfig.contactPhone.replace(/\s+/g, '')}`}
            className="editorial-footer-phone-num link-underline"
          >
            <Phone
              size={13}
              aria-hidden="true"
              style={{ display: 'inline', marginRight: '6px', verticalAlign: '-2px' }}
            />
            {siteConfig.contactPhone}
          </a>
        </div>
      )}

      {cfg.supportHours && (
        <div className="footer-support-hours">
          <Clock size={13} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>{cfg.supportHours}</span>
        </div>
      )}

      {cfg.showAdminLink && (
        <div style={{ marginTop: '0.85rem' }}>
          <Link href="/admin" className="footer-admin-link link-underline">
            <Settings size={13} aria-hidden="true" />
            <span>Vào trang quản trị CMS →</span>
          </Link>
        </div>
      )}
    </div>
  );

  const linkColumnsNodes = (
    <>
      {cfg.columns.map((col) => (
        <div key={col.id} className="footer-link-col">
          <div className="footer-col-heading">{col.heading}</div>
          <nav className="footer-col-links" aria-label={col.heading}>
            {col.links.map((lnk) => {
              const resolved = resolveChromeHref(lnk.href, previewThemeId, '/');
              if (!resolved.href) return null;
              return (
                <FooterNavAnchor
                  key={lnk.id}
                  {...resolved}
                  openInNewTab={lnk.openInNewTab}
                  className="link-underline"
                >
                  {lnk.label}
                </FooterNavAnchor>
              );
            })}
          </nav>
        </div>
      ))}

      {cfg.autoIncludeLocationsColumn && (
        <div className="footer-link-col">
          <div className="footer-col-heading">Cơ sở LOM</div>
          <nav className="footer-col-links" aria-label="Danh sách cơ sở">
            {locations.map((loc) => (
              <Link
                key={loc.id}
                href={`/co-so/${encodeURIComponent(loc.code.toLowerCase())}${themeSuffix}`}
                className="link-underline"
              >
                {loc.name} ({loc.code}) — {loc.mergedSpaces.length} phòng
              </Link>
            ))}
            {locations.length === 0 && (
              <span className="footer-muted-note">Chưa có cơ sở mở bán trực tuyến trên LOM.</span>
            )}
          </nav>
        </div>
      )}
    </>
  );

  const footerClasses = [
    'site-footer',
    'editorial-footer',
    `is-footer-${cfg.layout}`,
    !safeCustomBg ? `is-footer-tone-${cfg.tone}` : 'has-custom-footer-bg',
    cfg.layout === 'minimal_compact' ? 'is-compact' : '',
  ]
    .filter(Boolean)
    .join(' ');

  let footerEl: React.ReactNode;

  if (cfg.layout === 'minimal_compact') {
    const flatLinks = cfg.columns.flatMap((c) => c.links).slice(0, 6);
    footerEl = (
      <footer className={footerClasses} style={footerToneStyle}>
        <div className="container editorial-footer-compact-inner">
          <div className="editorial-footer-compact-top">
            <div>
              {safeLogoUrl ? (
                <img
                  src={safeLogoUrl}
                  alt={siteConfig.brandName}
                  className="footer-logo-img"
                />
              ) : (
                <div className="editorial-footer-wordmark">{siteConfig.brandName}</div>
              )}
              {siteConfig.tagline && (
                <div className="editorial-footer-compact-tagline">{siteConfig.tagline}</div>
              )}
            </div>

            <nav className="editorial-footer-compact-nav" aria-label="Liên kết chân trang">
              {flatLinks.map((lnk) => {
                const resolved = resolveChromeHref(lnk.href, previewThemeId, '/');
                if (!resolved.href) return null;
                return (
                  <FooterNavAnchor
                    key={lnk.id}
                    {...resolved}
                    openInNewTab={lnk.openInNewTab}
                    className="link-underline"
                  >
                    {lnk.label}
                  </FooterNavAnchor>
                );
              })}
              {cfg.autoIncludeLocationsColumn &&
                locations.map((loc) => (
                  <Link
                    key={loc.id}
                    href={`/co-so/${encodeURIComponent(loc.code.toLowerCase())}${themeSuffix}`}
                    className="link-underline"
                  >
                    {loc.code}
                  </Link>
                ))}
              {cfg.showAdminLink && (
                <Link href="/admin" className="footer-admin-link link-underline">
                  Quản trị CMS
                </Link>
              )}
            </nav>

            <div className="editorial-footer-compact-contact tabular-nums">
              {cfg.showContactBlock && siteConfig.contactPhone && (
                <a
                  href={`tel:${siteConfig.contactPhone.replace(/\s+/g, '')}`}
                  className="link-underline"
                >
                  <Phone
                    size={13}
                    aria-hidden="true"
                    style={{ display: 'inline', marginRight: '5px', verticalAlign: '-2px' }}
                  />
                  {siteConfig.contactPhone}
                </a>
              )}
              {cfg.showContactBlock && siteConfig.contactEmail && (
                <span>{siteConfig.contactEmail}</span>
              )}
              {activeSocials.length > 0 && (
                <div className="footer-socials-row is-compact" aria-label="Mạng xã hội">
                  {activeSocials.map((soc) => (
                    <a
                      key={soc.key}
                      href={soc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="footer-social-pill"
                      aria-label={soc.label}
                    >
                      {soc.short}
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>

          <hr className="editorial-footer-rule" />

          <div className="editorial-footer-compact-bottom">
            <span>{copyrightLine}</span>
            {cfg.showBackToTop && (
              <a href="#top" className="editorial-btn-back-top">
                Đầu trang ↑
              </a>
            )}
          </div>
        </div>
      </footer>
    );
  } else if (cfg.layout === 'cta_split') {
    footerEl = (
      <footer className={footerClasses} style={footerToneStyle}>
        <div className="container editorial-footer-inner">
          {cfg.ctaBanner.enabled && (cfg.ctaBanner.title || cfg.ctaBanner.buttonLabel) && (
            <div className="footer-cta-split-band">
              <div className="footer-cta-split-copy">
                {cfg.ctaBanner.title && (
                  <h2 className="footer-cta-split-title">{cfg.ctaBanner.title}</h2>
                )}
                {cfg.ctaBanner.subtitle && (
                  <p className="footer-cta-split-sub">{cfg.ctaBanner.subtitle}</p>
                )}
              </div>
              {cfg.ctaBanner.buttonLabel && ctaResolved.href && (
                <FooterNavAnchor {...ctaResolved} className="footer-cta-split-btn">
                  <span>{cfg.ctaBanner.buttonLabel}</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </FooterNavAnchor>
              )}
            </div>
          )}

          <div className="footer-multi-grid">
            {brandBlock}
            {linkColumnsNodes}
            {contactBlock}
          </div>

          <hr className="editorial-footer-rule" />

          <div className="footer-bottom-bar">
            <span className="footer-copyright-line">{copyrightLine}</span>
            {cfg.showBackToTop && (
              <a href="#top" className="editorial-btn-back-top">
                <ArrowUp size={13} aria-hidden="true" style={{ marginRight: '4px' }} />
                <span>Trở về đầu trang</span>
              </a>
            )}
          </div>
        </div>
      </footer>
    );
  } else if (cfg.layout === 'multi_column') {
    footerEl = (
      <footer className={footerClasses} style={footerToneStyle}>
        <div className="container editorial-footer-inner">
          <div className="footer-multi-grid">
            {brandBlock}
            {linkColumnsNodes}
            {contactBlock}
          </div>

          <hr className="editorial-footer-rule" />

          <div className="footer-bottom-bar">
            <span className="footer-copyright-line">{copyrightLine}</span>
            {cfg.showBackToTop && (
              <a href="#top" className="editorial-btn-back-top">
                <ArrowUp size={13} aria-hidden="true" style={{ marginRight: '4px' }} />
                <span>Trở về đầu trang</span>
              </a>
            )}
          </div>
        </div>
      </footer>
    );
  } else {
    // Default: editorial_giant
    footerEl = (
      <footer className={footerClasses} style={footerToneStyle}>
        <div className="container editorial-footer-inner">
          <div className="footer-multi-grid">
            {brandBlock}
            {linkColumnsNodes}
            {contactBlock}
          </div>

          <hr className="editorial-footer-rule" />

          <div className="editorial-footer-bottom reveal-on-scroll">
            {cfg.showGiantWordmark ? (
              <div className="editorial-giant-wordmark-wrap">
                <div className="editorial-giant-wordmark">{siteConfig.brandName}</div>
                <div className="footer-copyright-line" style={{ marginTop: '0.5rem' }}>
                  {copyrightLine}
                </div>
              </div>
            ) : (
              <span className="footer-copyright-line">{copyrightLine}</span>
            )}
            {cfg.showBackToTop && (
              <a href="#top" className="editorial-btn-back-top">
                Trở về đầu trang
              </a>
            )}
          </div>
        </div>
      </footer>
    );
  }

  return studioWrapper ? <>{studioWrapper(footerEl)}</> : footerEl;
}
