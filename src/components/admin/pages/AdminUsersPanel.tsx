'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { UserPlus } from 'lucide-react';
import {
  Badge,
  Button,
  Callout,
  ConfirmDialog,
  EmptyState,
  Field,
  FormGrid,
  FormSection,
  Menu,
  Panel,
  QueryState,
  Select,
  TextInput,
  cx,
  dividedListClass,
  rowClass,
  useAdminErrorMessage,
  useToast,
  type BadgeTone,
} from '@/components/admin/ui';
import { adminFetch, adminSend } from '@/lib/admin-api';
import {
  ADMIN_ROLES,
  adminUserStatus,
  MIN_ADMIN_PASSWORD_LENGTH,
  type AdminRole,
  type AdminUser,
  type AdminUserStatus,
} from '@/lib/admin-roles';
import { formatDateTime } from '@/lib/format';
import { useAdminWorkspace } from '../workspace/AdminWorkspace';

interface UsersPayload {
  users: AdminUser[];
  max: number;
  accountLoginAvailable: boolean;
}

const STATUS_TONE: Record<AdminUserStatus, BadgeTone> = { active: 'success', pending: 'warning', locked: 'danger' };

/**
 * "Người quản trị" trong Cài đặt (chỉ Chủ cơ sở thấy):
 * lần đầu thì tạo tài khoản Chủ cơ sở, sau đó mời người, đổi vai trò, khoá, mở khoá.
 */
export function AdminUsersPanel({ onMutated }: { onMutated?: () => void } = {}) {
  const t = useTranslations('admin.users');
  const errorMessage = useAdminErrorMessage();
  const toast = useToast();
  const router = useRouter();
  const { viewer } = useAdminWorkspace();
  const [payload, setPayload] = useState<UsersPayload | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [inviting, setInviting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [lockTarget, setLockTarget] = useState<AdminUser | null>(null);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      setPayload(await adminFetch<UsersPayload>('/api/admin/users'));
    } catch (err) {
      setLoadError(err);
    }
  }, []);

  useEffect(() => {
    let active = true;
    adminFetch<UsersPayload>('/api/admin/users')
      .then((next) => {
        if (active) setPayload(next);
      })
      .catch((err: unknown) => {
        if (active) setLoadError(err);
      });
    return () => {
      active = false;
    };
  }, []);

  const roleOptions = ADMIN_ROLES.map((role) => ({ value: role, label: t(`roles.${role}`) }));

  async function update(
    user: AdminUser,
    change: { role?: AdminRole; locked?: boolean; resendInvite?: boolean },
  ): Promise<boolean> {
    setBusyId(user.id);
    try {
      const { user: next } = await adminSend<{ user: AdminUser }>(`/api/admin/users/${encodeURIComponent(user.id)}`, 'PATCH', change);
      setPayload((prev) => (prev ? { ...prev, users: prev.users.map((item) => (item.id === next.id ? next : item)) } : prev));
      toast.success(
        change.resendInvite
          ? t('inviteResent', { email: user.email })
          : change.locked === true
            ? t('lockedDone', { name: user.name })
            : change.locked === false
              ? t('unlockedDone', { name: user.name })
              : t('roleChanged', { name: user.name, role: t(`roles.${next.role}`) }),
      );
      onMutated?.();
      // Tự đổi vai trò của mình thì tải lại để thanh bên đổi theo.
      if (user.id === viewer.id) router.refresh();
      return true;
    } catch (err) {
      toast.error(errorMessage(err));
      return false;
    } finally {
      setBusyId(null);
    }
  }

  const users = payload?.users ?? [];
  const needsSetup = Boolean(payload) && users.length === 0;

  return (
    <FormSection title={t('title')} description={t('description')}>
      <QueryState
        loading={!payload && !loadError}
        error={loadError ? errorMessage(loadError) : null}
        onRetry={() => void load()}
        skeletonLines={3}
      >
        {payload && !payload.accountLoginAvailable ? (
          <Callout tone="warning" title={t('loginNotReady')}>
            {t('loginNotReadyText')}
          </Callout>
        ) : null}
        {payload && needsSetup ? (
          payload.accountLoginAvailable && viewer.shared ? (
            <SetupOwnerForm
              onDone={() => {
                onMutated?.();
                router.refresh();
              }}
            />
          ) : null
        ) : payload ? (
          <>
            <ul className={dividedListClass}>
              {users.map((user) => {
                const status = adminUserStatus(user);
                const isSelf = user.id === viewer.id;
                const busy = busyId === user.id;
                return (
                  <li key={user.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="flex min-w-0 flex-col gap-1">
                      <span className="font-semibold">
                        {user.name}
                        {isSelf ? <span className="ml-2 text-sm font-normal text-stone-500">{t('you')}</span> : null}
                      </span>
                      <span className="text-sm break-all text-stone-500">{user.email}</span>
                      <span className="flex flex-wrap items-center gap-2 text-sm text-stone-500">
                        <Badge tone={STATUS_TONE[status]}>{t(`status.${status}`)}</Badge>
                        {user.lastLoginAt ? t('lastLogin', { time: formatDateTime(user.lastLoginAt) }) : null}
                      </span>
                    </div>
                    <div className={rowClass}>
                      <Select
                        aria-label={t('roleLabel', { name: user.name })}
                        options={roleOptions}
                        value={user.role}
                        disabled={busy || user.locked}
                        onChange={(event) => void update(user, { role: event.target.value as AdminRole })}
                      />
                      <Menu
                        label={t('moreActions', { name: user.name })}
                        iconOnly
                        items={[
                          ...(status === 'pending'
                            ? [{ key: 'resend', label: t('resendInvite'), onSelect: () => void update(user, { resendInvite: true }) }]
                            : []),
                          user.locked
                            ? { key: 'unlock', label: t('unlock'), onSelect: () => void update(user, { locked: false }) }
                            : { key: 'lock', label: t('lock'), danger: true, disabled: isSelf, onSelect: () => setLockTarget(user) },
                        ]}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
            {users.length === 1 && !inviting ? (
              <EmptyState title={t('aloneTitle')} description={t('aloneText')} />
            ) : null}
            {inviting ? (
              <InviteForm
                roleOptions={roleOptions}
                onCancel={() => setInviting(false)}
                onInvited={(user, emailSent) => {
                  setPayload((prev) => (prev ? { ...prev, users: [...prev.users, user] } : prev));
                  setInviting(false);
                  onMutated?.();
                  if (emailSent) toast.success(t('invited', { email: user.email }));
                  else toast.error(t('inviteEmailFailed', { email: user.email }));
                }}
              />
            ) : (
              <div className={cx(rowClass, 'pt-3')}>
                <Button
                  variant="primary"
                  icon={<UserPlus size={16} aria-hidden="true" />}
                  disabled={!payload.accountLoginAvailable || users.length >= payload.max}
                  onClick={() => setInviting(true)}
                >
                  {t('invite')}
                </Button>
                <span className="text-sm text-stone-500">{t('count', { count: users.length, max: payload.max })}</span>
              </div>
            )}
          </>
        ) : null}
      </QueryState>
      <ConfirmDialog
        open={Boolean(lockTarget)}
        title={t('lockTitle', { name: lockTarget?.name ?? '' })}
        description={t('lockText')}
        confirmLabel={t('lock')}
        tone="danger"
        busy={Boolean(lockTarget && busyId === lockTarget.id)}
        onCancel={() => {
          if (lockTarget && busyId === lockTarget.id) return;
          setLockTarget(null);
        }}
        onConfirm={() => {
          const target = lockTarget;
          if (!target) return;
          void update(target, { locked: true }).then((ok) => {
            if (ok) setLockTarget(null);
          });
        }}
      />
    </FormSection>
  );
}

function SetupOwnerForm({ onDone }: { onDone: () => void }) {
  const t = useTranslations('admin.users');
  const errorMessage = useAdminErrorMessage();
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await adminSend('/api/admin/users/setup', 'POST', { email, name, password });
      onDone();
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <Panel>
      <form className="flex flex-col gap-4" onSubmit={submit}>
        <p>{t('setupIntro')}</p>
        <FormGrid>
          <Field label={t('nameLabel')}>
            {(ids) => <TextInput id={ids.id} describedBy={ids.describedBy} value={name} onChange={(e) => setName(e.target.value)} required />}
          </Field>
          <Field label={t('emailLabel')}>
            {(ids) => (
              <TextInput
                id={ids.id}
                describedBy={ids.describedBy}
                type="email"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            )}
          </Field>
          <Field label={t('passwordLabel')} hint={t('passwordHint', { min: MIN_ADMIN_PASSWORD_LENGTH })}>
            {(ids) => (
              <TextInput
                id={ids.id}
                describedBy={ids.describedBy}
                type="password"
                autoComplete="new-password"
                minLength={MIN_ADMIN_PASSWORD_LENGTH}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            )}
          </Field>
        </FormGrid>
        {error ? <Callout tone="warning" title={error} /> : null}
        <div>
          <Button type="submit" variant="primary" loading={saving}>
            {t('setupSubmit')}
          </Button>
        </div>
      </form>
    </Panel>
  );
}

function InviteForm({
  roleOptions,
  onCancel,
  onInvited,
}: {
  roleOptions: { value: string; label: string }[];
  onCancel: () => void;
  onInvited: (user: AdminUser, emailSent: boolean) => void;
}) {
  const t = useTranslations('admin.users');
  const tCommon = useTranslations('common');
  const errorMessage = useAdminErrorMessage();
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<AdminRole>('writer');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSending(true);
    setError(null);
    try {
      const { user, emailSent } = await adminSend<{ user: AdminUser; emailSent: boolean }>('/api/admin/users', 'POST', {
        email,
        name,
        role,
      });
      onInvited(user, emailSent);
    } catch (err) {
      setError(errorMessage(err));
      setSending(false);
    }
  }

  return (
    <Panel>
      <form className="flex flex-col gap-4" onSubmit={submit}>
        <p>{t('inviteIntro')}</p>
        <FormGrid>
          <Field label={t('emailLabel')}>
            {(ids) => (
              <TextInput id={ids.id} describedBy={ids.describedBy} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            )}
          </Field>
          <Field label={t('nameLabel')} optional>
            {(ids) => <TextInput id={ids.id} describedBy={ids.describedBy} value={name} onChange={(e) => setName(e.target.value)} />}
          </Field>
          <Field label={t('roleField')} hint={t(`roleHints.${role}`)}>
            {(ids) => (
              <Select
                id={ids.id}
                describedBy={ids.describedBy}
                options={roleOptions}
                value={role}
                onChange={(e) => setRole(e.target.value as AdminRole)}
              />
            )}
          </Field>
        </FormGrid>
        {error ? <Callout tone="warning" title={error} /> : null}
        <div className={cx(rowClass, 'pt-3')}>
          <Button type="submit" variant="primary" loading={sending}>
            {t('sendInvite')}
          </Button>
          <Button variant="ghost" onClick={onCancel}>
            {tCommon('actions.cancel')}
          </Button>
        </div>
      </form>
    </Panel>
  );
}
