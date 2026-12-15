import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { DEV_ADMIN_PASSWORD } from './admin-dev-defaults';
import { SHARED_ACTOR_ID, type AdminViewer } from './admin-roles';
import { getAdminUser, hasAdminAccounts } from './admin-users-store';

/**
 * Phiên đăng nhập trang quản trị.
 * - Cookie ký bằng CMS_SESSION_SECRET, giữ 12 giờ, mang mã tài khoản (hoặc không có, nếu dùng mật khẩu chung).
 * - Mỗi lần gọi đều đọc lại tài khoản: đổi vai trò hay khoá có hiệu lực ngay, không đợi hết phiên.
 * - Mật khẩu chung chỉ dùng được khi web chưa có tài khoản riêng nào
 *   (hoặc khi đặt CMS_ALLOW_SHARED_PASSWORD=true để cứu khi mất hết tài khoản).
 */

export const ADMIN_SESSION_COOKIE = 'lom_cms_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

/** Người đang đăng nhập. Trình duyệt chỉ nhận đúng các trường này. */
export type AdminPrincipal = AdminViewer;

function resolveAdminPassword(): string | null {
  const configured = process.env.CMS_ADMIN_PASSWORD?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV !== 'production') {
    return DEV_ADMIN_PASSWORD;
  }
  return null;
}

function resolveSessionSecret(): string | null {
  const configured = process.env.CMS_SESSION_SECRET?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV !== 'production') {
    return 'lom-cms-local-dev-session-secret';
  }
  return null;
}

export function verifyAdminPassword(candidate: string): boolean {
  const expected = resolveAdminPassword();
  if (!expected || typeof candidate !== 'string' || candidate.length === 0) return false;
  const expectedHash = crypto.createHash('sha256').update(expected).digest();
  const candidateHash = crypto.createHash('sha256').update(candidate).digest();
  return crypto.timingSafeEqual(expectedHash, candidateHash);
}

/** Mật khẩu chung còn dùng được không. */
export async function isSharedPasswordAllowed(): Promise<boolean> {
  if (process.env.CMS_ALLOW_SHARED_PASSWORD?.trim() === 'true') return true;
  return !(await hasAdminAccounts());
}

/** `uid` bỏ trống là phiên mật khẩu chung. */
export function createSessionToken(nowMs = Date.now(), secretOverride?: string, uid?: string): string | null {
  const secret = secretOverride ?? resolveSessionSecret();
  if (!secret) return null;
  const exp = nowMs + SESSION_TTL_MS;
  const nonce = crypto.randomBytes(12).toString('hex');
  const body: Record<string, unknown> = { role: 'cms_admin', exp, nonce };
  if (uid) body.uid = uid;
  const payload = Buffer.from(JSON.stringify(body), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

/** Đọc cookie phiên: hợp lệ thì trả về mã tài khoản (null nếu là mật khẩu chung). */
export function readSessionToken(
  token: string | null | undefined,
  nowMs = Date.now(),
  secretOverride?: string,
): { uid: string | null } | null {
  if (!token || typeof token !== 'string') return null;
  const secret = secretOverride ?? resolveSessionSecret();
  if (!secret) return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, providedSig] = parts;
  if (!payload || !providedSig) return null;

  const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
      uid?: unknown;
    };
    if (parsed.role !== 'cms_admin' || typeof parsed.exp !== 'number' || parsed.exp <= nowMs) return null;
    return { uid: typeof parsed.uid === 'string' && parsed.uid ? parsed.uid : null };
  } catch {
    return null;
  }
}

export function verifySessionToken(
  token: string | null | undefined,
  nowMs = Date.now(),
  secretOverride?: string,
): boolean {
  return readSessionToken(token, nowMs, secretOverride) !== null;
}

const SHARED_PRINCIPAL: AdminPrincipal = { id: SHARED_ACTOR_ID, name: '', email: '', role: 'owner', shared: true };

/** Từ cookie ra người đang đăng nhập; không còn quyền (bị khoá, mật khẩu chung đã tắt) thì null. */
export async function principalFromToken(token: string | null | undefined): Promise<AdminPrincipal | null> {
  const session = readSessionToken(token);
  if (!session) return null;
  if (!session.uid) {
    return (await isSharedPasswordAllowed()) ? SHARED_PRINCIPAL : null;
  }
  const user = await getAdminUser(session.uid);
  if (!user || user.locked) return null;
  return { id: user.id, name: user.name, email: user.email, role: user.role, shared: false };
}

function readCookie(req: Request): string | null {
  const cookieHeader = req.headers.get('cookie') ?? '';
  for (const part of cookieHeader.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === ADMIN_SESSION_COOKIE) {
      try {
        return decodeURIComponent(rest.join('='));
      } catch {
        return null;
      }
    }
  }
  return null;
}

/** Người đang đăng nhập, cho API route. */
export async function getAdminPrincipal(req: Request): Promise<AdminPrincipal | null> {
  return principalFromToken(readCookie(req));
}

/** Người đang đăng nhập, cho trang và layout chạy trên máy chủ. */
export async function getSessionPrincipal(): Promise<AdminPrincipal | null> {
  const jar = await cookies();
  return principalFromToken(jar.get(ADMIN_SESSION_COOKIE)?.value);
}

export function buildSessionCookieHeader(token: string, clear = false): string {
  const parts = [
    `${ADMIN_SESSION_COOKIE}=${clear ? '' : encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    clear ? 'Max-Age=0' : `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ];
  if (process.env.NODE_ENV === 'production') {
    parts.push('Secure');
  }
  return parts.join('; ');
}
