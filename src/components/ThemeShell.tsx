import type React from 'react';
import { useTranslations } from 'next-intl';
import { EditorialMotion } from '@/components/EditorialMotion';
import { pageShellClass } from '@/components/site-ui';
import { themeToCssVariables } from '@/lib/themes';
import type { ThemeTokens } from '@/lib/types';

const bannerClass =
  'border-b border-base-200 bg-base-100 px-4 py-2 text-center text-sm text-base-800 dark:border-base-800 dark:bg-base-900 dark:text-base-100';

interface ThemeShellProps {
  theme: ThemeTokens;
  sourceMode?: 'live' | 'demo_snapshot';
  lomUnavailable?: boolean;
  children: React.ReactNode;
}

export function ThemeShell({
  theme,
  sourceMode,
  lomUnavailable,
  children,
}: ThemeShellProps) {
  const t = useTranslations('common.site');
  const vars = themeToCssVariables(theme) as React.CSSProperties;

  return (
    <div
      id="top"
      className={pageShellClass}
      data-color-mode={theme.colorMode}
      style={vars}
    >
      <EditorialMotion />
      {sourceMode === 'demo_snapshot' && !lomUnavailable && (
        <div className={bannerClass} role="status">
          {t('demoNotice')}
        </div>
      )}
      {lomUnavailable && (
        <div className={bannerClass} role="alert">
          {t('lomOffline')}
        </div>
      )}
      {children}
    </div>
  );
}
