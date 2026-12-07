import Link from 'next/link';
import type React from 'react';
import { ArrowRight, Phone, Settings } from 'lucide-react';
import {
  resolveChromeHref,
  resolveEffectiveHeaderConfig,
  type SiteHeaderConfig,
} from '@/lib/chrome-config';
import { sanitizeUrl } from '@/lib/format';
import { THEME_PRESETS } from '@/lib/themes';
import type { MergedLocation, SiteConfig, ThemeTokens } from '@/lib/types';
import { SiteHeaderMobileNav } from './SiteHeaderMobileNav';

interface SiteHeaderProps {
  siteConfig: SiteConfig;
  locations: MergedLocation[];
  theme: ThemeTokens;
  headerConfig?: SiteHeaderConfig;
  activePath?: string;
  previewThemeId?: string | null;
  basePathForPreview?: string;
  variant?: 'overlay' | 'solid';
  studioWrapper?: (node: React.ReactNode) => React.ReactNode;
}

function HeaderNavAnchor({
  href,
  isExternal,
  isHash,
  isTel,
  openInNewTab,
  className,
  children,
}: {
  href: string;
  isExternal: boolean;
  isHash: boolean;
  isTel: boolean;
  openInNewTab?: boolean;
  className: string;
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
      >
        {children}
      </a>
    );
  }
  if (isHash || isTel) {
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

export function SiteHeader({
  siteConfig,
  locations,
  theme,
  headerConfig,
  activePath = '/',
  previewThemeId,
  basePathForPreview = '/',
  variant = 'solid',
  studioWrapper,
}: SiteHeaderProps) {
  const cfg = headerConfig ?? resolveEffectiveHeaderConfig(siteConfig);
  const themeSuffix = previewThemeId ? `?theme=${encodeURIComponent(previewThemeId)}` : '';
  const themeList = Object.values(THEME_PRESETS);

  // Chỉ sử dụng nền trong suốt chữ trắng (.is-overlay) khi đang đặt trên Hero full-bleed
  const requestedSurface = cfg.surfaceMode === 'auto' ? variant : cfg.surfaceMode;
  const effectiveSurface =
    requestedSurface === 'overlay' && variant !== 'overlay' ? 'solid' : requestedSurface;
  const isOverlay = effectiveSurface === 'overlay';
  const isSticky = cfg.sticky && !isOverlay;

  const safeLogoUrl = sanitizeUrl(cfg.logoUrl);
  const ctaResolved = resolveChromeHref(cfg.cta.href, previewThemeId, activePath);
  const annResolved = resolveChromeHref(cfg.announcement.linkHref, previewThemeId, activePath);

  const showAnnouncementTier =
    cfg.layout === 'two_tier_announcement' || cfg.announcement.enabled;

  const navClassName = 'editorial-main-nav';

  const brandNode = (
    <Link href={`/${themeSuffix}`} className="site-header-brand">
      {safeLogoUrl ? (
        <img
          src={safeLogoUrl}
          alt={cfg.logoAlt || siteConfig.brandName}
          className="site-header-logo-img"
          style={{ height: `${cfg.logoHeightPx}px` }}
        />
      ) : (
        <span className="editorial-wordmark">{siteConfig.brandName}</span>
      )}
      {cfg.showTagline && siteConfig.tagline && (
        <span className="site-header-tagline">{siteConfig.tagline}</span>
      )}
    </Link>
  );

  const navNode = (
    <nav className={navClassName} aria-label="Điều hướng chính">
      {cfg.navItems.map((item) => {
        const resolved = resolveChromeHref(item.href, previewThemeId, activePath);
        if (!resolved.href) return null;
        const baseRaw = item.href.split('#')[0].split('?')[0];
        const isActive =
          Boolean(baseRaw) &&
          (activePath === baseRaw || (baseRaw !== '/' && activePath.startsWith(baseRaw)));
        return (
          <HeaderNavAnchor
            key={item.id}
            {...resolved}
            openInNewTab={item.openInNewTab}
            className={`link-underline ${isActive ? 'is-active' : ''}`}
          >
            {item.label}
          </HeaderNavAnchor>
        );
      })}

      {cfg.autoIncludeLocations &&
        locations.map((loc) => {
          const locPath = `/co-so/${loc.code.toLowerCase()}`;
          const isActive = activePath === locPath;
          return (
            <Link
              key={loc.id}
              href={`/co-so/${encodeURIComponent(loc.code.toLowerCase())}${themeSuffix}`}
              className={`link-underline ${isActive ? 'is-active' : ''}`}
            >
              {loc.code}
            </Link>
          );
        })}
    </nav>
  );

  const actionsNode = (
    <div className="editorial-header-right">
      {cfg.showPhone && siteConfig.contactPhone && (
        <a
          href={`tel:${siteConfig.contactPhone.replace(/\s+/g, '')}`}
          className="site-header-phone link-underline tabular-nums"
        >
          <Phone size={13} aria-hidden="true" />
          <span>{siteConfig.contactPhone}</span>
        </a>
      )}

      {cfg.cta.enabled && cfg.cta.label && ctaResolved.href && (
        <HeaderNavAnchor
          {...ctaResolved}
          className={`site-header-cta is-cta-${cfg.cta.style}${isOverlay ? ' is-overlay' : ''}`}
        >
          <span>{cfg.cta.label}</span>
          <ArrowRight size={13} aria-hidden="true" className="btn-arrow" />
        </HeaderNavAnchor>
      )}

      {cfg.showAdminLink && (
        <Link href="/admin" className={`editorial-admin-pill ${isOverlay ? 'is-overlay' : ''}`}>
          <Settings size={14} aria-hidden="true" />
          <span>Quản trị CMS</span>
        </Link>
      )}

      <SiteHeaderMobileNav
        brandName={siteConfig.brandName}
        tagline={siteConfig.tagline}
        headerConfig={cfg}
        locations={locations}
        theme={theme}
        activePath={activePath}
        previewThemeId={previewThemeId}
        basePathForPreview={basePathForPreview}
        contactPhone={siteConfig.contactPhone}
        isOverlay={isOverlay}
      />
    </div>
  );

  const headerInner =
    cfg.layout === 'classic_left' ? (
      <div className="container site-header-row is-classic-left">
        <div className="site-header-left-group">
          {brandNode}
          {navNode}
        </div>
        {actionsNode}
      </div>
    ) : cfg.layout === 'centered_logo' ? (
      <div className="container editorial-header-inner is-centered-logo">
        <div className="site-header-nav-slot-left">{navNode}</div>
        <div className="site-header-brand-slot-center">{brandNode}</div>
        {actionsNode}
      </div>
    ) : cfg.layout === 'minimal_glass' ? (
      <div className="container site-header-glass-wrap">
        <div className="site-header-glass-pill">
          {brandNode}
          {navNode}
          {actionsNode}
        </div>
      </div>
    ) : (
      <div className="container editorial-header-inner">
        {brandNode}
        {navNode}
        {actionsNode}
      </div>
    );

  const headerClasses = [
    'site-header',
    `is-layout-${cfg.layout}`,
    `is-surface-${effectiveSurface}`,
    isOverlay ? 'is-overlay' : '',
    isSticky ? 'is-sticky' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const headerElement = (
    <header className={headerClasses}>
      {showAnnouncementTier && (
        <div className={`site-announcement-bar ${isOverlay ? 'is-overlay' : ''}`}>
          <div className="container site-announcement-inner">
            <div className="site-announcement-copy">
              {cfg.announcement.badge && (
                <span className="site-announcement-badge">{cfg.announcement.badge}</span>
              )}
              <span className="site-announcement-text">
                {cfg.announcement.text || siteConfig.tagline}
              </span>
              {cfg.announcement.linkLabel && annResolved.href && (
                <HeaderNavAnchor {...annResolved} className="site-announcement-link link-underline">
                  {cfg.announcement.linkLabel} →
                </HeaderNavAnchor>
              )}
            </div>

            {cfg.layout === 'two_tier_announcement' && (
              <div className="site-announcement-utility tabular-nums">
                {siteConfig.contactPhone && (
                  <a
                    href={`tel:${siteConfig.contactPhone.replace(/\s+/g, '')}`}
                    className="link-underline"
                  >
                    Hotline: {siteConfig.contactPhone}
                  </a>
                )}
                {siteConfig.contactAddress && (
                  <span className="site-announcement-addr">{siteConfig.contactAddress}</span>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {headerInner}

      {cfg.showThemeSwitcher && (
        <div className={`theme-switcher-bar ${isOverlay ? 'is-overlay' : ''}`}>
          <div className="container theme-switcher-inner">
            <span>
              Giao diện: <strong>{theme.name}</strong>
            </span>
            <div className="theme-pills" role="group" aria-label="Xem thử nhanh nhiều giao diện">
              {themeList.map((preset) => {
                const active = theme.id === preset.id;
                return (
                  <Link
                    key={preset.id}
                    href={`${basePathForPreview}?theme=${preset.id}`}
                    className={`theme-pill ${active ? 'is-active' : ''}`}
                  >
                    {preset.name}
                  </Link>
                );
              })}
              {previewThemeId && (
                <Link href={basePathForPreview} className="theme-pill">
                  Về mặc định CMS
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );

  return studioWrapper ? <>{studioWrapper(headerElement)}</> : headerElement;
}
