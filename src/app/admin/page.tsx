import { AdminDashboard } from '@/components/admin/AdminDashboard';
import { isAdminSession, isFirebaseAuthEnabled } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const authenticated = await isAdminSession();
  const isNonProd = process.env.NODE_ENV !== 'production';
  const firebaseAuthEnabled = isFirebaseAuthEnabled();
  return (
    <AdminDashboard
      initialAuthenticated={authenticated}
      isNonProd={isNonProd}
      firebaseAuthEnabled={firebaseAuthEnabled}
    />
  );
}
