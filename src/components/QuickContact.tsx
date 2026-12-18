import { Suspense, type CSSProperties } from 'react';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { getCmsStateForRequest } from '@/lib/page-data';
import { resolveQuickContact } from '@/lib/quick-contact';
import { resolveTheme, themeToCssVariables } from '@/lib/themes';
import { QuickContactButton } from './QuickContactButton';

/**
 * Nút nhắn nhanh, gắn một lần ở layout gốc. Lấy cài đặt trong Thông tin chung và màu của
 * giao diện đang dùng. Chỉ gửi xuống trình duyệt phần chữ của nút, không gửi cả bộ chữ.
 */
export async function QuickContact() {
  let site;
  try {
    site = (await getCmsStateForRequest()).siteConfig;
  } catch {
    return null;
  }
  const contact = resolveQuickContact(site);
  if (!contact) return null;

  const messages = await getMessages();
  const theme = resolveTheme(site.theme);
  return (
    <NextIntlClientProvider messages={{ storefront: { quickContact: messages.storefront.quickContact } }}>
      <div
        className="font-sans text-base-900 dark:text-base-50"
        data-color-mode={theme.colorMode}
        style={themeToCssVariables(theme) as CSSProperties}
      >
        <Suspense fallback={null}>
          <QuickContactButton contact={contact} brandName={site.brandName} />
        </Suspense>
      </div>
    </NextIntlClientProvider>
  );
}
