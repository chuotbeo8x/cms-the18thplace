'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type MouseEvent, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { BedDouble, ChartColumn, ExternalLink, FileText, Info, LogOut, Menu, Palette, Settings, X } from 'lucide-react';
import { Button, ButtonLink, EmptyState, cx, useAdminErrorMessage, useOptionalToast } from '@/components/admin/ui';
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
    <div className={cx('aui-root', 'admin-app', compact && 'is-compact', menuOpen && 'is-menu-open')}>
      <a className="admin-app__skip" href="#admin-main">
        {t('shell.skipToContent')}
      </a>
      <header className="admin-app__topbar">
        <Button
          variant="ghost"
          iconOnly
          className="admin-app__menu-toggle"
          icon={menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          aria-expanded={menuOpen}
          aria-controls="admin-nav"
          onClick={() => setMenuPath(menuOpen ? null : pathname)}
        >
          {menuOpen ? t('shell.closeMenu') : t('shell.openMenu')}
        </Button>
        <div className="admin-app__brand">
          {siteName ? <span className="admin-app__site-name">{siteName}</span> : null}
          <span className="admin-app__site-role">
            {viewer.shared
              ? t('shell.role')
              : t('shell.signedInAs', { name: viewer.name, role: t(`users.roles.${viewer.role}`) })}
          </span>
        </div>
        <div className="admin-app__top-actions">
          <ButtonLink
            href="/"
            target="_blank"
            rel="noopener"
            variant="secondary"
            size="sm"
            icon={<ExternalLink size={16} aria-hidden="true" />}
          >
            <span className="admin-app__action-label">{t('shell.viewSite')}</span>
          </ButtonLink>
          <Button
            variant="ghost"
            size="sm"
            loading={loggingOut}
            icon={<LogOut size={16} aria-hidden="true" />}
            onClick={() => void handleLogout()}
          >
            <span className="admin-app__action-label">{tCommon('actions.logout')}</span>
          </Button>
        </div>
      </header>

      <nav id="admin-nav" className="admin-app__nav" aria-label={t('shell.navLabel')}>
        <ul>
          {navItems.map(({ section, icon: Icon }) => {
            const href = ADMIN_ROUTES[section];
            const isActive = active === section;
            return (
              <li key={section}>
                <Link
                  href={href}
                  className={cx('aui-nav__link', isActive && 'is-active')}
                  aria-current={isActive ? 'page' : undefined}
                  title={compact ? t(`nav.${section}`) : undefined}
                  onClick={(event) => void guardNavigation(event, href)}
                >
                  <Icon size={20} aria-hidden="true" />
                  <span className="aui-nav__label">{t(`nav.${section}`)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <main id="admin-main" className="admin-app__main" tabIndex={-1}>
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
