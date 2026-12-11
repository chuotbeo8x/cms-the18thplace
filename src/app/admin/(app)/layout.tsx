import type { ReactNode } from 'react';
import { AdminShell } from '@/components/admin/workspace/AdminShell';
import { AdminWorkspaceProvider } from '@/components/admin/workspace/AdminWorkspace';
import { LoginScreen } from '@/components/admin/workspace/LoginScreen';
import { getSessionPrincipal, isSharedPasswordAllowed } from '@/lib/auth';
import { hasAdminAccounts } from '@/lib/admin-users-store';

export const dynamic = 'force-dynamic';

/** Mọi trang quản trị: chưa đăng nhập thì hiện màn hình đăng nhập, rồi mới vào khung admin. */
export default async function AdminAppLayout({ children }: { children: ReactNode }) {
  const viewer = await getSessionPrincipal();
  if (!viewer) {
    const hasAccounts = await hasAdminAccounts();
    return (
      <LoginScreen
        isNonProd={process.env.NODE_ENV !== 'production'}
        mode={hasAccounts ? 'accounts' : 'shared'}
        allowShared={hasAccounts && (await isSharedPasswordAllowed())}
      />
    );
  }
  return (
    <AdminWorkspaceProvider viewer={viewer}>
      <AdminShell>{children}</AdminShell>
    </AdminWorkspaceProvider>
  );
}
