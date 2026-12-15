import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { AdminShell } from '@/components/admin/workspace/AdminShell';
import { AdminWorkspaceProvider } from '@/components/admin/workspace/AdminWorkspace';
import { LoginScreen } from '@/components/admin/workspace/LoginScreen';
import type { AdminViewer } from '@/lib/admin-roles';
import viAdmin from '@/locales/vi/admin.json';
import viCommon from '@/locales/vi/common.json';

let pathname = '/admin/bai-viet';
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push() {}, replace() {}, refresh() {} }),
  usePathname: () => pathname,
}));

function render(node: ReactNode) {
  return renderToStaticMarkup(
    <NextIntlClientProvider
      locale="vi"
      messages={{ common: viCommon, admin: viAdmin }}
      timeZone="Asia/Ho_Chi_Minh"
      onError={(err) => {
        throw err;
      }}
    >
      {node}
    </NextIntlClientProvider>,
  );
}

function renderShell(viewer: AdminViewer, path: string) {
  pathname = path;
  return render(
    <AdminWorkspaceProvider viewer={viewer}>
      <AdminShell>
        <p>Nội dung trang</p>
      </AdminShell>
    </AdminWorkspaceProvider>,
  );
}

const writer: AdminViewer = { id: 'u1', name: 'Lan', email: 'lan@x.vn', role: 'writer', shared: false };

describe('Màn đăng nhập', () => {
  it('chưa có tài khoản riêng: chỉ hỏi mật khẩu chung', () => {
    const html = render(<LoginScreen isNonProd={false} mode="shared" allowShared={false} />);
    expect(html).toContain('Nhập mật khẩu chung');
    expect(html).not.toContain('type="email"');
    expect(html).not.toContain('Quên mật khẩu?');
  });

  it('đã có tài khoản: hỏi email, mật khẩu và có Quên mật khẩu', () => {
    const html = render(<LoginScreen isNonProd={false} mode="accounts" allowShared={false} />);
    expect(html).toContain('type="email"');
    expect(html).toContain('Quên mật khẩu?');
    expect(html).not.toContain('Để trống nếu dùng mật khẩu chung.');
  });
});

describe('Khung quản trị theo vai trò', () => {
  it('Người viết bài chỉ thấy mục Bài viết và tên, vai trò của mình', () => {
    const html = renderShell(writer, '/admin/bai-viet');
    expect(html).toContain('Bài viết');
    expect(html).not.toContain('href="/admin/cai-dat"');
    expect(html).not.toContain('href="/admin/giao-dien"');
    expect(html).toContain('Lan · Người viết bài');
    expect(html).toContain('Nội dung trang');
  });

  it('mở mục không có quyền thì báo chưa có quyền, không hiện nội dung', () => {
    const html = renderShell(writer, '/admin/cai-dat');
    expect(html).toContain('Bạn chưa có quyền dùng mục này');
    expect(html).not.toContain('Nội dung trang');
  });

  it('Chủ cơ sở thấy đủ 6 mục', () => {
    const html = renderShell({ ...writer, role: 'owner' }, '/admin');
    for (const href of ['/admin"', '/admin/bai-viet"', '/admin/giao-dien"', '/admin/thong-tin"', '/admin/so-lieu"', '/admin/cai-dat"']) {
      expect(html).toContain(`href="${href}`);
    }
  });
});
