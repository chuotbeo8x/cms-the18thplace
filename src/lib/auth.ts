import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { DEV_ADMIN_PASSWORD } from './admin-dev-defaults';
import { getFirebaseAuth, isFirebaseConfigured } from './firebase-admin';

export const ADMIN_SESSION_COOKIE = 'lom_cms_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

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

export function getAllowedFirebaseAdminEmails(): string[] {
  return (process.env.FIREBASE_ADMIN_EMAILS ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export function isFirebaseAuthEnabled(): boolean {
  return Boolean(
    process.env.FIREBASE_WEB_API_KEY?.trim() &&
      isFirebaseConfigured() &&
      getAllowedFirebaseAdminEmails().length > 0,
  );
}

export async function verifyFirebaseAdminEmailPassword(
  email: string,
  password: string,
): Promise<boolean> {
  const apiKey = process.env.FIREBASE_WEB_API_KEY?.trim();
  const auth = await getFirebaseAuth();
  const allowedEmails = getAllowedFirebaseAdminEmails();
  if (!apiKey || !auth || allowedEmails.length === 0) return false;

  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !password) return false;

  const response = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: cleanEmail, password, returnSecureToken: true }),
      cache: 'no-store',
    },
  );
  if (!response.ok) return false;

  const payload = (await response.json()) as { idToken?: string };
  if (!payload.idToken) return false;

  try {
    const decoded = await auth.verifyIdToken(payload.idToken);
    const tokenEmail = (decoded.email ?? '').trim().toLowerCase();
    return Boolean(
      decoded.admin === true || (tokenEmail && allowedEmails.includes(tokenEmail)),
    );
  } catch {
    return false;
  }
}

export function verifyAdminPassword(candidate: string): boolean {
  const expected = resolveAdminPassword();
  if (!expected || typeof candidate !== 'string' || candidate.length === 0) return false;
  const expectedHash = crypto.createHash('sha256').update(expected).digest();
  const candidateHash = crypto.createHash('sha256').update(candidate).digest();
  return crypto.timingSafeEqual(expectedHash, candidateHash);
}

export function createSessionToken(nowMs = Date.now(), secretOverride?: string): string | null {
  const secret = secretOverride ?? resolveSessionSecret();
  if (!secret) return null;
  const exp = nowMs + SESSION_TTL_MS;
  const nonce = crypto.randomBytes(12).toString('hex');
  const payload = Buffer.from(JSON.stringify({ role: 'cms_admin', exp, nonce }), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(
  token: string | null | undefined,
  nowMs = Date.now(),
  secretOverride?: string,
): boolean {
  if (!token || typeof token !== 'string') return false;
  const secret = secretOverride ?? resolveSessionSecret();
  if (!secret) return false;

  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, providedSig] = parts;
  if (!payload || !providedSig) return false;

  const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    return parsed.role === 'cms_admin' && typeof parsed.exp === 'number' && parsed.exp > nowMs;
  } catch {
    return false;
  }
}

export async function isAdminSession(): Promise<boolean> {
  const jar = await cookies();
  const token = jar.get(ADMIN_SESSION_COOKIE)?.value;
  return verifySessionToken(token);
}

export function isAdminRequest(req: Request): boolean {
  const cookieHeader = req.headers.get('cookie') ?? '';
  for (const part of cookieHeader.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === ADMIN_SESSION_COOKIE) {
      return verifySessionToken(decodeURIComponent(rest.join('=')));
    }
  }
  return false;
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
