import { NextResponse } from 'next/server';
import { jsonError } from '@/lib/api-utils';
import { buildSessionCookieHeader, createSessionToken, verifyAdminPassword } from '@/lib/auth';

export async function POST(req: Request) {
  let body: { password?: unknown };
  try {
    body = (await req.json()) as { password?: unknown };
  } catch {
    return jsonError('invalid_request', 400, 'Yêu cầu đăng nhập không hợp lệ.');
  }

  const password = typeof body.password === 'string' ? body.password : '';
  if (!verifyAdminPassword(password)) {
    return jsonError('invalid_credentials', 401, 'Mật khẩu quản trị không đúng.');
  }

  const token = createSessionToken();
  if (!token) {
    return jsonError('auth_not_configured', 503, 'Chưa cấu hình CMS_SESSION_SECRET trên máy chủ.');
  }

  const res = NextResponse.json({ authenticated: true }, { headers: { 'Cache-Control': 'no-store' } });
  res.headers.set('Set-Cookie', buildSessionCookieHeader(token));
  return res;
}
