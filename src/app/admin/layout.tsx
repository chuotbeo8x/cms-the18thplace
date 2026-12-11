import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { ToastProvider } from '@/components/admin/ui';
// Kiểu dáng chỉ dành cho trang quản trị và Studio, không nạp ở web công khai.
import '@/styles/admin-tokens.css';
import '@/styles/admin.css';
import '@/styles/studio.css';

export default async function AdminLayout({ children }: LayoutProps<'/admin'>) {
  const messages = await getMessages();
  // Chỉ gửi xuống trình duyệt phần chữ admin cần, không gửi cả bộ.
  const adminMessages = { common: messages.common, admin: messages.admin };
  return (
    <NextIntlClientProvider messages={adminMessages}>
      <ToastProvider>{children}</ToastProvider>
    </NextIntlClientProvider>
  );
}
