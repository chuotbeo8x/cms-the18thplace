import { NextResponse } from 'next/server';
import { jsonError } from '@/lib/api-utils';
import {
  buildSessionCookieHeader,
  createSessionToken,
  isFirebaseAuthEnabled,
  verifyAdminPassword,
  verifyFirebaseAdminEmailPassword,
} from '@/lib/auth';

export async function POST(req: Request) {
  let body: { email?: unknown; password?: unknown };
  try {
    body = (await req.json()) as { email?: unknown; password?: unknown };
  } catch {
    return jsonError('invalid_request', 400, 'Yêu cầu đăng nhập không hợp lệ.');
  }

  const email = typeof body.email === 'string' ? body.email.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  let ok = false;
  if (email && isFirebaseAuthEnabled()) {
    ok = await verifyFirebaseAdminEmailPassword(email, password);
  } else {
    ok = verifyAdminPassword(password);
  }

  if (!ok) {
    return jsonError(
      'invalid_credentials',
      401,
      email && isFirebaseAuthEnabled()
        ? 'Email hoặc mật khẩu Firebase không đúng, hoặc không nằm trong danh sách Admin CMS.'
        : 'Mật khẩu quản trị không đúng.',
    );
  }

  const token = createSessionToken();
  if (!token) {
    return jsonError('auth_not_configured', 503, 'Chưa cấu hình CMS_SESSION_SECRET trên máy chủ.');
  }

  const res = NextResponse.json({ authenticated: true }, { headers: { 'Cache-Control': 'no-store' } });
  res.headers.set('Set-Cookie', buildSessionCookieHeader(token));
  return res;
}
