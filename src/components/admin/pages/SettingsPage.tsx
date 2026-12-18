'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Badge, PageHeader, Panel, QueryState, dividedListClass, useAdminErrorMessage } from '@/components/admin/ui';
import { formatDateTime } from '@/lib/format';
import { useAdminWorkspace } from '../workspace/AdminWorkspace';
import { AdminUsersPanel } from './AdminUsersPanel';
import { AuditLogPanel } from './AuditLogPanel';

/** Cài đặt: cho biết web đang lấy phòng từ đâu và lưu nội dung, ảnh ở đâu, bằng lời thường. */
const STATUS_ROW = 'grid gap-2 py-4 first:pt-0 last:pb-0 md:grid-cols-[13.75rem_minmax(0,1fr)]';

export function SettingsPage() {
  const t = useTranslations('admin.settings');
  const { data, loading, error, reload } = useAdminWorkspace();
  const errorMessage = useAdminErrorMessage();
  const [auditRefreshKey, setAuditRefreshKey] = useState(0);
  const live = data?.catalog.sourceMode === 'live';
  const firestore = data?.storage?.databaseBackend === 'firestore';
  const cloudImages = data?.storage?.storageBackend === 'firebase_storage';
  const locations = data?.catalog.locations ?? [];

  return (
    <>
      <PageHeader title={t('title')} description={t('description')} />
      <QueryState
        loading={loading && !data}
        error={!data && error ? errorMessage(error) : null}
        onRetry={() => void reload()}
        skeletonLines={4}
      >
        {data ? (
          <Panel>
            <dl className={dividedListClass}>
              <div className={STATUS_ROW}>
                <dt className="font-semibold">{t('rooms.label')}</dt>
                <dd className="flex flex-wrap items-center gap-2">
                  <Badge tone={live ? 'success' : 'warning'}>{live ? t('rooms.live') : t('rooms.demo')}</Badge>
                  <span className="text-sm text-stone-500">
                    {live
                      ? t('rooms.liveNote', { time: formatDateTime(data.catalog.generatedAt) })
                      : t('rooms.demoNote')}
                  </span>
                </dd>
              </div>
              <div className={STATUS_ROW}>
                <dt className="font-semibold">{t('location.label')}</dt>
                <dd className="flex flex-wrap items-center gap-2">
                  <span>{locations.map((loc) => loc.name).join(', ') || t('location.none')}</span>
                </dd>
              </div>
              <div className={STATUS_ROW}>
                <dt className="font-semibold">{t('content.label')}</dt>
                <dd className="flex flex-wrap items-center gap-2">
                  <Badge tone={firestore ? 'success' : 'warning'}>{firestore ? t('content.cloud') : t('content.local')}</Badge>
                  {!firestore ? <span className="text-sm text-stone-500">{t('content.localNote')}</span> : null}
                </dd>
              </div>
              <div className={STATUS_ROW}>
                <dt className="font-semibold">{t('images.label')}</dt>
                <dd className="flex flex-wrap items-center gap-2">
                  <Badge tone={cloudImages ? 'success' : 'warning'}>{cloudImages ? t('images.cloud') : t('images.local')}</Badge>
                  {!cloudImages ? <span className="text-sm text-stone-500">{t('images.localNote')}</span> : null}
                </dd>
              </div>
            </dl>
          </Panel>
        ) : null}
      </QueryState>
      <AdminUsersPanel onMutated={() => setAuditRefreshKey((n) => n + 1)} />
      <AuditLogPanel refreshKey={auditRefreshKey} />
    </>
  );
}
