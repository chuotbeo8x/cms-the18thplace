'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Badge, PageHeader, Panel, QueryState, useAdminErrorMessage } from '@/components/admin/ui';
import { formatDateTime } from '@/lib/format';
import { useAdminWorkspace } from '../workspace/AdminWorkspace';
import { AdminUsersPanel } from './AdminUsersPanel';
import { AuditLogPanel } from './AuditLogPanel';

/** Cài đặt: cho biết web đang lấy phòng từ đâu và lưu nội dung, ảnh ở đâu, bằng lời thường. */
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
            <dl className="admin-status-list">
              <div className="admin-status-list__row">
                <dt>{t('rooms.label')}</dt>
                <dd>
                  <Badge tone={live ? 'success' : 'warning'}>{live ? t('rooms.live') : t('rooms.demo')}</Badge>
                  <span className="admin-status-list__note">
                    {live
                      ? t('rooms.liveNote', { time: formatDateTime(data.catalog.generatedAt) })
                      : t('rooms.demoNote')}
                  </span>
                </dd>
              </div>
              <div className="admin-status-list__row">
                <dt>{t('location.label')}</dt>
                <dd>
                  <span>{locations.map((loc) => loc.name).join(', ') || t('location.none')}</span>
                </dd>
              </div>
              <div className="admin-status-list__row">
                <dt>{t('content.label')}</dt>
                <dd>
                  <Badge tone={firestore ? 'success' : 'warning'}>{firestore ? t('content.cloud') : t('content.local')}</Badge>
                  {!firestore ? <span className="admin-status-list__note">{t('content.localNote')}</span> : null}
                </dd>
              </div>
              <div className="admin-status-list__row">
                <dt>{t('images.label')}</dt>
                <dd>
                  <Badge tone={cloudImages ? 'success' : 'warning'}>{cloudImages ? t('images.cloud') : t('images.local')}</Badge>
                  {!cloudImages ? <span className="admin-status-list__note">{t('images.localNote')}</span> : null}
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
