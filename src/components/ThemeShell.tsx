import React from 'react';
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
  const vars = themeToCssVariables(theme) as React.CSSProperties;

  return (
    <div
      id="top"
      className="theme-shell"
      data-theme={theme.id}
      data-color-mode={theme.colorMode}
      style={vars}
    >
      <EditorialMotion />
      {sourceMode === 'demo_snapshot' && !lomUnavailable && (
        <div className="demo-banner" role="status">
          <strong>Chế độ xem thử cục bộ:</strong> Đang sử dụng bộ dữ liệu mô phỏng khớp 100% chuẩn API LOM vì chưa cấu hình{' '}
          <code>LOM_API_BASE</code>. Phòng hiển thị tự sinh từ danh mục, CMS không thể tự sáng tác phòng.
        </div>
      )}
      {lomUnavailable && (
        <div className="demo-banner" role="alert">
          <strong>Chưa kết nối được cổng LOM:</strong> Không thể tự sáng tác phòng khi mất kết nối LOM. Vui lòng kiểm tra{' '}
          <code>LOM_API_BASE</code> và khởi động lại.
        </div>
      )}
      {children}
    </div>
  );
}
