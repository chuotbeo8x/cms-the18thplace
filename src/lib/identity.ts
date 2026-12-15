import crypto from 'node:crypto';
import { getFirebaseAuth, isFirebaseConfigured } from './firebase-admin';

/**
 * Đăng nhập bằng email và mật khẩu riêng, qua Firebase Auth của cơ sở.
 * Mọi chỗ khác chỉ gọi qua `getIdentityProvider()`, không gọi Firebase trực tiếp.
 */

export type SignInResult =
  | { ok: true; uid: string }
  | { ok: false; reason: 'invalid' | 'too_many' | 'disabled' | 'unavailable' };

export interface IdentityProvider {
  signIn(email: string, password: string): Promise<SignInResult>;
  /** Tạo tài khoản; email đã có trong Firebase thì trả lại mã tài khoản cũ. */
  ensureUser(email: string, password?: string): Promise<{ uid: string; existed: boolean }>;
  /** Gửi thư đặt mật khẩu (Firebase tự gửi, miễn phí). */
  sendPasswordReset(email: string): Promise<boolean>;
}

let testProvider: IdentityProvider | null = null;

/** Chỉ dùng trong kiểm thử: thay Firebase bằng bản giả. Truyền null để bỏ. */
export function setIdentityProviderForTests(provider: IdentityProvider | null): void {
  testProvider = provider;
}

function webApiKey(): string | null {
  return process.env.FIREBASE_WEB_API_KEY?.trim() || null;
}

/** Máy chủ đã đủ cài đặt để đăng nhập bằng email chưa. */
export function isAccountLoginAvailable(): boolean {
  return Boolean(testProvider) || Boolean(webApiKey() && isFirebaseConfigured());
}

const IDENTITY_BASE = 'https://identitytoolkit.googleapis.com/v1/accounts';

async function callIdentity(action: string, body: Record<string, unknown>): Promise<{ ok: boolean; data: Record<string, unknown> }> {
  const key = webApiKey();
  if (!key) return { ok: false, data: {} };
  const response = await fetch(`${IDENTITY_BASE}:${action}?key=${encodeURIComponent(key)}`, {
    method: 'POST',
    // Thư Firebase gửi dùng tiếng Việt nếu mẫu thư có bản tiếng Việt.
    headers: { 'Content-Type': 'application/json', 'X-Firebase-Locale': 'vi' },
    body: JSON.stringify(body),
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  });
  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  return { ok: response.ok, data };
}

function firebaseErrorCode(data: Record<string, unknown>): string {
  const error = data.error as { message?: unknown } | undefined;
  return typeof error?.message === 'string' ? error.message : '';
}

const firebaseProvider: IdentityProvider = {
  async signIn(email, password) {
    try {
      const { ok, data } = await callIdentity('signInWithPassword', { email, password, returnSecureToken: true });
      if (ok && typeof data.localId === 'string') return { ok: true, uid: data.localId };
      const code = firebaseErrorCode(data);
      if (code.startsWith('TOO_MANY_ATTEMPTS')) return { ok: false, reason: 'too_many' };
      if (code === 'OPERATION_NOT_ALLOWED' || code === 'PASSWORD_LOGIN_DISABLED') return { ok: false, reason: 'disabled' };
      return { ok: false, reason: 'invalid' };
    } catch {
      return { ok: false, reason: 'unavailable' };
    }
  },

  async ensureUser(email, password) {
    const auth = await getFirebaseAuth();
    if (!auth) throw new Error('firebase_auth_unavailable');
    try {
      const existing = await auth.getUserByEmail(email);
      return { uid: existing.uid, existed: true };
    } catch (err) {
      if ((err as { code?: string }).code !== 'auth/user-not-found') throw err;
    }
    // Người được mời chưa có mật khẩu: đặt tạm một mật khẩu ngẫu nhiên không ai biết, họ tự đặt lại qua thư.
    const created = await auth.createUser({
      email,
      password: password ?? crypto.randomBytes(24).toString('base64url'),
    });
    return { uid: created.uid, existed: false };
  },

  async sendPasswordReset(email) {
    try {
      const { ok } = await callIdentity('sendOobCode', { requestType: 'PASSWORD_RESET', email });
      return ok;
    } catch {
      return false;
    }
  },
};

export function getIdentityProvider(): IdentityProvider | null {
  if (testProvider) return testProvider;
  return isAccountLoginAvailable() ? firebaseProvider : null;
}
