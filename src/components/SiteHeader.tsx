import Link from 'next/link';
import type React from 'react';
import { ArrowRight, Phone, Settings } from 'lucide-react';
import { resolveChromeHref, resolveEffectiveHeaderConfig, type SiteHeaderConfig } from '@/lib/chrome-config';
import { cx } from '@/lib/cx';
import { sanitizeUrl } from '@/lib/format';
import { BRAND_TONE_VARIABLES } from '@/lib/themes';
import type { MergedLocation, SiteConfig, ThemeTokens } from '@/lib/types';
import {
  announcementBadgeClass,
  headerCtaClass,
  headerPillClass,
  navLinkClass,
  wordmarkClass,
  type HeaderTone,
} from './header-ui';
import { SiteHeaderMobileNav } from './SiteHeaderMobileNav';
import { SmartLink } from './SiteSection';
import { containerClass } from './site-ui';

interface SiteHeaderProps {
  siteConfig: SiteConfig;
  locations: MergedLocation[];
  theme: ThemeTokens;
  headerConfig?: SiteHeaderConfig;
  activePath?: string;
  variant?: 'overlay' | 'solid';
  studioWrapper?: (node: React.ReactNode) => React.ReactNode;
}

/** Nền và màu chữ của đầu trang theo kiểu nền đã chọn. */
const HEADER_SURFACE: Record<'overlay' | 'solid' | 'tinted' | 'dark_primary', string> = {
  overlay: 'relative z-10 border-b border-white/35 bg-transparent text-stone-50',
  solid:
    'border-b border-base-200 bg-white/95 text-base-900 backdrop-blur-md dark:border-base-800 dark:bg-base-950/95 dark:text-base-50',
  tinted:
    'border-b border-base-200 bg-base-100/95 text-base-900 backdrop-blur-md dark:border-base-800 dark:bg-base-900/95 dark:text-base-50',
  dark_primary: 'border-b border-base-50/20 bg-base-900 text-base-50',
};

export function SiteHeader({
  siteConfig,
  locations,
  theme,
  headerConfig,
  activePath = '/',
  variant = 'solid',
  studioWrapper,
}: SiteHeaderProps) {
  const cfg = headerConfig ?? resolveEffectiveHeaderConfig(siteConfig);

  // Chỉ để nền trong suốt chữ sáng khi đầu trang nằm trên ảnh lớn đầu trang.
  const requestedSurface = cfg.surfaceMode === 'auto' ? variant : cfg.surfaceMode;
  const surface = requestedSurface === 'overlay' && variant !== 'overlay' ? 'solid' : requestedSurface;
  const isOverlay = surface === 'overlay';
  const isDarkPrimary = surface === 'dark_primary';
  const isSticky = cfg.sticky && !isOverlay;
  const tone: HeaderTone = isOverlay ? 'photo' : 'default';
  const mutedText = isOverlay ? 'text-stone-50/80' : 'text-base-600 dark:text-base-300';

  const safeLogoUrl = sanitizeUrl(cfg.logoUrl);
  const ctaResolved = resolveChromeHref(cfg.cta.href, activePath);
  const annResolved = resolveChromeHref(cfg.announcement.linkHref, activePath);
  const showAnnouncementTier = cfg.layout === 'two_tier_announcement' || cfg.announcement.enabled;
  const isCenteredLogo = cfg.layout === 'centered_logo';

  const brandNode = (
    <Link
      href="/"
      className={cx('inline-flex min-w-0 flex-col gap-0.5', isCenteredLogo ? 'items-center text-center' : 'items-start')}
    >
      {safeLogoUrl ? (
        <img
          src={safeLogoUrl}
          alt={cfg.logoAlt || siteConfig.brandName}
          className="block w-auto max-w-56 object-contain"
          style={{ height: `${cfg.logoHeightPx}px` }}
        />
      ) : (
        <span className={wordmarkClass}>{siteConfig.brandName}</span>
      )}
      {cfg.showTagline && siteConfig.tagline && (
        <span className={cx('max-w-64 truncate text-[0.7rem] leading-tight', mutedText)}>{siteConfig.tagline}</span>
      )}
    </Link>
  );

  const navNode = (
    <nav
      className={cx('hidden items-center gap-6 text-sm lg:flex', isCenteredLogo ? 'justify-start' : 'justify-center')}
      aria-label="Điều hướng chính"
    >
      {cfg.navItems.map((item) => {
        const resolved = resolveChromeHref(item.href, activePath);
        if (!resolved.href) return null;
        const baseRaw = item.href.split('#')[0].split('?')[0];
        const isActive =
          Boolean(baseRaw) && (activePath === baseRaw || (baseRaw !== '/' && activePath.startsWith(baseRaw)));
        return (
          <SmartLink
            key={item.id}
            link={resolved}
            openInNewTab={item.openInNewTab}
            className={navLinkClass(isActive)}
          >
            {item.label}
          </SmartLink>
        );
      })}

      {cfg.autoIncludeLocations &&
        locations.map((loc) => (
          <Link
            key={loc.id}
            href={`/co-so/${encodeURIComponent(loc.code.toLowerCase())}`}
            className={navLinkClass(activePath === `/co-so/${loc.code.toLowerCase()}`)}
          >
            {loc.code}
          </Link>
        ))}
    </nav>
  );

  const actionsNode = (
    <div className="flex items-center justify-self-end gap-5 text-sm">
      {cfg.showPhone && siteConfig.contactPhone && (
        <a
          href={`tel:${siteConfig.contactPhone.replace(/\s+/g, '')}`}
          className={cx(navLinkClass(false), 'hidden items-center gap-1.5 font-medium whitespace-nowrap tabular-nums lg:inline-flex')}
        >
          <Phone size={13} aria-hidden="true" />
          <span>{siteConfig.contactPhone}</span>
        </a>
      )}

      {cfg.cta.enabled && cfg.cta.label && ctaResolved.href && (
        <SmartLink
          link={ctaResolved}
          className={headerCtaClass(cfg.cta.style, tone, 'group max-sm:hidden whitespace-nowrap')}
        >
          <span>{cfg.cta.label}</span>
          <ArrowRight
            size={13}
            aria-hidden="true"
            className="transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
          />
        </SmartLink>
      )}

      {cfg.showAdminLink && (
        <Link href="/admin" className={headerPillClass(tone, 'hidden lg:inline-flex')}>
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
        contactPhone={siteConfig.contactPhone}
        tone={tone}
      />
    </div>
  );

  const container = containerClass();
  const threeColumns = 'flex items-center justify-between gap-6 lg:grid lg:grid-cols-[1fr_auto_1fr]';

  const headerInner =
    cfg.layout === 'classic_left' ? (
      <div className={cx(container, 'flex min-h-18 items-center justify-between gap-6 py-3.5')}>
        <div className="flex min-w-0 items-center gap-8">
          {brandNode}
          {navNode}
        </div>
        {actionsNode}
      </div>
    ) : isCenteredLogo ? (
      <div className={cx(container, threeColumns, 'min-h-18 py-3.5')}>
        <div className="hidden min-w-0 justify-self-start lg:block">{navNode}</div>
        <div className="lg:justify-self-center">{brandNode}</div>
        {actionsNode}
      </div>
    ) : cfg.layout === 'minimal_glass' ? (
      <div className={cx(container, 'pt-3.5 pb-1.5')}>
        <div
          className={cx(
            threeColumns,
            'rounded-full border px-5 py-2.5 backdrop-blur-md',
            isOverlay
              ? 'border-white/30 bg-stone-950/40'
              : 'border-base-200 bg-white/85 dark:border-base-50/25 dark:bg-base-900/90',
          )}
        >
          {brandNode}
          {navNode}
          {actionsNode}
        </div>
      </div>
    ) : (
      <div className={cx(container, threeColumns, 'min-h-18 py-3.5')}>
        {brandNode}
        {navNode}
        {actionsNode}
      </div>
    );

  const headerElement = (
    <header
      className={cx('relative z-40', HEADER_SURFACE[surface], isSticky && 'sticky top-0')}
      data-color-mode={isDarkPrimary ? 'dark' : undefined}
      style={isDarkPrimary ? BRAND_TONE_VARIABLES : undefined}
    >
      {showAnnouncementTier && (
        <div
          className={cx(
            'border-b py-1.5 text-xs',
            isOverlay
              ? 'border-white/15 bg-stone-950/55 text-stone-50 backdrop-blur-md'
              : 'border-brand-50/15 bg-brand-800 text-brand-50',
          )}
        >
          <div className={cx(container, 'flex flex-wrap items-center justify-between gap-x-5 gap-y-2')}>
            <div className="flex flex-wrap items-center gap-2">
              {cfg.announcement.badge && <span className={announcementBadgeClass}>{cfg.announcement.badge}</span>}
              <span>{cfg.announcement.text || siteConfig.tagline}</span>
              {cfg.announcement.linkLabel && annResolved.href && (
                <SmartLink link={annResolved} className={cx(navLinkClass(false), 'font-semibold whitespace-nowrap')}>
                  {cfg.announcement.linkLabel} →
                </SmartLink>
              )}
            </div>

            {cfg.layout === 'two_tier_announcement' && (
              <div className="flex items-center gap-4 opacity-90 tabular-nums">
                {siteConfig.contactPhone && (
                  <a href={`tel:${siteConfig.contactPhone.replace(/\s+/g, '')}`} className={navLinkClass(false)}>
                    Hotline: {siteConfig.contactPhone}
                  </a>
                )}
                {siteConfig.contactAddress && <span className="opacity-85">{siteConfig.contactAddress}</span>}
              </div>
            )}
          </div>
        </div>
      )}

      {headerInner}
    </header>
  );

  return studioWrapper ? <>{studioWrapper(headerElement)}</> : headerElement;
}
