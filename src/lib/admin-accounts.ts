import {
  cleanAdminName,
  editorRefOf,
  isAdminRole,
  isValidAdminEmail,
  MAX_ADMIN_USERS,
  MIN_ADMIN_PASSWORD_LENGTH,
  normalizeAdminEmail,
  wouldRemoveLastOwner,
  type AdminRole,
  type AdminUser,
} from './admin-roles';
import {
  findAdminUserByEmail,
  getAdminUser,
  hasAdminAccounts,
  listAdminUsers,
  recordAudit,
  saveAdminUser,
} from './admin-users-store';
import type { AdminPrincipal } from './auth';
import { getIdentityProvider } from './identity';

/**
 * Việc với tài khoản người quản trị: đăng nhập, tạo Chủ cơ sở đầu tiên, mời, đổi vai trò, khoá.
 * Trả về mã lỗi (chữ tiếng Anh ngắn) để API gửi về; câu hiện cho người dùng nằm ở admin.errors.<mã>.
 */

export class AdminAccountError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
  ) {
    super(code);
  }
}

function fail(code: string, status = 400): never {
  throw new AdminAccountError(code, status);
}

function requireProvider() {
  const provider = getIdentityProvider();
  if (!provider) fail('account_login_unavailable', 503);
  return provider;
}

function viewerOf(user: AdminUser): AdminPrincipal {
  return { id: user.id, name: user.name, email: user.email, role: user.role, shared: false };
}

/** Đăng nhập bằng email và mật khẩu riêng. Lần đầu đăng nhập thì người đó chuyển từ "Chờ đặt mật khẩu" sang "Đang hoạt động". */
export async function loginWithAccount(rawEmail: string, password: string): Promise<AdminPrincipal> {
  const provider = requireProvider();
  const email = normalizeAdminEmail(rawEmail);
  if (!email || !password) fail('invalid_credentials', 401);

  const result = await provider.signIn(email, password);
  if (!result.ok) {
    if (result.reason === 'too_many') fail('too_many_attempts', 429);
    if (result.reason === 'disabled') fail('account_login_disabled', 503);
    if (result.reason === 'unavailable') fail('account_login_unavailable', 503);
    fail('invalid_credentials', 401);
  }

  // Có tài khoản Firebase nhưng không nằm trong danh sách người quản trị thì không cho vào.
  const user = await getAdminUser(result.uid);
  if (!user) fail('invalid_credentials', 401);
  if (user.locked) fail('account_locked', 403);

  const now = new Date().toISOString();
  const next: AdminUser = { ...user, lastLoginAt: now, updatedAt: now };
  await saveAdminUser(next);
  return viewerOf(next);
}

/**
 * Lần đầu: người đang đăng nhập bằng mật khẩu chung tạo tài khoản Chủ cơ sở.
 * Xong việc này mật khẩu chung thôi dùng được.
 * Email đã có tài khoản Firebase thì cần nhập đúng mật khẩu của tài khoản đó.
 */
export async function setupFirstOwner(
  principal: AdminPrincipal,
  input: { email: unknown; name: unknown; password: unknown },
): Promise<AdminPrincipal> {
  if (!principal.shared) fail('forbidden', 403);
  if (await hasAdminAccounts()) fail('setup_done', 409);
  const provider = requireProvider();

  const email = normalizeAdminEmail(input.email);
  const password = typeof input.password === 'string' ? input.password : '';
  if (!isValidAdminEmail(email)) fail('invalid_email');
  if (password.length < MIN_ADMIN_PASSWORD_LENGTH) fail('password_too_short');

  const { uid, existed } = await provider.ensureUser(email, password);
  if (existed) {
    const check = await provider.signIn(email, password);
    if (!check.ok || check.uid !== uid) fail('existing_account_password', 400);
  }

  const now = new Date().toISOString();
  const owner: AdminUser = {
    id: uid,
    email,
    name: cleanAdminName(input.name, email),
    role: 'owner',
    locked: false,
    lastLoginAt: now,
    invitedBy: null,
    createdAt: now,
    updatedAt: now,
  };
  await saveAdminUser(owner);
  await recordAudit(editorRefOf(owner), 'admin.setup', owner.email);
  return viewerOf(owner);
}

/** Mời người mới: tạo tài khoản Firebase (chưa ai biết mật khẩu) và gửi thư để họ tự đặt mật khẩu. */
export async function inviteAdmin(
  principal: AdminPrincipal,
  input: { email: unknown; name: unknown; role: unknown },
): Promise<{ user: AdminUser; emailSent: boolean }> {
  const provider = requireProvider();
  const email = normalizeAdminEmail(input.email);
  if (!isValidAdminEmail(email)) fail('invalid_email');
  if (!isAdminRole(input.role)) fail('invalid_role');

  const users = await listAdminUsers();
  if (users.some((user) => user.email === email)) fail('email_taken', 409);
  if (users.length >= MAX_ADMIN_USERS) fail('too_many_admins', 409);
  if (users.length === 0) fail('setup_required', 409);

  const { uid } = await provider.ensureUser(email);
  if (users.some((user) => user.id === uid)) fail('email_taken', 409);

  const now = new Date().toISOString();
  const user: AdminUser = {
    id: uid,
    email,
    name: cleanAdminName(input.name, email),
    role: input.role,
    locked: false,
    lastLoginAt: null,
    invitedBy: editorRefOf(principal),
    createdAt: now,
    updatedAt: now,
  };
  await saveAdminUser(user);
  await recordAudit(editorRefOf(principal), 'admin.invite', user.email, user.role);
  // Thư không gửi được thì người đó vẫn ở danh sách, Chủ cơ sở bấm "Gửi lại thư mời" sau.
  const emailSent = await provider.sendPasswordReset(email);
  return { user, emailSent };
}

/** Đổi vai trò, khoá, mở khoá hoặc gửi lại thư mời. Có hiệu lực ngay ở lần bấm tiếp theo của người đó. */
export async function updateAdmin(
  principal: AdminPrincipal,
  id: string,
  input: { role?: unknown; locked?: unknown; resendInvite?: unknown },
): Promise<AdminUser> {
  const users = await listAdminUsers();
  const user = users.find((item) => item.id === id);
  if (!user) fail('not_found', 404);

  if (input.resendInvite === true) {
    if (user.locked || user.lastLoginAt) fail('invalid_request');
    const provider = requireProvider();
    if (!(await provider.sendPasswordReset(user.email))) fail('invite_email_failed', 502);
    return user;
  }

  let role: AdminRole = user.role;
  if (input.role !== undefined) {
    if (!isAdminRole(input.role)) fail('invalid_role');
    role = input.role;
  }
  const locked = typeof input.locked === 'boolean' ? input.locked : user.locked;
  if (locked && user.id === principal.id) fail('cannot_lock_self');

  const next: AdminUser = { ...user, role, locked, updatedAt: new Date().toISOString() };
  if (wouldRemoveLastOwner(users, next)) fail('last_owner', 409);
  if (role === user.role && locked === user.locked) return user;

  await saveAdminUser(next);
  const actor = editorRefOf(principal);
  if (role !== user.role) await recordAudit(actor, 'admin.role', user.email, role);
  if (locked !== user.locked) await recordAudit(actor, locked ? 'admin.lock' : 'admin.unlock', user.email);
  return next;
}

/**
 * "Quên mật khẩu": chỉ gửi thư khi email có trong danh sách và chưa bị khoá.
 * Luôn trả lời giống nhau để người ngoài không dò được email nào có tài khoản.
 */
export async function requestPasswordReset(rawEmail: unknown): Promise<void> {
  const provider = getIdentityProvider();
  const email = normalizeAdminEmail(rawEmail);
  if (!provider || !isValidAdminEmail(email)) return;
  const user = await findAdminUserByEmail(email);
  if (!user || user.locked) return;
  await provider.sendPasswordReset(email);
}
