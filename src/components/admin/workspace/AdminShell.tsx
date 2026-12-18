'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type MouseEvent, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { BedDouble, ChartColumn, ExternalLink, FileText, Info, LogOut, Menu, Palette, Settings, X } from 'lucide-react';
import { Button, ButtonLink, EmptyState, cx, focusRing, useAdminErrorMessage, useOptionalToast } from '@/components/admin/ui';
import { adminSend } from '@/lib/admin-api';
import { canOpenSection, firstAllowedSection } from '@/lib/admin-roles';
import { ADMIN_ROUTES, sectionFromPath, type AdminSection } from '@/lib/admin-state';
import { useAdminWorkspace } from './AdminWorkspace';

const NAV_ITEMS: { section: AdminSection; icon: typeof BedDouble }[] = [
  { section: 'rooms', icon: BedDouble },
  { section: 'posts', icon: FileText },
  { section: 'theme', icon: Palette },
  { section: 'brand', icon: Info },
  { section: 'analytics', icon: ChartColumn },
  { section: 'settings', icon: Settings },
];

/**
 * Khung chung của trang quản trị: thanh bên 6 mục (thành menu trên điện thoại) và thanh trên cùng.
 * Trang Giao diện cần rộng nên thanh bên thu lại chỉ còn biểu tượng.
 */
export function AdminShell({ children }: { children: ReactNode }) {
  const t = useTranslations('admin');
  const tCommon = useTranslations('common');
  const pathname = usePathname();
  const router = useRouter();
  const toast = useOptionalToast();
  const errorMessage = useAdminErrorMessage();
  const { viewer, data, confirmLeave } = useAdminWorkspace();
  // Menu trên điện thoại gắn với trang đang mở: đổi trang thì menu tự đóng.
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const menuOpen = menuPath === pathname;
  const [loggingOut, setLoggingOut] = useState(false);
  const active = sectionFromPath(pathname);
  const compact = active === 'theme';
  const siteName = data?.siteConfig.brandName;
  const navItems = NAV_ITEMS.filter((item) => canOpenSection(viewer.role, item.section));
  const allowed = canOpenSection(viewer.role, active);
  const home = ADMIN_ROUTES[firstAllowedSection(viewer.role, NAV_ITEMS.map((item) => item.section))];
  const isAdminHome = pathname === ADMIN_ROUTES.rooms;

  // Người viết bài mở /admin (trang Phòng) thì chuyển sang mục đầu tiên họ được dùng.
  useEffect(() => {
    if (!allowed && isAdminHome) router.replace(home);
  }, [allowed, isAdminHome, home, router]);

  async function guardNavigation(event: MouseEvent<HTMLAnchorElement>, href: string) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    if (href === pathname) return;
    if (await confirmLeave()) router.push(href);
  }

  async function handleLogout() {
    if (!(await confirmLeave())) return;
    setLoggingOut(true);
    try {
      await adminSend('/api/admin/logout', 'POST');
      router.refresh();
    } catch (err) {
      toast?.error(errorMessage(err));
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div
      className={cx(
        'min-h-dvh bg-stone-50 font-sans text-base text-stone-900 lg:grid lg:grid-rows-[3.5rem_minmax(0,1fr)]',
        compact ? 'lg:h-dvh lg:grid-cols-[4.5rem_minmax(0,1fr)]' : 'lg:grid-cols-[14.5rem_minmax(0,1fr)]',
      )}
    >
      <a
        className="absolute -top-24 left-4 z-50 rounded-lg bg-white px-4 py-2 text-stone-900 shadow-md focus:top-2"
        href="#admin-main"
      >
        {t('shell.skipToContent')}
      </a>
      <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-stone-200 bg-white px-4 lg:col-span-2">
        <Button
          variant="ghost"
          iconOnly
          className="lg:hidden"
          icon={menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          aria-expanded={menuOpen}
          aria-controls="admin-nav"
          onClick={() => setMenuPath(menuOpen ? null : pathname)}
        >
          {menuOpen ? t('shell.closeMenu') : t('shell.openMenu')}
        </Button>
        <div className="flex min-w-0 flex-1 flex-col leading-tight">
          {siteName ? <span className="truncate text-sm font-semibold">{siteName}</span> : null}
          <span className="hidden truncate text-xs text-stone-500 lg:block">
            {viewer.shared
              ? t('shell.role')
              : t('shell.signedInAs', { name: viewer.name, role: t(`users.roles.${viewer.role}`) })}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <ButtonLink
            href="/"
            target="_blank"
            rel="noopener"
            variant="secondary"
            size="sm"
            icon={<ExternalLink size={16} aria-hidden="true" />}
          >
            <span className="max-sm:sr-only">{t('shell.viewSite')}</span>
          </ButtonLink>
          <Button
            variant="ghost"
            size="sm"
            loading={loggingOut}
            icon={<LogOut size={16} aria-hidden="true" />}
            onClick={() => void handleLogout()}
          >
            <span className="max-sm:sr-only">{tCommon('actions.logout')}</span>
          </Button>
        </div>
      </header>

      <nav
        id="admin-nav"
        className={cx(
          'border-stone-200 bg-white max-lg:fixed max-lg:inset-x-0 max-lg:top-14 max-lg:bottom-0 max-lg:z-30 max-lg:overflow-y-auto lg:sticky lg:top-14 lg:block lg:h-[calc(100dvh-3.5rem)] lg:overflow-y-auto lg:border-r',
          menuOpen ? 'block' : 'hidden',
        )}
        aria-label={t('shell.navLabel')}
      >
        <ul className="flex flex-col gap-1 p-3">
          {navItems.map(({ section, icon: Icon }) => {
            const href = ADMIN_ROUTES[section];
            const isActive = active === section;
            return (
              <li key={section}>
                <Link
                  href={href}
                  className={cx(
                    'flex h-10 items-center gap-3 rounded-lg px-3 text-sm no-underline transition-colors',
                    focusRing,
                    compact && 'lg:justify-center lg:px-0',
                    isActive
                      ? 'bg-emerald-50 font-semibold text-emerald-800'
                      : 'font-medium text-stone-600 hover:bg-stone-100 hover:text-stone-900',
                  )}
                  aria-current={isActive ? 'page' : undefined}
                  title={compact ? t(`nav.${section}`) : undefined}
                  onClick={(event) => void guardNavigation(event, href)}
                >
                  <Icon size={20} aria-hidden="true" className="flex-none" />
                  <span className={cx(compact && 'lg:sr-only')}>{t(`nav.${section}`)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <main
        id="admin-main"
        className={cx(
          'min-w-0 outline-none',
          compact ? 'flex flex-col lg:min-h-0 lg:overflow-hidden' : 'flex flex-col gap-6 px-4 pt-6 pb-12 lg:px-8 [&>*]:max-w-6xl',
        )}
        tabIndex={-1}
      >
        {allowed ? (
          children
        ) : isAdminHome ? null : (
          <EmptyState
            title={t('shell.noAccessTitle')}
            description={t('shell.noAccessText')}
            action={
              <ButtonLink href={home} variant="secondary">
                {t('shell.noAccessBack')}
              </ButtonLink>
            }
          />
        )}
      </main>
    </div>
  );
}
