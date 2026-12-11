import { NextResponse } from 'next/server';
import { codedErrorResponse, extractVisitorIp, jsonError, readJsonBody } from '@/lib/api-utils';
import { loginWithAccount } from '@/lib/admin-accounts';
import { buildSessionCookieHeader, createSessionToken, isSharedPasswordAllowed, verifyAdminPassword } from '@/lib/auth';
import { createRateLimiter } from '@/lib/rate-limit';

/** Mỗi địa chỉ được thử 10 lần trong 10 phút. */
const overLimit = createRateLimiter(10 * 60_000, 10);

/**
 * Có email: đăng nhập bằng tài khoản riêng.
 * Không có email: mật khẩu chung, chỉ khi web chưa có tài khoản riêng (xem isSharedPasswordAllowed).
 */
export async function POST(req: Request) {
  if (overLimit(extractVisitorIp(req) ?? 'unknown')) {
    return jsonError('too_many_attempts', 429, 'too_many_attempts');
  }
  const body = await readJsonBody(req);
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  let uid: string | undefined;
  if (email) {
    try {
      uid = (await loginWithAccount(email, password)).id;
    } catch (err) {
      return codedErrorResponse(err);
    }
  } else {
    if (!(await isSharedPasswordAllowed())) {
      return jsonError('shared_password_off', 401, 'shared_password_off');
    }
    if (!verifyAdminPassword(password)) {
      return jsonError('invalid_credentials', 401, 'invalid_credentials');
    }
  }

  const token = createSessionToken(Date.now(), undefined, uid);
  if (!token) {
    return jsonError('auth_not_configured', 503, 'Chưa cấu hình CMS_SESSION_SECRET trên máy chủ.');
  }
  const res = NextResponse.json({ authenticated: true }, { headers: { 'Cache-Control': 'no-store' } });
  res.headers.set('Set-Cookie', buildSessionCookieHeader(token));
  return res;
}
