import Link from 'next/link';
import type React from 'react';
import { ArrowRight, ArrowUp, Clock, Mail, MapPin, Phone, Settings } from 'lucide-react';
import {
  formatFooterCopyright,
  resolveChromeHref,
  resolveEffectiveFooterConfig,
  type SiteFooterConfig,
} from '@/lib/chrome-config';
import { cx } from '@/lib/cx';
import { sanitizeUrl } from '@/lib/format';
import { BRAND_TONE_VARIABLES } from '@/lib/themes';
import type { FooterTone, MergedLocation, SiteConfig } from '@/lib/types';
import { SmartLink } from './SiteSection';
import { buttonClass, containerClass, dividerClass, linkClass, metaClass, revealClass } from './site-ui';

interface SiteFooterProps {
  siteConfig: SiteConfig;
  locations: MergedLocation[];
  footerConfig?: SiteFooterConfig;
  activePath?: string;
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

/** Nền chân trang. accent_dark dùng chế độ tối với màu thương hiệu làm nền. */
const FOOTER_SURFACE: Record<FooterTone, string> = {
  surface: 'border-t border-base-200 bg-white text-base-900 dark:border-base-800 dark:bg-base-950 dark:text-base-50',
  surface_alt: 'border-t border-base-200 bg-base-100 text-base-900 dark:border-base-800 dark:bg-base-900 dark:text-base-50',
  accent_dark: 'bg-base-900 text-base-50',
};

const wordmarkClass = 'font-heading text-3xl leading-tight tracking-tight';
const logoClass = 'mb-2 max-h-11 w-auto object-contain';
const colHeadingClass = 'mb-3 text-xs font-bold tracking-wider uppercase';
const colLinksClass = 'flex flex-col items-start gap-2 text-sm text-base-600 dark:text-base-400';
const colLinkClass = cx(linkClass, 'hover:text-base-900 dark:hover:text-base-50');
const socialPillClass =
  'inline-flex min-h-8 items-center justify-center rounded-full border border-base-300 bg-base-900/5 px-3 text-xs font-semibold transition-colors hover:border-brand-700 hover:bg-brand-700/10 dark:border-base-700 dark:bg-base-50/5 dark:hover:border-base-50 dark:hover:bg-base-50/15';
const adminLinkClass = cx(linkClass, 'inline-flex items-center gap-1.5 text-sm font-semibold text-brand-800 dark:text-brand-300');
const copyrightClass = 'text-xs text-base-600 dark:text-base-400';
const backToTopClass = buttonClass('primary', 'sm', 'whitespace-nowrap');

export function SiteFooter({
  siteConfig,
  locations,
  footerConfig,
  activePath = '/',
  studioWrapper,
}: SiteFooterProps) {
  const cfg = footerConfig ?? resolveEffectiveFooterConfig(siteConfig);
  const isAccentDark = cfg.tone === 'accent_dark';

  const safeLogoUrl = sanitizeUrl(cfg.logoUrl);
  const copyrightLine = formatFooterCopyright(cfg.copyrightText, siteConfig.brandName);
  const ctaResolved = resolveChromeHref(cfg.ctaBanner.buttonHref, activePath);
  const phoneHref = siteConfig.contactPhone ? `tel:${siteConfig.contactPhone.replace(/\s+/g, '')}` : '';

  const activeSocials = SOCIAL_META.map((item) => ({
    ...item,
    url: sanitizeUrl(cfg.socials[item.key]),
  })).filter((s) => Boolean(s.url));

  const logoOrWordmark = safeLogoUrl ? (
    <img src={safeLogoUrl} alt={siteConfig.brandName} className={logoClass} />
  ) : (
    <div className={wordmarkClass}>{siteConfig.brandName}</div>
  );

  const socialsRow = (compact: boolean) =>
    activeSocials.length > 0 && (
      <div className={cx('flex flex-wrap gap-2', !compact && 'mt-4')} aria-label="Mạng xã hội">
        {activeSocials.map((soc) => (
          <a
            key={soc.key}
            href={soc.url}
            target="_blank"
            rel="noopener noreferrer"
            className={socialPillClass}
            aria-label={compact ? soc.label : `${soc.label} của ${siteConfig.brandName}`}
            title={soc.label}
          >
            {soc.short}
          </a>
        ))}
      </div>
    );

  const brandBlock = (
    <div className="min-w-0 sm:col-span-2 lg:col-span-1">
      {logoOrWordmark}
      {siteConfig.tagline && <div className={cx(metaClass, 'mt-1 text-xs')}>{siteConfig.tagline}</div>}
      {cfg.description && <div className={cx(metaClass, 'mt-4 max-w-prose text-xs')}>{cfg.description}</div>}
      {socialsRow(false)}
    </div>
  );

  const contactBlock = cfg.showContactBlock && (
    <div className="min-w-0">
      <div className={colHeadingClass}>Liên hệ &amp; Lễ tân</div>
      <div className={cx(metaClass, 'space-y-2')}>
        {siteConfig.contactAddress && (
          <div className="flex items-start gap-2">
            <MapPin size={14} aria-hidden="true" className="mt-1 shrink-0" />
            <span>{siteConfig.contactAddress}</span>
          </div>
        )}
        {siteConfig.contactEmail && (
          <div className="flex items-start gap-2">
            <Mail size={14} aria-hidden="true" className="mt-1 shrink-0" />
            <a href={`mailto:${siteConfig.contactEmail}`} className={linkClass}>
              {siteConfig.contactEmail}
            </a>
          </div>
        )}
      </div>

      {siteConfig.contactPhone && (
        <div className="mt-5 tabular-nums">
          <a href={phoneHref} className={cx(linkClass, 'inline-flex items-center gap-1.5 font-semibold')}>
            <Phone size={13} aria-hidden="true" />
            {siteConfig.contactPhone}
          </a>
        </div>
      )}

      {cfg.supportHours && (
        <div className={cx(metaClass, 'mt-2 flex items-start gap-1.5 text-xs')}>
          <Clock size={13} aria-hidden="true" className="mt-0.5 shrink-0" />
          <span>{cfg.supportHours}</span>
        </div>
      )}

      {cfg.showAdminLink && (
        <div className="mt-3">
          <Link href="/admin" className={adminLinkClass}>
            <Settings size={13} aria-hidden="true" />
            <span>Quản trị →</span>
          </Link>
        </div>
      )}
    </div>
  );

  const linkColumns = (
    <>
      {cfg.columns.map((col) => (
        <div key={col.id} className="min-w-0">
          <div className={colHeadingClass}>{col.heading}</div>
          <nav className={colLinksClass} aria-label={col.heading}>
            {col.links.map((lnk) => (
              <SmartLink
                key={lnk.id}
                link={resolveChromeHref(lnk.href, activePath)}
                openInNewTab={lnk.openInNewTab}
                className={colLinkClass}
              >
                {lnk.label}
              </SmartLink>
            ))}
          </nav>
        </div>
      ))}

      {cfg.autoIncludeLocationsColumn && (
        <div className="min-w-0">
          <div className={colHeadingClass}>Cơ sở</div>
          <nav className={colLinksClass} aria-label="Danh sách cơ sở">
            {locations.map((loc) => (
              <Link
                key={loc.id}
                href={`/co-so/${encodeURIComponent(loc.code.toLowerCase())}`}
                className={colLinkClass}
              >
                {loc.name} ({loc.code}) — {loc.mergedSpaces.length} phòng
              </Link>
            ))}
            {locations.length === 0 && <span className="text-sm">Hiện chưa có cơ sở đang mở bán trực tuyến.</span>}
          </nav>
        </div>
      )}
    </>
  );

  const multiGrid = (
    <div className="grid grid-cols-1 gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-[minmax(14rem,1.35fr)]">
      {brandBlock}
      {linkColumns}
      {contactBlock}
    </div>
  );

  const backToTop = (label: string, withIcon: boolean) =>
    cfg.showBackToTop && (
      <a href="#top" className={backToTopClass}>
        {withIcon && <ArrowUp size={13} aria-hidden="true" />}
        <span>{label}</span>
      </a>
    );

  const bottomBar = (
    <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
      <span className={copyrightClass}>{copyrightLine}</span>
      {backToTop('Trở về đầu trang', true)}
    </div>
  );

  const rule = <hr className={cx('mt-8 border-t', dividerClass)} />;

  let body: React.ReactNode;

  if (cfg.layout === 'minimal_compact') {
    const flatLinks = cfg.columns.flatMap((c) => c.links).slice(0, 6);
    body = (
      <div className={cx(containerClass(), 'py-7')}>
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div>
            {logoOrWordmark}
            {siteConfig.tagline && <div className={cx(metaClass, 'mt-1 text-xs')}>{siteConfig.tagline}</div>}
          </div>

          <nav className="flex flex-wrap items-center gap-x-5 gap-y-3 text-sm" aria-label="Liên kết chân trang">
            {flatLinks.map((lnk) => (
              <SmartLink
                key={lnk.id}
                link={resolveChromeHref(lnk.href, activePath)}
                openInNewTab={lnk.openInNewTab}
                className={linkClass}
              >
                {lnk.label}
              </SmartLink>
            ))}
            {cfg.autoIncludeLocationsColumn &&
              locations.map((loc) => (
                <Link key={loc.id} href={`/co-so/${encodeURIComponent(loc.code.toLowerCase())}`} className={linkClass}>
                  {loc.code}
                </Link>
              ))}
            {cfg.showAdminLink && (
              <Link href="/admin" className={adminLinkClass}>
                Quản trị
              </Link>
            )}
          </nav>

          <div className={cx(metaClass, 'flex flex-wrap items-center gap-x-4 gap-y-3 tabular-nums')}>
            {cfg.showContactBlock && siteConfig.contactPhone && (
              <a href={phoneHref} className={cx(linkClass, 'inline-flex items-center gap-1.5')}>
                <Phone size={13} aria-hidden="true" />
                {siteConfig.contactPhone}
              </a>
            )}
            {cfg.showContactBlock && siteConfig.contactEmail && <span>{siteConfig.contactEmail}</span>}
            {socialsRow(true)}
          </div>
        </div>

        <hr className={cx('mt-6 border-t', dividerClass)} />

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <span className={copyrightClass}>{copyrightLine}</span>
          {backToTop('Đầu trang ↑', false)}
        </div>
      </div>
    );
  } else if (cfg.layout === 'cta_split' || cfg.layout === 'multi_column') {
    const showCta =
      cfg.layout === 'cta_split' && cfg.ctaBanner.enabled && (cfg.ctaBanner.title || cfg.ctaBanner.buttonLabel);
    body = (
      <div className={cx(containerClass(), 'pt-12 pb-14')}>
        {showCta && (
          <div
            className={cx(
              'mb-10 flex flex-wrap items-center justify-between gap-6 rounded-2xl px-7 py-6',
              isAccentDark ? 'border border-base-50/25 bg-base-50/5' : 'bg-brand-800 text-brand-50',
            )}
          >
            <div className="max-w-2xl">
              {cfg.ctaBanner.title && (
                <h2 className="font-heading text-2xl leading-snug sm:text-3xl">{cfg.ctaBanner.title}</h2>
              )}
              {cfg.ctaBanner.subtitle && <p className="mt-1.5 text-sm opacity-90">{cfg.ctaBanner.subtitle}</p>}
            </div>
            {cfg.ctaBanner.buttonLabel && (
              <SmartLink link={ctaResolved} className={buttonClass('inverse', 'md', 'whitespace-nowrap')}>
                <span>{cfg.ctaBanner.buttonLabel}</span>
                <ArrowRight size={15} aria-hidden="true" />
              </SmartLink>
            )}
          </div>
        )}
        {multiGrid}
        {rule}
        {bottomBar}
      </div>
    );
  } else {
    // Mặc định: editorial_giant
    body = (
      <div className={cx(containerClass(), 'pt-12 pb-14')}>
        {multiGrid}
        {rule}
        <div data-reveal className={cx(revealClass, 'mt-6 flex items-end justify-between gap-6')}>
          {cfg.showGiantWordmark ? (
            <div className="min-w-0 overflow-hidden">
              <div className="font-heading text-5xl leading-none tracking-tighter whitespace-nowrap text-brand-800 sm:text-7xl lg:text-9xl dark:text-base-50">
                {siteConfig.brandName}
              </div>
              <div className={cx(copyrightClass, 'mt-2')}>{copyrightLine}</div>
            </div>
          ) : (
            <span className={copyrightClass}>{copyrightLine}</span>
          )}
          {backToTop('Trở về đầu trang', false)}
        </div>
      </div>
    );
  }

  const footerEl = (
    <footer
      className={FOOTER_SURFACE[cfg.tone]}
      data-color-mode={isAccentDark ? 'dark' : undefined}
      style={isAccentDark ? (BRAND_TONE_VARIABLES as React.CSSProperties) : undefined}
    >
      {body}
    </footer>
  );

  return studioWrapper ? <>{studioWrapper(footerEl)}</> : footerEl;
}
