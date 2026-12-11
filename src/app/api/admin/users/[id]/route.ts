import { NextResponse } from 'next/server';
import { codedErrorResponse, readJsonBody, requireAdmin } from '@/lib/api-utils';
import { updateAdmin } from '@/lib/admin-accounts';

/** Đổi vai trò, khoá, mở khoá, gửi lại thư mời. */
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const gate = await requireAdmin(req, 'settings');
  if (gate.denied) return gate.denied;
  const { id } = await ctx.params;
  const body = await readJsonBody(req);
  try {
    const user = await updateAdmin(gate.principal, id, {
      role: body.role,
      locked: body.locked,
      resendInvite: body.resendInvite,
    });
    return NextResponse.json({ user }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    return codedErrorResponse(err);
  }
}
