'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { FormSection, Panel, QueryState, dividedListClass, useAdminErrorMessage } from '@/components/admin/ui';
import { adminFetch } from '@/lib/admin-api';
import { AUDIT_RETENTION_DAYS, isAdminRole, SHARED_ACTOR_ID, type AuditEntry } from '@/lib/admin-roles';
import { formatDateTime } from '@/lib/format';

/** "Nhật ký hoạt động": ai đã đăng, gỡ, xoá bài, đổi giao diện, mời hay khoá người. Giữ 180 ngày. */
export function AuditLogPanel({ refreshKey = 0 }: { refreshKey?: number }) {
  const t = useTranslations('admin.audit');
  const tUsers = useTranslations('admin.users');
  const errorMessage = useAdminErrorMessage();
  const [entries, setEntries] = useState<AuditEntry[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    adminFetch<{ entries: AuditEntry[] }>('/api/admin/audit')
      .then((payload) => {
        if (active) setEntries(payload.entries);
      })
      .catch((err: unknown) => {
        if (active) setError(err);
      });
    return () => {
      active = false;
    };
  }, [attempt, refreshKey]);

  return (
    <FormSection title={t('title')} description={t('description', { days: AUDIT_RETENTION_DAYS })}>
      <QueryState
        loading={!entries && !error}
        error={error ? errorMessage(error) : null}
        onRetry={() => {
          setError(null);
          setAttempt((n) => n + 1);
        }}
        empty={entries?.length === 0}
        emptyTitle={t('empty')}
        skeletonLines={4}
      >
        <Panel>
          <ul className={dividedListClass}>
            {(entries ?? []).map((entry) => (
              <li key={entry.id} className="grid gap-1 py-2 text-sm md:grid-cols-[9.5rem_minmax(0,1fr)]">
                <span className="text-stone-500 tabular-nums">{formatDateTime(entry.at)}</span>
                <span>
                  {t(`actions.${entry.action}`, {
                    who: entry.actor.id === SHARED_ACTOR_ID ? t('sharedActor') : entry.actor.name,
                    target: entry.target,
                    detail: isAdminRole(entry.detail) ? tUsers(`roles.${entry.detail}`) : (entry.detail ?? ''),
                  })}
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      </QueryState>
    </FormSection>
  );
}
