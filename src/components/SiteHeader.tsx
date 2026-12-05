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
}

export function SiteHeader({
  siteConfig,
  locations,
  theme,
  activePath = '/',
  previewThemeId,
  basePathForPreview = '/',
}: SiteHeaderProps) {
  const themeSuffix = previewThemeId ? `?theme=${encodeURIComponent(previewThemeId)}` : '';
  const themeList = Object.values(THEME_PRESETS);

  return (
    <header className="site-header">
      <div className="container site-header-inner">
        <Link href={`/${themeSuffix}`} className="brand-link">
          <span className="brand-name">{siteConfig.brandName}</span>
          {siteConfig.tagline && <span className="brand-tagline">{siteConfig.tagline}</span>}
        </Link>

        <nav className="site-nav" aria-label="Điều hướng chính">
          <Link href={`/${themeSuffix}`} className={`nav-link ${activePath === '/' ? 'is-active' : ''}`}>
            Trang chủ
          </Link>
          <Link href={`/phong${themeSuffix}`} className={`nav-link ${activePath === '/phong' ? 'is-active' : ''}`}>
            Phòng nghỉ
          </Link>
          {locations.map((loc) => (
            <Link
              key={loc.id}
              href={`/co-so/${encodeURIComponent(loc.code.toLowerCase())}${themeSuffix}`}
              className={`nav-link ${activePath === `/co-so/${loc.code.toLowerCase()}` ? 'is-active' : ''}`}
            >
              {loc.code}
            </Link>
          ))}
          <Link
            href={`/bai-viet${themeSuffix}`}
            className={`nav-link ${activePath === '/bai-viet' ? 'is-active' : ''}`}
          >
            Tạp chí
          </Link>
          <Link href="/admin" className="nav-admin-link">
            <Settings size={15} aria-hidden="true" />
            <span>Quản trị CMS</span>
          </Link>
        </nav>
      </div>

      <div className="theme-switcher-bar">
        <div className="container theme-switcher-inner">
          <span>
            Giao diện đang xem: <strong>{theme.name}</strong>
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
