import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { GET as getAudit } from '@/app/api/admin/audit/route';
import { POST as postLogin } from '@/app/api/admin/login/route';
import { POST as postPasswordReset } from '@/app/api/admin/password-reset/route';
import { PUT as putPost, DELETE as deletePost } from '@/app/api/admin/posts/[id]/route';
import { POST as postPost } from '@/app/api/admin/posts/route';
import { GET as getState } from '@/app/api/admin/state/route';
import { PATCH as patchUser } from '@/app/api/admin/users/[id]/route';
import { GET as getUsers, POST as postUser } from '@/app/api/admin/users/route';
import { POST as postSetup } from '@/app/api/admin/users/setup/route';
import {
  adminUserStatus,
  can,
  canOpenSection,
  firstAllowedSection,
  type AdminRole,
  type AdminUser,
  type AuditEntry,
} from '@/lib/admin-roles';
import { listAudit, recordAudit } from '@/lib/admin-users-store';
import { ADMIN_SESSION_COOKIE, createSessionToken, principalFromToken } from '@/lib/auth';
import { mergeLomCatalogWithCms } from '@/lib/catalog-merge';
import { getCmsState } from '@/lib/cms-store';
import { setIdentityProviderForTests, type IdentityProvider } from '@/lib/identity';
import { fetchLomCatalog } from '@/lib/lom-client';
import { DEV_ADMIN_PASSWORD } from '@/lib/admin-dev-defaults';
import type { CmsPost } from '@/lib/types';

/** Firebase giả: giữ email, mật khẩu và các thư đã gửi trong bộ nhớ. */
class FakeIdentity implements IdentityProvider {
  accounts = new Map<string, { uid: string; password: string | null }>();
  sent: string[] = [];
  private next = 1;

  async signIn(email: string, password: string) {
    const account = this.accounts.get(email);
    if (!account || account.password === null || account.password !== password) {
      return { ok: false as const, reason: 'invalid' as const };
    }
    return { ok: true as const, uid: account.uid };
  }

  async ensureUser(email: string, password?: string) {
    const existing = this.accounts.get(email);
    if (existing) return { uid: existing.uid, existed: true };
    const uid = `uid-${this.next++}`;
    this.accounts.set(email, { uid, password: password ?? null });
    return { uid, existed: false };
  }

  async sendPasswordReset(email: string) {
    this.sent.push(email);
    return true;
  }

  /** Người được mời bấm thư và tự đặt mật khẩu. */
  setPassword(email: string, password: string) {
    const account = this.accounts.get(email);
    if (account) account.password = password;
  }
}

const identity = new FakeIdentity();
let tempDir: string;
let prevDataFile: string | undefined;
let prevAllowShared: string | undefined;

beforeAll(async () => {
  tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'cms-admin-users-'));
  prevDataFile = process.env.CMS_DATA_FILE;
  prevAllowShared = process.env.CMS_ALLOW_SHARED_PASSWORD;
  process.env.CMS_DATA_FILE = path.join(tempDir, 'cms-store.json');
  delete process.env.CMS_ALLOW_SHARED_PASSWORD;
  setIdentityProviderForTests(identity);
});

afterAll(async () => {
  setIdentityProviderForTests(null);
  if (prevDataFile === undefined) delete process.env.CMS_DATA_FILE;
  else process.env.CMS_DATA_FILE = prevDataFile;
  if (prevAllowShared === undefined) delete process.env.CMS_ALLOW_SHARED_PASSWORD;
  else process.env.CMS_ALLOW_SHARED_PASSWORD = prevAllowShared;
  await fs.rm(tempDir, { recursive: true, force: true });
});

afterEach(() => {
  delete process.env.CMS_ALLOW_SHARED_PASSWORD;
});

let ipCounter = 1;
function request(url: string, method: string, body?: unknown, cookie?: string) {
  const headers: Record<string, string> = { 'x-real-ip': `10.0.0.${ipCounter++ % 250}` };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;
  return new Request(`http://localhost${url}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function cookieFor(uid?: string) {
  return `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(createSessionToken(Date.now(), undefined, uid)!)}`;
}

function cookieFromResponse(res: Response): string {
  const raw = res.headers.get('set-cookie') ?? '';
  return raw.split(';')[0];
}

async function errorCode(res: Response): Promise<string> {
  return ((await res.json()) as { error: string }).error;
}

const params = <T extends Record<string, string>>(value: T) => ({ params: Promise.resolve(value) });

describe('vai trò', () => {
  it('chia quyền đúng như đặc tả', () => {
    const matrix: Record<AdminRole, string[]> = {
      owner: ['rooms', 'posts', 'posts.publish', 'theme', 'brand', 'analytics', 'settings'],
      editor: ['rooms', 'posts', 'posts.publish', 'theme', 'brand', 'analytics'],
      writer: ['posts'],
    };
    const all = ['rooms', 'posts', 'posts.publish', 'theme', 'brand', 'analytics', 'settings'] as const;
    for (const role of Object.keys(matrix) as AdminRole[]) {
      for (const permission of all) {
        expect(can(role, permission), `${role} ${permission}`).toBe(matrix[role].includes(permission));
      }
    }
    expect(canOpenSection('editor', 'settings')).toBe(false);
    expect(firstAllowedSection('writer', ['rooms', 'posts', 'theme'])).toBe('posts');
  });

  it('suy ra trạng thái từ khoá và lần đăng nhập', () => {
    expect(adminUserStatus({ locked: false, lastLoginAt: null })).toBe('pending');
    expect(adminUserStatus({ locked: false, lastLoginAt: '2026-12-11T00:00:00Z' })).toBe('active');
    expect(adminUserStatus({ locked: true, lastLoginAt: null })).toBe('locked');
  });
});

describe('người quản trị từ đầu đến cuối', () => {
  const sharedCookie = cookieFor();
  let ownerCookie = '';
  let ownerId = '';
  let writer: AdminUser;
  let editor: AdminUser;
  let writerCookie = '';
  let editorCookie = '';
  let writerPostId = '';

  it('chưa có tài khoản riêng thì đăng nhập được bằng mật khẩu chung', async () => {
    const res = await postLogin(request('/api/admin/login', 'POST', { password: DEV_ADMIN_PASSWORD }));
    expect(res.status).toBe(200);
    expect(await principalFromToken(decodeURIComponent(cookieFromResponse(res).split('=')[1]))).toMatchObject({
      shared: true,
      role: 'owner',
    });
  });

  it('chưa tạo Chủ cơ sở thì chưa mời được ai', async () => {
    const res = await postUser(request('/api/admin/users', 'POST', { email: 'a@x.vn', role: 'writer' }, sharedCookie));
    expect(res.status).toBe(409);
    expect(await errorCode(res)).toBe('setup_required');
  });

  it('tạo Chủ cơ sở xong thì mật khẩu chung thôi dùng được', async () => {
    const short = await postSetup(
      request('/api/admin/users/setup', 'POST', { email: 'chu@x.vn', name: 'Chủ', password: 'ngan' }, sharedCookie),
    );
    expect(await errorCode(short)).toBe('password_too_short');

    const res = await postSetup(
      request('/api/admin/users/setup', 'POST', { email: 'Chu@X.vn ', name: 'Giáp', password: 'matkhau-dai' }, sharedCookie),
    );
    expect(res.status).toBe(201);
    ownerCookie = cookieFromResponse(res);
    const { viewer } = (await res.json()) as { viewer: { id: string; role: string; email: string } };
    expect(viewer).toMatchObject({ role: 'owner', email: 'chu@x.vn' });
    ownerId = viewer.id;

    // Phiên mật khẩu chung cũ hết tác dụng, và không đăng nhập lại bằng mật khẩu chung được nữa.
    expect((await getUsers(request('/api/admin/users', 'GET', undefined, sharedCookie))).status).toBe(401);
    const again = await postLogin(request('/api/admin/login', 'POST', { password: DEV_ADMIN_PASSWORD }));
    expect(await errorCode(again)).toBe('shared_password_off');

    // Lối cứu: bật CMS_ALLOW_SHARED_PASSWORD thì mật khẩu chung dùng lại được.
    process.env.CMS_ALLOW_SHARED_PASSWORD = 'true';
    const rescue = await postLogin(request('/api/admin/login', 'POST', { password: DEV_ADMIN_PASSWORD }));
    expect(rescue.status).toBe(200);
    const setupTwice = await postSetup(
      request('/api/admin/users/setup', 'POST', { email: 'b@x.vn', name: 'B', password: 'matkhau-dai' }, sharedCookie),
    );
    expect(await errorCode(setupTwice)).toBe('setup_done');
  });

  it('đăng nhập bằng email và mật khẩu riêng', async () => {
    const wrong = await postLogin(request('/api/admin/login', 'POST', { email: 'chu@x.vn', password: 'sai' }));
    expect(wrong.status).toBe(401);
    expect(await errorCode(wrong)).toBe('invalid_credentials');

    const res = await postLogin(request('/api/admin/login', 'POST', { email: 'CHU@x.vn', password: 'matkhau-dai' }));
    expect(res.status).toBe(200);
    ownerCookie = cookieFromResponse(res);
    expect(await principalFromToken(decodeURIComponent(ownerCookie.split('=')[1]))).toMatchObject({ id: ownerId });
  });

  it('mời người: gửi thư đặt mật khẩu, không cho trùng email', async () => {
    const res = await postUser(
      request('/api/admin/users', 'POST', { email: 'viet@x.vn', name: 'Lan', role: 'writer' }, ownerCookie),
    );
    expect(res.status).toBe(201);
    writer = ((await res.json()) as { user: AdminUser; emailSent: boolean }).user;
    expect(writer).toMatchObject({ role: 'writer', lastLoginAt: null, invitedBy: { id: ownerId } });
    expect(identity.sent).toContain('viet@x.vn');

    const dup = await postUser(request('/api/admin/users', 'POST', { email: 'VIET@x.vn', role: 'editor' }, ownerCookie));
    expect(dup.status).toBe(409);
    expect(await errorCode(dup)).toBe('email_taken');

    const badRole = await postUser(request('/api/admin/users', 'POST', { email: 'c@x.vn', role: 'boss' }, ownerCookie));
    expect(await errorCode(badRole)).toBe('invalid_role');

    const ed = await postUser(request('/api/admin/users', 'POST', { email: 'bientap@x.vn', role: 'editor' }, ownerCookie));
    editor = ((await ed.json()) as { user: AdminUser }).user;
    expect(editor.name).toBe('bientap');

    const list = (await (await getUsers(request('/api/admin/users', 'GET', undefined, ownerCookie))).json()) as {
      users: AdminUser[];
    };
    expect(list.users.map((user) => user.email)).toEqual(['chu@x.vn', 'viet@x.vn', 'bientap@x.vn']);
  });

  it('người được mời đặt mật khẩu rồi đăng nhập; lần đầu đăng nhập thì thành Đang hoạt động', async () => {
    identity.setPassword('viet@x.vn', 'viet-12345');
    identity.setPassword('bientap@x.vn', 'bientap-12345');
    const res = await postLogin(request('/api/admin/login', 'POST', { email: 'viet@x.vn', password: 'viet-12345' }));
    expect(res.status).toBe(200);
    writerCookie = cookieFromResponse(res);
    editorCookie = cookieFromResponse(
      await postLogin(request('/api/admin/login', 'POST', { email: 'bientap@x.vn', password: 'bientap-12345' })),
    );
    const list = (await (await getUsers(request('/api/admin/users', 'GET', undefined, ownerCookie))).json()) as {
      users: AdminUser[];
    };
    expect(adminUserStatus(list.users.find((user) => user.id === writer.id)!)).toBe('active');
  });

  it('người viết bài chỉ lưu nháp, không vào được mục khác', async () => {
    expect((await getUsers(request('/api/admin/users', 'GET', undefined, writerCookie))).status).toBe(403);
    expect((await getUsers(request('/api/admin/users', 'GET', undefined, editorCookie))).status).toBe(403);

    const published = await postPost(
      request('/api/admin/posts', 'POST', { title: 'Bài thử', bodyMarkdown: 'Nội dung', status: 'published' }, writerCookie),
    );
    expect(published.status).toBe(403);
    expect(await errorCode(published)).toBe('publish_not_allowed');

    const draft = await postPost(
      request('/api/admin/posts', 'POST', { title: 'Bài của Lan', bodyMarkdown: 'Nội dung', status: 'draft' }, writerCookie),
    );
    expect(draft.status).toBe(201);
    const post = ((await draft.json()) as { post: CmsPost }).post;
    writerPostId = post.id;
    expect(post.createdBy).toEqual({ id: writer.id, name: 'Lan' });
  });

  it('Quản lý nội dung đăng bài nháp; ghi vào nhật ký; người viết bài không sửa được bài đã đăng', async () => {
    const res = await putPost(
      request(`/api/admin/posts/${writerPostId}`, 'PUT', { title: 'Bài của Lan', bodyMarkdown: 'Nội dung', status: 'published' }, editorCookie),
      params({ id: writerPostId }),
    );
    expect(res.status).toBe(200);
    const post = ((await res.json()) as { post: CmsPost }).post;
    expect(post.createdBy?.id).toBe(writer.id);
    expect(post.updatedBy?.id).toBe(editor.id);

    const writerEdit = await putPost(
      request(`/api/admin/posts/${writerPostId}`, 'PUT', { title: 'Sửa', bodyMarkdown: 'x', status: 'draft' }, writerCookie),
      params({ id: writerPostId }),
    );
    expect(writerEdit.status).toBe(403);
    expect(await errorCode(writerEdit)).toBe('not_your_post');

    const writerDelete = await deletePost(
      request(`/api/admin/posts/${writerPostId}`, 'DELETE', undefined, writerCookie),
      params({ id: writerPostId }),
    );
    expect(writerDelete.status).toBe(403);

    const entries = (await (await getAudit(request('/api/admin/audit', 'GET', undefined, ownerCookie))).json()) as {
      entries: AuditEntry[];
    };
    expect(entries.entries[0]).toMatchObject({ action: 'post.publish', target: 'Bài của Lan', actor: { id: editor.id } });
    expect(entries.entries.map((entry) => entry.action)).toEqual(
      expect.arrayContaining(['admin.setup', 'admin.invite', 'post.publish']),
    );
  });

  it('người viết bài chỉ thấy bài của mình; web công khai không lộ tên người sửa', async () => {
    const managerPost = await postPost(
      request('/api/admin/posts', 'POST', { title: 'Bài quản lý', bodyMarkdown: 'Nội dung', status: 'draft' }, editorCookie),
    );
    expect(managerPost.status).toBe(201);

    const writerState = (await (await getState(request('/api/admin/state', 'GET', undefined, writerCookie))).json()) as {
      catalog: { posts: CmsPost[] };
    };
    expect(writerState.catalog.posts.map((post) => post.title)).toEqual(['Bài của Lan']);

    const editorState = (await (await getState(request('/api/admin/state', 'GET', undefined, editorCookie))).json()) as {
      catalog: { posts: CmsPost[] };
    };
    expect(editorState.catalog.posts.map((post) => post.title)).toEqual(
      expect.arrayContaining(['Bài của Lan', 'Bài quản lý']),
    );

    const publicCatalog = mergeLomCatalogWithCms(await fetchLomCatalog(), await getCmsState());
    for (const post of publicCatalog.posts) {
      expect(post).not.toHaveProperty('createdBy');
      expect(post).not.toHaveProperty('updatedBy');
    }
  });

  it('đổi vai trò, khoá người có hiệu lực ngay; luôn còn ít nhất một Chủ cơ sở', async () => {
    const self = await patchUser(request(`/api/admin/users/${ownerId}`, 'PATCH', { locked: true }, ownerCookie), params({ id: ownerId }));
    expect(await errorCode(self)).toBe('cannot_lock_self');

    const demote = await patchUser(
      request(`/api/admin/users/${ownerId}`, 'PATCH', { role: 'editor' }, ownerCookie),
      params({ id: ownerId }),
    );
    expect(demote.status).toBe(409);
    expect(await errorCode(demote)).toBe('last_owner');

    const promote = await patchUser(
      request(`/api/admin/users/${editor.id}`, 'PATCH', { role: 'owner' }, ownerCookie),
      params({ id: editor.id }),
    );
    expect(((await promote.json()) as { user: AdminUser }).user.role).toBe('owner');
    // Đổi vai trò có hiệu lực ngay ở lần bấm tiếp theo.
    expect((await getUsers(request('/api/admin/users', 'GET', undefined, editorCookie))).status).toBe(200);

    const lock = await patchUser(
      request(`/api/admin/users/${writer.id}`, 'PATCH', { locked: true }, ownerCookie),
      params({ id: writer.id }),
    );
    expect(lock.status).toBe(200);
    expect((await getState(request('/api/admin/state', 'GET', undefined, writerCookie))).status).toBe(401);
    const login = await postLogin(request('/api/admin/login', 'POST', { email: 'viet@x.vn', password: 'viet-12345' }));
    expect(await errorCode(login)).toBe('account_locked');

    const actions = (await listAudit()).map((entry) => entry.action);
    expect(actions).toEqual(expect.arrayContaining(['admin.role', 'admin.lock']));
  });

  it('quên mật khẩu: chỉ gửi cho email trong danh sách và chưa bị khoá, luôn trả lời giống nhau', async () => {
    identity.sent = [];
    for (const email of ['la@x.vn', 'viet@x.vn', 'chu@x.vn']) {
      const res = await postPasswordReset(request('/api/admin/password-reset', 'POST', { email }));
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ ok: true });
    }
    expect(identity.sent).toEqual(['chu@x.vn']);
  });

  it('gửi lại thư mời chỉ cho người chưa đặt mật khẩu', async () => {
    const pending = await postUser(request('/api/admin/users', 'POST', { email: 'moi@x.vn', role: 'writer' }, ownerCookie));
    const user = ((await pending.json()) as { user: AdminUser }).user;
    identity.sent = [];
    const resend = await patchUser(
      request(`/api/admin/users/${user.id}`, 'PATCH', { resendInvite: true }, ownerCookie),
      params({ id: user.id }),
    );
    expect(resend.status).toBe(200);
    expect(identity.sent).toEqual(['moi@x.vn']);

    const active = await patchUser(
      request(`/api/admin/users/${ownerId}`, 'PATCH', { resendInvite: true }, ownerCookie),
      params({ id: ownerId }),
    );
    expect(active.status).toBe(400);
  });
});

describe('nhật ký hoạt động', () => {
  it('chỉ giữ 180 ngày', async () => {
    const now = Date.parse('2026-12-11T00:00:00Z');
    const day = 24 * 60 * 60 * 1000;
    await recordAudit({ id: 'x', name: 'X' }, 'site.update', 'cũ', undefined, now - 200 * day);
    await recordAudit({ id: 'x', name: 'X' }, 'site.update', 'mới', undefined, now - day);
    const targets = (await listAudit(now)).map((entry) => entry.target);
    expect(targets).toContain('mới');
    expect(targets).not.toContain('cũ');
  });
});
