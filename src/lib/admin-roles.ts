import type { AdminSection } from './admin-state';
import type { CmsPost, EditorRef } from './types';

/**
 * Vai trò người quản trị và việc mỗi vai trò được làm.
 * Dùng chung cho máy chủ (chặn API) và trình duyệt (ẩn mục). Không đọc dữ liệu, không gọi mạng.
 */

export const ADMIN_ROLES = ['owner', 'editor', 'writer'] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

/** Từng việc cần quyền. `posts` là viết bài nháp của mình; `posts.publish` là đăng, gỡ, sửa bài của mọi người. */
export type AdminPermission = 'rooms' | 'posts' | 'posts.publish' | 'theme' | 'brand' | 'analytics' | 'settings';

const ROLE_PERMISSIONS: Record<AdminRole, ReadonlySet<AdminPermission>> = {
  owner: new Set(['rooms', 'posts', 'posts.publish', 'theme', 'brand', 'analytics', 'settings']),
  editor: new Set(['rooms', 'posts', 'posts.publish', 'theme', 'brand', 'analytics']),
  writer: new Set(['posts']),
};

export function isAdminRole(value: unknown): value is AdminRole {
  return typeof value === 'string' && (ADMIN_ROLES as readonly string[]).includes(value);
}

export function can(role: AdminRole, permission: AdminPermission): boolean {
  return ROLE_PERMISSIONS[role].has(permission);
}

/** Mỗi mục ở thanh bên cần quyền nào để mở. */
export const SECTION_PERMISSION: Record<AdminSection, AdminPermission> = {
  rooms: 'rooms',
  posts: 'posts',
  theme: 'theme',
  brand: 'brand',
  analytics: 'analytics',
  settings: 'settings',
};

export function canOpenSection(role: AdminRole, section: AdminSection): boolean {
  return can(role, SECTION_PERMISSION[section]);
}

/** Mục đầu tiên người này mở được, theo thứ tự thanh bên. */
export function firstAllowedSection(role: AdminRole, order: readonly AdminSection[]): AdminSection {
  return order.find((section) => canOpenSection(role, section)) ?? 'posts';
}

export const MAX_ADMIN_USERS = 20;
export const AUDIT_RETENTION_DAYS = 180;
/** Mã người làm khi đăng nhập bằng mật khẩu chung (trước khi có tài khoản riêng). */
export const SHARED_ACTOR_ID = 'shared';

// ---------------------------------------------------------------------------
// Người quản trị

export interface AdminUser {
  /** Trùng mã tài khoản trong Firebase Auth. */
  id: string;
  email: string;
  name: string;
  role: AdminRole;
  locked: boolean;
  /** Chưa từng đăng nhập thì là null: người này còn "Chờ đặt mật khẩu". */
  lastLoginAt: string | null;
  invitedBy: EditorRef | null;
  createdAt: string;
  updatedAt: string;
}

export type AdminUserStatus = 'active' | 'pending' | 'locked';

export function adminUserStatus(user: Pick<AdminUser, 'locked' | 'lastLoginAt'>): AdminUserStatus {
  if (user.locked) return 'locked';
  return user.lastLoginAt ? 'active' : 'pending';
}

/** Số Chủ cơ sở đang hoạt động: chưa khoá và đã đăng nhập ít nhất một lần. */
export function activeOwnerCount(users: readonly AdminUser[]): number {
  return users.filter((user) => user.role === 'owner' && adminUserStatus(user) === 'active').length;
}

/**
 * Đổi vai trò hoặc khoá có làm web mất Chủ cơ sở cuối cùng không.
 * `next` là bản sau khi đổi của người `id`.
 */
export function wouldRemoveLastOwner(users: readonly AdminUser[], next: AdminUser): boolean {
  const after = users.map((user) => (user.id === next.id ? next : user));
  return activeOwnerCount(users) > 0 && activeOwnerCount(after) === 0;
}

export function normalizeAdminEmail(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidAdminEmail(email: string): boolean {
  return email.length <= 254 && EMAIL_RE.test(email);
}

export function cleanAdminName(raw: unknown, email: string): string {
  const name = typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ').slice(0, 60) : '';
  return name || email.split('@')[0] || email;
}

export const MIN_ADMIN_PASSWORD_LENGTH = 8;

/** Người đang đăng nhập, phần trình duyệt được biết. */
export interface AdminViewer {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  /** Đăng nhập bằng mật khẩu chung, chưa có tài khoản riêng. */
  shared: boolean;
}

export function editorRefOf(viewer: Pick<AdminViewer, 'id' | 'name'>): EditorRef {
  return { id: viewer.id, name: viewer.name };
}

// ---------------------------------------------------------------------------
// Bài viết: người viết bài chỉ lưu nháp của mình

export type PostWriteDecision = 'ok' | 'not_your_post' | 'publish_not_allowed';

/**
 * Người này có được lưu bài với trạng thái `nextStatus` không.
 * Quản lý nội dung và Chủ cơ sở: luôn được. Người viết bài: chỉ bài nháp do mình viết, chỉ lưu nháp.
 */
export function decidePostWrite(
  viewer: Pick<AdminViewer, 'id' | 'role'>,
  existing: Pick<CmsPost, 'status' | 'createdBy'> | null,
  nextStatus: CmsPost['status'],
): PostWriteDecision {
  if (can(viewer.role, 'posts.publish')) return 'ok';
  if (existing && (existing.createdBy?.id !== viewer.id || existing.status === 'published')) return 'not_your_post';
  if (nextStatus === 'published') return 'publish_not_allowed';
  return 'ok';
}

export function canDeletePost(
  viewer: Pick<AdminViewer, 'id' | 'role'>,
  post: Pick<CmsPost, 'status' | 'createdBy'>,
): boolean {
  if (can(viewer.role, 'posts.publish')) return true;
  return post.status === 'draft' && post.createdBy?.id === viewer.id;
}

/** Bài người này thấy trong trang quản trị: người viết bài chỉ thấy bài của mình. */
export function visiblePostsFor<T extends Pick<CmsPost, 'createdBy'>>(
  viewer: Pick<AdminViewer, 'id' | 'role'>,
  posts: readonly T[],
): T[] {
  if (can(viewer.role, 'posts.publish')) return [...posts];
  return posts.filter((post) => post.createdBy?.id === viewer.id);
}

// ---------------------------------------------------------------------------
// Nhật ký hoạt động

export const AUDIT_ACTIONS = [
  'theme.publish',
  'site.update',
  'room.update',
  'post.publish',
  'post.unpublish',
  'post.delete',
  'admin.setup',
  'admin.invite',
  'admin.role',
  'admin.lock',
  'admin.unlock',
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export interface AuditEntry {
  id: string;
  at: string;
  actor: EditorRef;
  action: AuditAction;
  /** Tên mục bị tác động: tên bài, tên phòng, email người quản trị. Không lưu nội dung. */
  target: string;
  /** Thông tin thêm ngắn, ví dụ vai trò mới. */
  detail?: string;
}
