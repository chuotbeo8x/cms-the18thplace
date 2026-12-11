import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  AUDIT_ACTIONS,
  AUDIT_RETENTION_DAYS,
  isAdminRole,
  type AdminUser,
  type AuditAction,
  type AuditEntry,
} from './admin-roles';
import { getFirestoreDb } from './firebase-admin';
import type { EditorRef } from './types';

/**
 * Nơi lưu danh sách người quản trị và nhật ký hoạt động.
 * Có Firebase: hai collection riêng. Chưa có: một tệp JSON cạnh tệp nội dung (chỉ để chạy trên máy).
 * Mật khẩu không bao giờ nằm ở đây, Firebase Auth giữ.
 */
export const ADMIN_USERS_COLLECTION = 'cms_admin_users';
export const ADMIN_AUDIT_COLLECTION = 'cms_admin_audit';
export const AUDIT_PAGE_SIZE = 100;

interface AdminFileData {
  users: AdminUser[];
  audit: AuditEntry[];
}

function getAdminFilePath(): string {
  const dataFile = process.env.CMS_DATA_FILE?.trim();
  const dir = dataFile ? path.dirname(path.resolve(dataFile)) : path.join(process.cwd(), 'data');
  return path.join(dir, 'cms-admins.json');
}

function parseEditorRef(raw: unknown): EditorRef | null {
  if (!raw || typeof raw !== 'object') return null;
  const ref = raw as Record<string, unknown>;
  return typeof ref.id === 'string' && ref.id ? { id: ref.id, name: typeof ref.name === 'string' ? ref.name : '' } : null;
}

export function parseAdminUser(id: string, raw: unknown): AdminUser | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;
  const email = typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';
  if (!id || !email || !isAdminRole(data.role)) return null;
  return {
    id,
    email,
    name: typeof data.name === 'string' ? data.name : email,
    role: data.role,
    locked: data.locked === true,
    lastLoginAt: typeof data.lastLoginAt === 'string' ? data.lastLoginAt : null,
    invitedBy: parseEditorRef(data.invitedBy),
    createdAt: typeof data.createdAt === 'string' ? data.createdAt : new Date(0).toISOString(),
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : new Date(0).toISOString(),
  };
}

function parseAuditEntry(id: string, raw: unknown): AuditEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;
  const actor = parseEditorRef(data.actor);
  const action = data.action as AuditAction;
  if (!actor || !AUDIT_ACTIONS.includes(action) || typeof data.at !== 'string') return null;
  return {
    id,
    at: data.at,
    actor,
    action,
    target: typeof data.target === 'string' ? data.target : '',
    ...(typeof data.detail === 'string' && data.detail ? { detail: data.detail } : {}),
  };
}

async function readAdminFile(): Promise<AdminFileData> {
  try {
    const raw = JSON.parse(await fs.readFile(getAdminFilePath(), 'utf8')) as Record<string, unknown>;
    const users = Array.isArray(raw.users)
      ? raw.users
          .map((item) => parseAdminUser(String((item as { id?: unknown })?.id ?? ''), item))
          .filter((user): user is AdminUser => user !== null)
      : [];
    const audit = Array.isArray(raw.audit)
      ? raw.audit
          .map((item) => parseAuditEntry(String((item as { id?: unknown })?.id ?? ''), item))
          .filter((entry): entry is AuditEntry => entry !== null)
      : [];
    return { users, audit };
  } catch {
    return { users: [], audit: [] };
  }
}

async function writeAdminFile(data: AdminFileData): Promise<void> {
  const filePath = getAdminFilePath();
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.${crypto.randomUUID()}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(data, null, 2), 'utf8');
  await fs.rename(tempPath, filePath);
}

// Ghi tuần tự trên máy để hai lần lưu cùng lúc không đè nhau.
let fileQueue: Promise<unknown> = Promise.resolve();

function updateAdminFile(change: (data: AdminFileData) => void): Promise<void> {
  const run = fileQueue.then(async () => {
    const data = await readAdminFile();
    change(data);
    await writeAdminFile(data);
  });
  fileQueue = run.catch(() => undefined);
  return run;
}

// ---------------------------------------------------------------------------
// Người quản trị

export async function listAdminUsers(): Promise<AdminUser[]> {
  const db = await getFirestoreDb();
  const users = db
    ? (await db.collection(ADMIN_USERS_COLLECTION).get()).docs
        .map((doc) => parseAdminUser(doc.id, doc.data()))
        .filter((user): user is AdminUser => user !== null)
    : (await readAdminFile()).users;
  return users.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function getAdminUser(id: string): Promise<AdminUser | null> {
  if (!id) return null;
  const db = await getFirestoreDb();
  if (db) {
    const snap = await db.collection(ADMIN_USERS_COLLECTION).doc(id).get();
    return snap.exists ? parseAdminUser(snap.id, snap.data()) : null;
  }
  return (await readAdminFile()).users.find((user) => user.id === id) ?? null;
}

export async function findAdminUserByEmail(email: string): Promise<AdminUser | null> {
  const clean = email.trim().toLowerCase();
  if (!clean) return null;
  const db = await getFirestoreDb();
  if (db) {
    const snap = await db.collection(ADMIN_USERS_COLLECTION).where('email', '==', clean).limit(1).get();
    const doc = snap.docs[0];
    return doc ? parseAdminUser(doc.id, doc.data()) : null;
  }
  return (await readAdminFile()).users.find((user) => user.email === clean) ?? null;
}

/** Web đã có tài khoản riêng chưa. Có rồi thì mật khẩu chung thôi dùng. */
export async function hasAdminAccounts(): Promise<boolean> {
  const db = await getFirestoreDb();
  if (db) return !(await db.collection(ADMIN_USERS_COLLECTION).limit(1).get()).empty;
  return (await readAdminFile()).users.length > 0;
}

export async function saveAdminUser(user: AdminUser): Promise<void> {
  const db = await getFirestoreDb();
  if (db) {
    const { id, ...rest } = user;
    await db.collection(ADMIN_USERS_COLLECTION).doc(id).set(rest);
    return;
  }
  await updateAdminFile((data) => {
    const index = data.users.findIndex((item) => item.id === user.id);
    if (index >= 0) data.users[index] = user;
    else data.users.push(user);
  });
}

// ---------------------------------------------------------------------------
// Nhật ký hoạt động: chỉ thêm, không sửa, tự xoá bản quá 180 ngày

function auditCutoff(now: number): string {
  return new Date(now - AUDIT_RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString();
}

export async function recordAudit(
  actor: EditorRef,
  action: AuditAction,
  target: string,
  detail?: string,
  now = Date.now(),
): Promise<void> {
  const entry: AuditEntry = {
    id: `${now.toString(36)}-${crypto.randomBytes(4).toString('hex')}`,
    at: new Date(now).toISOString(),
    actor: { id: actor.id, name: actor.name },
    action,
    target: target.slice(0, 200),
    ...(detail ? { detail: detail.slice(0, 120) } : {}),
  };
  const db = await getFirestoreDb();
  if (db) {
    const { id, ...rest } = entry;
    await db.collection(ADMIN_AUDIT_COLLECTION).doc(id).set(rest);
    return;
  }
  await updateAdminFile((data) => {
    const cutoff = auditCutoff(now);
    data.audit = [...data.audit.filter((item) => item.at >= cutoff), entry];
  });
}

/** Việc gần nhất trước. Mỗi lần đọc cũng xoá bớt tối đa 100 bản quá hạn. */
export async function listAudit(now = Date.now()): Promise<AuditEntry[]> {
  const cutoff = auditCutoff(now);
  const db = await getFirestoreDb();
  if (db) {
    const collection = db.collection(ADMIN_AUDIT_COLLECTION);
    const old = await collection.where('at', '<', cutoff).limit(100).get();
    if (!old.empty) {
      const batch = db.batch();
      old.docs.forEach((doc) => batch.delete(doc.ref));
      await batch.commit();
    }
    const snap = await collection.orderBy('at', 'desc').limit(AUDIT_PAGE_SIZE).get();
    return snap.docs
      .map((doc) => parseAuditEntry(doc.id, doc.data()))
      .filter((entry): entry is AuditEntry => entry !== null);
  }
  return (await readAdminFile()).audit
    .filter((entry) => entry.at >= cutoff)
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, AUDIT_PAGE_SIZE);
}
