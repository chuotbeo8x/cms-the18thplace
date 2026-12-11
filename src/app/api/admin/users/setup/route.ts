import { NextResponse } from 'next/server';
import { codedErrorResponse, jsonError, readJsonBody, requireAdmin } from '@/lib/api-utils';
import { setupFirstOwner } from '@/lib/admin-accounts';
import { buildSessionCookieHeader, createSessionToken } from '@/lib/auth';

/** Tạo tài khoản Chủ cơ sở đầu tiên; xong thì đổi luôn phiên đăng nhập sang tài khoản đó. */
export async function POST(req: Request) {
  const gate = await requireAdmin(req, 'settings');
  if (gate.denied) return gate.denied;
  const body = await readJsonBody(req);
  try {
    const owner = await setupFirstOwner(gate.principal, { email: body.email, name: body.name, password: body.password });
    const token = createSessionToken(Date.now(), undefined, owner.id);
    if (!token) return jsonError('auth_not_configured', 503, 'Chưa cấu hình CMS_SESSION_SECRET trên máy chủ.');
    const res = NextResponse.json({ viewer: owner }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
    res.headers.set('Set-Cookie', buildSessionCookieHeader(token));
    return res;
  } catch (err) {
    return codedErrorResponse(err);
  }
}
