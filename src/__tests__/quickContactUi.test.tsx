import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextIntlClientProvider } from 'next-intl';
import { QuickContactSection } from '@/components/admin/pages/QuickContactSection';
import { QuickContactButton } from '@/components/QuickContactButton';
import { DEFAULT_QUICK_CONTACT, resolveQuickContact } from '@/lib/quick-contact';
import type { QuickContactSettings } from '@/lib/types';
import viAdmin from '@/locales/vi/admin.json';
import viCommon from '@/locales/vi/common.json';
import viStorefront from '@/locales/vi/storefront.json';

let mockSearch = '';
vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(mockSearch),
}));

function settings(overrides: Partial<QuickContactSettings> = {}): QuickContactSettings {
  return { ...DEFAULT_QUICK_CONTACT, channels: { ...DEFAULT_QUICK_CONTACT.channels }, enabled: true, ...overrides };
}

function renderSection(value: QuickContactSettings, contactPhone: string, showErrors = false) {
  return renderToStaticMarkup(
    <NextIntlClientProvider
      locale="vi"
      messages={{ common: viCommon, admin: viAdmin }}
      timeZone="Asia/Ho_Chi_Minh"
      onError={(err) => {
        throw err;
      }}
    >
      <QuickContactSection settings={value} contactPhone={contactPhone} onChange={() => {}} showErrors={showErrors} />
    </NextIntlClientProvider>,
  );
}

function renderButton(value: QuickContactSettings, contactPhone: string, query = '') {
  mockSearch = query;
  const contact = resolveQuickContact({ contactPhone, quickContact: value })!;
  try {
    return renderToStaticMarkup(
      <NextIntlClientProvider
        locale="vi"
        messages={{ storefront: viStorefront }}
        timeZone="Asia/Ho_Chi_Minh"
        onError={(err) => {
          throw err;
        }}
      >
        <QuickContactButton contact={contact} brandName="The 18th Place" />
      </NextIntlClientProvider>,
    );
  } finally {
    mockSearch = '';
  }
}

describe('Phần Nút nhắn nhanh ở Thông tin chung', () => {
  it('bật nút mà chưa có số nào thì báo nút chưa hiện, Messenger báo cần trang Facebook', () => {
    const html = renderSection(settings(), '');
    expect(html).toContain('Chưa có kênh nào đủ thông tin nên nút chưa hiện');
    expect(html).toContain('Chưa có trang Facebook nên Messenger chưa hiện.');
    expect(html).toContain('Chưa có số nên kênh này chưa hiện.');
  });

  it('có số ở phần Liên hệ thì điền sẵn làm gợi ý cho số Zalo và số gọi', () => {
    const html = renderSection(settings(), '0912 345 678');
    expect(html).not.toContain('Chưa có kênh nào');
    expect(html).toContain('placeholder="0912345678"');
    expect(html).toContain('Để trống thì dùng số điện thoại ở phần Liên hệ.');
  });

  it('số điện thoại sai thì báo lỗi khi bấm Lưu', () => {
    const html = renderSection(settings({ callPhone: '12ab' }), '', true);
    expect(html).toContain('Số điện thoại chưa đúng, ví dụ 0912345678');
  });
});

describe('Nút nhắn nhanh trên web', () => {
  it('nhiều kênh thì hiện nút Hỏi nhanh để mở bảng', () => {
    const html = renderButton(settings(), '0912345678');
    expect(html).toContain('Hỏi nhanh');
    expect(html).toContain('aria-expanded="false"');
  });

  it('chỉ một kênh thì nút mở thẳng kênh đó', () => {
    const html = renderButton(
      settings({ channels: { zalo: false, phone: true, messenger: false, whatsapp: false } }),
      '0912345678',
    );
    expect(html).toContain('href="tel:0912345678"');
    expect(html).toContain('aria-label="Gọi điện"');
  });

  it('ẩn nút khi đang ở chế độ xem trước (?preview=draft)', () => {
    const html = renderButton(settings(), '0912345678', 'preview=draft');
    expect(html).toBe('');
  });
});
