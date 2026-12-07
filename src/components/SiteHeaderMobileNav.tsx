'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Menu, Phone, Settings, X } from 'lucide-react';
import { resolveChromeHref, type SiteHeaderConfig } from '@/lib/chrome-config';
import { sanitizeUrl } from '@/lib/format';
import { THEME_PRESETS, themeToCssVariables } from '@/lib/themes';
import type { MergedLocation, ThemeTokens } from '@/lib/types';

interface SiteHeaderMobileNavProps {
  brandName: string;
  tagline?: string;
  headerConfig: SiteHeaderConfig;
  locations: MergedLocation[];
  theme: ThemeTokens;
  activePath: string;
  previewThemeId?: string | null;
  basePathForPreview: string;
  contactPhone?: string;
  isOverlay?: boolean;
}

function emptySubscribe() {
  return () => {};
}

export function SiteHeaderMobileNav({
  brandName,
  tagline,
  headerConfig,
  locations,
  theme,
  activePath,
  previewThemeId,
  basePathForPreview,
  contactPhone,
  isOverlay = false,
}: SiteHeaderMobileNavProps) {
  const [open, setOpen] = useState(false);
  const drawerId = useId();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const wasOpenRef = useRef(false);
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  useEffect(() => {
    if (open) {
      wasOpenRef.current = true;
      const rafId = window.requestAnimationFrame(() => {
        closeBtnRef.current?.focus();
      });
      return () => window.cancelAnimationFrame(rafId);
    }
    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      triggerRef.current?.focus();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const safeLogoUrl = sanitizeUrl(headerConfig.logoUrl);
  const themeSuffix = previewThemeId ? `?theme=${encodeURIComponent(previewThemeId)}` : '';
  const themeVars = themeToCssVariables(theme) as React.CSSProperties;
  const themeList = Object.values(THEME_PRESETS);

  const ctaTarget = resolveChromeHref(headerConfig.cta.href, previewThemeId, activePath);
  const annTarget = resolveChromeHref(headerConfig.announcement.linkHref, previewThemeId, activePath);

  const drawerNode =
    open && isClient
      ? createPortal(
          <div
            className="mobile-nav-portal-root"
            data-theme={theme.id}
            data-color-mode={theme.colorMode}
            style={themeVars}
          >
            <div
              className="mobile-nav-backdrop"
              aria-hidden="true"
              onClick={() => setOpen(false)}
            />
            <aside
              id={drawerId}
              className="mobile-nav-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Menu điều hướng"
            >
              <div className="mobile-nav-head">
                <div className="mobile-nav-brand">
                  {safeLogoUrl ? (
                    <img
                      src={safeLogoUrl}
                      alt={headerConfig.logoAlt || brandName}
                      style={{
                        height: `${Math.min(40, headerConfig.logoHeightPx)}px`,
                        width: 'auto',
                        objectFit: 'contain',
                      }}
                    />
                  ) : (
                    <span className="editorial-wordmark" style={{ fontSize: '1.35rem' }}>
                      {brandName}
                    </span>
                  )}
                  {headerConfig.showTagline && tagline && (
                    <span className="mobile-nav-tagline">{tagline}</span>
                  )}
                </div>
                <button
                  ref={closeBtnRef}
                  type="button"
                  className="mobile-nav-close"
                  aria-label="Đóng menu điều hướng"
                  onClick={() => setOpen(false)}
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </div>

              <div className="mobile-nav-body">
                {headerConfig.announcement.enabled && headerConfig.announcement.text && (
                  <div className="mobile-nav-announcement">
                    {headerConfig.announcement.badge && (
                      <span className="site-announcement-badge">{headerConfig.announcement.badge}</span>
                    )}
                    <p style={{ margin: 0 }}>{headerConfig.announcement.text}</p>
                    {headerConfig.announcement.linkLabel && annTarget.href && (
                      annTarget.isExternal || annTarget.isHash || annTarget.isTel ? (
                        <a
                          href={annTarget.href}
                          target={annTarget.isExternal ? '_blank' : undefined}
                          rel={annTarget.isExternal ? 'noopener noreferrer' : undefined}
                          className="mobile-nav-ann-link"
                          onClick={() => setOpen(false)}
                        >
                          {headerConfig.announcement.linkLabel} →
                        </a>
                      ) : (
                        <Link
                          href={annTarget.href}
                          className="mobile-nav-ann-link"
                          onClick={() => setOpen(false)}
                        >
                          {headerConfig.announcement.linkLabel} →
                        </Link>
                      )
                    )}
                  </div>
                )}

                <nav className="mobile-nav-links" aria-label="Điều hướng di động">
                  {headerConfig.navItems.map((item) => {
                    const resolved = resolveChromeHref(item.href, previewThemeId, activePath);
                    if (!resolved.href) return null;
                    const baseRaw = item.href.split('#')[0].split('?')[0];
                    const isActive =
                      baseRaw &&
                      (activePath === baseRaw || (baseRaw !== '/' && activePath.startsWith(baseRaw)));

                    if (resolved.isExternal || item.openInNewTab) {
                      return (
                        <a
                          key={item.id}
                          href={resolved.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`mobile-nav-link${isActive ? ' is-active' : ''}`}
                          onClick={() => setOpen(false)}
                        >
                          <span>{item.label}</span>
                        </a>
                      );
                    }
                    if (resolved.isHash || resolved.isTel) {
                      return (
                        <a
                          key={item.id}
                          href={resolved.href}
                          className={`mobile-nav-link${isActive ? ' is-active' : ''}`}
                          onClick={() => setOpen(false)}
                        >
                          <span>{item.label}</span>
                        </a>
                      );
                    }
                    return (
                      <Link
                        key={item.id}
                        href={resolved.href}
                        className={`mobile-nav-link${isActive ? ' is-active' : ''}`}
                        onClick={() => setOpen(false)}
                      >
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}

                  {headerConfig.autoIncludeLocations && locations.length > 0 && (
                    <div className="mobile-nav-loc-group">
                      <div className="mobile-nav-section-label">Cơ sở The 18th Place</div>
                      {locations.map((loc) => {
                        const locPath = `/co-so/${encodeURIComponent(loc.code.toLowerCase())}`;
                        const isActive = activePath === `/co-so/${loc.code.toLowerCase()}`;
                        return (
                          <Link
                            key={loc.id}
                            href={`${locPath}${themeSuffix}`}
                            className={`mobile-nav-link is-sub${isActive ? ' is-active' : ''}`}
                            onClick={() => setOpen(false)}
                          >
                            <span>
                              {loc.name} ({loc.code})
                            </span>
                            <span className="mobile-nav-count tabular-nums">
                              {loc.mergedSpaces.length} phòng
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </nav>

                <div className="mobile-nav-actions">
                  {headerConfig.cta.enabled && headerConfig.cta.label && ctaTarget.href && (
                    ctaTarget.isExternal ? (
                      <a
                        href={ctaTarget.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`site-header-cta is-cta-${headerConfig.cta.style}`}
                        onClick={() => setOpen(false)}
                      >
                        <span>{headerConfig.cta.label}</span>
                        <ArrowRight size={14} aria-hidden="true" />
                      </a>
                    ) : ctaTarget.isHash || ctaTarget.isTel ? (
                      <a
                        href={ctaTarget.href}
                        className={`site-header-cta is-cta-${headerConfig.cta.style}`}
                        onClick={() => setOpen(false)}
                      >
                        <span>{headerConfig.cta.label}</span>
                        <ArrowRight size={14} aria-hidden="true" />
                      </a>
                    ) : (
                      <Link
                        href={ctaTarget.href}
                        className={`site-header-cta is-cta-${headerConfig.cta.style}`}
                        onClick={() => setOpen(false)}
                      >
                        <span>{headerConfig.cta.label}</span>
                        <ArrowRight size={14} aria-hidden="true" />
                      </Link>
                    )
                  )}

                  {headerConfig.showPhone && contactPhone && (
                    <a
                      href={`tel:${contactPhone.replace(/\s+/g, '')}`}
                      className="mobile-nav-utility-btn tabular-nums"
                      onClick={() => setOpen(false)}
                    >
                      <Phone size={15} aria-hidden="true" />
                      <span>Gọi {contactPhone}</span>
                    </a>
                  )}

                  {headerConfig.showAdminLink && (
                    <Link
                      href="/admin"
                      className="mobile-nav-utility-btn"
                      onClick={() => setOpen(false)}
                    >
                      <Settings size={15} aria-hidden="true" />
                      <span>Quản trị CMS</span>
                    </Link>
                  )}
                </div>

                {headerConfig.showThemeSwitcher && (
                  <div className="mobile-nav-themes">
                    <div className="mobile-nav-section-label">
                      Giao diện: <strong>{theme.name}</strong>
                    </div>
                    <div className="theme-pills" role="group" aria-label="Chuyển nhanh giao diện">
                      {themeList.map((preset) => (
                        <Link
                          key={preset.id}
                          href={`${basePathForPreview}?theme=${preset.id}`}
                          className={`theme-pill${theme.id === preset.id ? ' is-active' : ''}`}
                          onClick={() => setOpen(false)}
                        >
                          {preset.name}
                        </Link>
                      ))}
                      {previewThemeId && (
                        <Link
                          href={basePathForPreview}
                          className="theme-pill"
                          onClick={() => setOpen(false)}
                        >
                          Về mặc định CMS
                        </Link>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </aside>
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`site-header-mobile-trigger${isOverlay ? ' is-overlay' : ''}`}
        aria-expanded={open}
        aria-controls={drawerId}
        aria-label={open ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
        onClick={() => setOpen((v) => !v)}
      >
        <Menu size={20} aria-hidden="true" />
      </button>
      {drawerNode}
    </>
  );
}
