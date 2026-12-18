import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextIntlClientProvider } from 'next-intl';
import { ThemeDesignPanel } from '@/components/admin/studio/ThemeDesignPanel';
import { DEFAULT_THEME_SETTINGS } from '@/lib/themes';
import type { ThemeSettings } from '@/lib/types';
import viAdmin from '@/locales/vi/admin.json';
import viCommon from '@/locales/vi/common.json';

function render(theme: ThemeSettings) {
  return renderToStaticMarkup(
    <NextIntlClientProvider
      locale="vi"
      messages={{ common: viCommon, admin: viAdmin }}
      timeZone="Asia/Ho_Chi_Minh"
      onError={(err) => {
        throw err;
      }}
    >
      <ThemeDesignPanel theme={theme} onChange={() => {}} />
    </NextIntlClientProvider>,
  );
}

describe('Bảng Giao diện', () => {
  it('hiện ô chọn dải màu Tailwind, đánh dấu màu đang chọn, đủ chữ tiếng Việt', () => {
    const html = render({ ...DEFAULT_THEME_SETTINGS });
    expect(html).toContain('Màu thương hiệu');
    expect(html).toContain('Ngọc lục bảo');
    expect(html).toContain('Giống màu thương hiệu');
    expect(html).toMatch(/aria-checked="true"[^>]*aria-label="Ngọc lục bảo"/);
    expect(html).not.toMatch(/admin\.theme\./);
    // Không còn ô nhập mã màu tự đặt
    expect(html).not.toContain('type="color"');
    expect(html).not.toMatch(/#[0-9a-f]{6}/i);
  });

  it('màu nhấn đang chọn được đánh dấu khi khác màu thương hiệu', () => {
    const html = render({ ...DEFAULT_THEME_SETTINGS, accentColor: 'amber' });
    expect(html).toMatch(/aria-checked="true"[^>]*aria-label="Hổ phách"/);
  });
});
