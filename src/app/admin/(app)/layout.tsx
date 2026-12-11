import type { ReactNode } from 'react';
import { AdminShell } from '@/components/admin/workspace/AdminShell';
import { AdminWorkspaceProvider } from '@/components/admin/workspace/AdminWorkspace';
import { LoginScreen } from '@/components/admin/workspace/LoginScreen';
import { isAdminSession, isFirebaseAuthEnabled } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/** Mọi trang quản trị: chưa đăng nhập thì hiện màn hình đăng nhập, rồi mới vào khung admin. */
export default async function AdminAppLayout({ children }: { children: ReactNode }) {
  if (!(await isAdminSession())) {
    return (
      <LoginScreen isNonProd={process.env.NODE_ENV !== 'production'} firebaseAuthEnabled={isFirebaseAuthEnabled()} />
    );
  }
  return (
    <AdminWorkspaceProvider>
      <AdminShell>{children}</AdminShell>
    </AdminWorkspaceProvider>
  );
}
