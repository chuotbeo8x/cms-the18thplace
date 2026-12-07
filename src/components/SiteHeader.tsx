import Link from 'next/link';
import { Settings } from 'lucide-react';
import { THEME_PRESETS } from '@/lib/themes';
import type { MergedLocation, SiteConfig, ThemeTokens } from '@/lib/types';

interface SiteHeaderProps {
  siteConfig: SiteConfig;
  locations: MergedLocation[];
  theme: ThemeTokens;
  activePath?: string;
  previewThemeId?: string | null;
  basePathForPreview?: string;
  variant?: 'overlay' | 'solid';
}

export function SiteHeader({
  siteConfig,
  locations,
  theme,
  activePath = '/',
  previewThemeId,
  basePathForPreview = '/',
  variant = 'solid',
}: SiteHeaderProps) {
  const themeSuffix = previewThemeId ? `?theme=${encodeURIComponent(previewThemeId)}` : '';
  const themeList = Object.values(THEME_PRESETS);
  const isOverlay = variant === 'overlay';

  return (
    <header className={`site-header ${isOverlay ? 'is-overlay' : ''}`}>
      <div className="container editorial-header-inner">
        <Link href={`/${themeSuffix}`} className="editorial-wordmark">
          {siteConfig.brandName}
        </Link>

        <nav className="editorial-main-nav" aria-label="Điều hướng chính">
          <Link
            href={`/${themeSuffix}`}
            className={`link-underline ${activePath === '/' ? 'is-active' : ''}`}
          >
            Trang chủ
          </Link>
          <Link
            href={`/phong${themeSuffix}`}
            className={`link-underline ${activePath === '/phong' ? 'is-active' : ''}`}
          >
            Phòng nghỉ
          </Link>
          {locations.map((loc) => (
            <Link
              key={loc.id}
              href={`/co-so/${encodeURIComponent(loc.code.toLowerCase())}${themeSuffix}`}
              className={`link-underline ${activePath === `/co-so/${loc.code.toLowerCase()}` ? 'is-active' : ''}`}
            >
              {loc.code}
            </Link>
          ))}
          <Link
            href={`/bai-viet${themeSuffix}`}
            className={`link-underline ${activePath === '/bai-viet' ? 'is-active' : ''}`}
          >
            Tạp chí
          </Link>
        </nav>

        <div className="editorial-header-right">
          <a href={activePath === '/' ? '#lien-he' : `/#lien-he`} className="link-underline">
            Liên hệ
          </a>
          <Link href="/admin" className={`editorial-admin-pill ${isOverlay ? 'is-overlay' : ''}`}>
            <Settings size={14} aria-hidden="true" />
            <span>Quản trị CMS</span>
          </Link>
        </div>
      </div>

      <div className={`theme-switcher-bar ${isOverlay ? 'is-overlay' : ''}`}>
        <div className="container theme-switcher-inner">
          <span>
            Giao diện: <strong>{theme.name}</strong>
          </span>
          <div className="theme-pills" role="group" aria-label="Xem thử nhanh nhiều giao diện">
            {(themeList as ThemeTokens[]).map((preset) => {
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
    </header>
  );
}
