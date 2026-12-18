'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Menu, Phone, Settings, X } from 'lucide-react';
import type React from 'react';
import { resolveChromeHref, type SiteHeaderConfig } from '@/lib/chrome-config';
import { cx } from '@/lib/cx';
import { sanitizeUrl } from '@/lib/format';
import { themeToCssVariables } from '@/lib/themes';
import type { MergedLocation, ThemeTokens } from '@/lib/types';
import {
  announcementBadgeClass,
  headerCtaClass,
  headerPillClass,
  wordmarkClass,
  type HeaderTone,
} from './header-ui';
import { SmartLink } from './SiteSection';
import { brandTextClass, buttonClass } from './site-ui';

interface SiteHeaderMobileNavProps {
  brandName: string;
  tagline?: string;
  headerConfig: SiteHeaderConfig;
  locations: MergedLocation[];
  theme: ThemeTokens;
  activePath: string;
  contactPhone?: string;
  tone?: HeaderTone;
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
  contactPhone,
  tone = 'default',
}: SiteHeaderMobileNavProps) {
  const [open, setOpen] = useState(false);
  const drawerId = useId();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const drawerRef = useRef<HTMLElement | null>(null);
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
        return;
      }
      if (e.key === 'Tab' && drawerRef.current) {
        const focusables = drawerRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const safeLogoUrl = sanitizeUrl(headerConfig.logoUrl);
  const themeVars = themeToCssVariables(theme) as React.CSSProperties;
  const close = () => setOpen(false);

  const ctaTarget = resolveChromeHref(headerConfig.cta.href, activePath);
  const annTarget = resolveChromeHref(headerConfig.announcement.linkHref, activePath);
  const showAnnouncement =
    (headerConfig.layout === 'two_tier_announcement' || headerConfig.announcement.enabled) &&
    Boolean(headerConfig.announcement.text);

  const linkClass = (isActive: boolean, isSub = false) =>
    cx(
      'flex min-h-11 items-center justify-between rounded-lg px-3.5 py-2.5 font-medium transition-colors hover:bg-base-100 hover:text-brand-800 dark:hover:bg-base-800 dark:hover:text-brand-300',
      isSub ? 'pl-4 text-sm' : 'text-base',
      isActive && 'bg-base-100 text-brand-800 dark:bg-base-800 dark:text-brand-300',
    );
  const utilityClass = buttonClass('secondary', 'md', 'w-full');

  const drawerNode =
    open && isClient
      ? createPortal(
          <div
            className="fixed inset-0 z-120 font-sans text-base-900 dark:text-base-50 dark:scheme-dark"
            data-color-mode={theme.colorMode}
            style={themeVars}
          >
            <div className="fixed inset-0 bg-stone-950/55 backdrop-blur-xs" aria-hidden="true" onClick={close} />
            <aside
              ref={drawerRef}
              id={drawerId}
              className="fixed inset-y-0 right-0 z-10 flex w-[min(23rem,90vw)] flex-col border-l border-base-200 bg-white shadow-2xl dark:border-base-800 dark:bg-base-900"
              role="dialog"
              aria-modal="true"
              aria-label="Menu điều hướng"
            >
              <div className="flex items-center justify-between gap-3 border-b border-base-200 px-5 py-4 dark:border-base-800">
                <div className="flex min-w-0 flex-col gap-0.5">
                  {safeLogoUrl ? (
                    <img
                      src={safeLogoUrl}
                      alt={headerConfig.logoAlt || brandName}
                      className="w-auto object-contain"
                      style={{ height: `${Math.min(40, headerConfig.logoHeightPx)}px` }}
                    />
                  ) : (
                    <span className={cx(wordmarkClass, 'text-xl sm:text-xl')}>{brandName}</span>
                  )}
                  {headerConfig.showTagline && tagline && (
                    <span className="text-xs text-base-600 dark:text-base-400">{tagline}</span>
                  )}
                </div>
                <button
                  ref={closeBtnRef}
                  type="button"
                  className="inline-flex size-10 flex-none cursor-pointer items-center justify-center rounded-lg border border-base-200 bg-base-50 dark:border-base-700 dark:bg-base-800"
                  aria-label="Đóng menu điều hướng"
                  onClick={close}
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </div>

              <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-5 pt-4.5 pb-8">
                {showAnnouncement && (
                  <div className="flex flex-col items-start gap-1.5 rounded-xl border border-base-200 bg-base-100 px-3.5 py-3 text-sm dark:border-base-700 dark:bg-base-800">
                    {headerConfig.announcement.badge && (
                      <span className={announcementBadgeClass}>{headerConfig.announcement.badge}</span>
                    )}
                    <p>{headerConfig.announcement.text}</p>
                    {headerConfig.announcement.linkLabel && annTarget.href && (
                      <SmartLink link={annTarget} className={cx('font-semibold', brandTextClass)} onClick={close}>
                        {headerConfig.announcement.linkLabel} →
                      </SmartLink>
                    )}
                  </div>
                )}

                <nav className="flex flex-col gap-1.5" aria-label="Điều hướng di động">
                  {headerConfig.navItems.map((item) => {
                    const resolved = resolveChromeHref(item.href, activePath);
                    if (!resolved.href) return null;
                    const baseRaw = item.href.split('#')[0].split('?')[0];
                    const isActive = Boolean(
                      baseRaw && (activePath === baseRaw || (baseRaw !== '/' && activePath.startsWith(baseRaw))),
                    );
                    return (
                      <SmartLink
                        key={item.id}
                        link={resolved}
                        openInNewTab={item.openInNewTab}
                        className={linkClass(isActive)}
                        onClick={close}
                      >
                        <span>{item.label}</span>
                      </SmartLink>
                    );
                  })}

                  {headerConfig.autoIncludeLocations && locations.length > 0 && (
                    <div className="mt-2 flex flex-col gap-1 border-t border-base-200 pt-2.5 dark:border-base-800">
                      <div className="mb-1 text-xs font-semibold tracking-wide text-base-600 uppercase dark:text-base-400">
                        Cơ sở {brandName}
                      </div>
                      {locations.map((loc) => (
                        <Link
                          key={loc.id}
                          href={`/co-so/${encodeURIComponent(loc.code.toLowerCase())}`}
                          className={linkClass(activePath === `/co-so/${loc.code.toLowerCase()}`, true)}
                          onClick={close}
                        >
                          <span>
                            {loc.name} ({loc.code})
                          </span>
                          <span className="text-xs text-base-600 tabular-nums dark:text-base-400">
                            {loc.mergedSpaces.length} phòng
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </nav>

                <div className="flex flex-col gap-2.5 border-t border-base-200 pt-3 dark:border-base-800">
                  {headerConfig.cta.enabled && headerConfig.cta.label && ctaTarget.href && (
                    <SmartLink
                      link={ctaTarget}
                      className={headerCtaClass(headerConfig.cta.style, 'default', 'min-h-11 w-full')}
                      onClick={close}
                    >
                      <span>{headerConfig.cta.label}</span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </SmartLink>
                  )}

                  {headerConfig.showPhone && contactPhone && (
                    <a
                      href={`tel:${contactPhone.replace(/\s+/g, '')}`}
                      className={cx(utilityClass, 'tabular-nums')}
                      onClick={close}
                    >
                      <Phone size={15} aria-hidden="true" />
                      <span>Gọi {contactPhone}</span>
                    </a>
                  )}

                  {headerConfig.showAdminLink && (
                    <Link href="/admin" className={utilityClass} onClick={close}>
                      <Settings size={15} aria-hidden="true" />
                      <span>Quản trị CMS</span>
                    </Link>
                  )}
                </div>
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
        className={headerPillClass(tone, 'size-11 flex-none cursor-pointer px-0 lg:hidden')}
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
