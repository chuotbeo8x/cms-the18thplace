import { NextResponse } from 'next/server';
import { codedErrorResponse, readJsonBody, requireAdmin } from '@/lib/api-utils';
import { inviteAdmin } from '@/lib/admin-accounts';
import { MAX_ADMIN_USERS } from '@/lib/admin-roles';
import { listAdminUsers } from '@/lib/admin-users-store';
import { isAccountLoginAvailable } from '@/lib/identity';

const NO_STORE = { 'Cache-Control': 'no-store' };

/** Danh sách người quản trị, chỉ Chủ cơ sở xem. */
export async function GET(req: Request) {
  const gate = await requireAdmin(req, 'settings');
  if (gate.denied) return gate.denied;
  const users = await listAdminUsers();
  return NextResponse.json(
    { users, max: MAX_ADMIN_USERS, accountLoginAvailable: isAccountLoginAvailable() },
    { headers: NO_STORE },
  );
}

/** Mời người mới. */
export async function POST(req: Request) {
  const gate = await requireAdmin(req, 'settings');
  if (gate.denied) return gate.denied;
  const body = await readJsonBody(req);
  try {
    const result = await inviteAdmin(gate.principal, { email: body.email, name: body.name, role: body.role });
    return NextResponse.json(result, { status: 201, headers: NO_STORE });
  } catch (err) {
    return codedErrorResponse(err);
  }
}
