import type React from 'react';
import { useTranslations } from 'next-intl';
import { EditorialMotion } from '@/components/EditorialMotion';
import { themeToCssVariables } from '@/lib/themes';
import type { ThemeTokens } from '@/lib/types';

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
      className="theme-shell"
      data-color-mode={theme.colorMode}
      style={vars}
    >
      <EditorialMotion />
      {sourceMode === 'demo_snapshot' && !lomUnavailable && (
        <div className="demo-banner" role="status">
          {t('demoNotice')}
        </div>
      )}
      {lomUnavailable && (
        <div className="demo-banner" role="alert">
          {t('lomOffline')}
        </div>
      )}
      {children}
    </div>
  );
}
