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
  it('giao diện gốc không hiện cảnh báo và phần nâng cao đóng sẵn', () => {
    const html = render({ ...DEFAULT_THEME_SETTINGS, colors: {} });
    expect(html).not.toContain('Chỉnh cho dễ đọc');
    expect(html).toContain('Màu nâng cao');
    expect(html).not.toContain('<details class="aui-disclosure" open');
  });

  it('màu chữ khó đọc thì hiện cảnh báo, nút sửa và mở sẵn phần nâng cao', () => {
    const html = render({ ...DEFAULT_THEME_SETTINGS, colors: { muted: '#C8C8C8' } });
    expect(html).toContain('Một số chữ đang khó đọc');
    expect(html).toContain('Chỉnh cho dễ đọc');
    expect(html).toContain('Chữ phụ trên nền trang');
    expect(html).toContain('Chữ phụ');
    expect(html).not.toMatch(/admin\.theme\./);
  });
});
