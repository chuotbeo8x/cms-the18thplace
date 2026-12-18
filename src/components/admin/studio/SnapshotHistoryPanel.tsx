'use client';

import { RotateCcw, UploadCloud } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { Button, EmptyState } from '@/components/admin/ui';
import type { StudioSnapshot } from '@/lib/types';
import { BrandDot, studioCardClass, studioHintClass, studioStackClass } from './studio-ui';

interface SnapshotHistoryPanelProps {
  snapshots: StudioSnapshot[];
  busy: boolean;
  onRestoreSnapshot: (snapshotId: string, mode: 'draft' | 'publish') => Promise<void>;
}

/** Các lần đăng lên web gần nhất; mở lại để sửa hoặc đăng lại. */
export function SnapshotHistoryPanel({ snapshots, busy, onRestoreSnapshot }: SnapshotHistoryPanelProps) {
  const t = useTranslations('admin.studio.history');
  const format = useFormatter();

  if (snapshots.length === 0) {
    return <EmptyState title={t('emptyTitle')} description={t('emptyText')} />;
  }

  return (
    <div className={studioStackClass}>
      <p className={studioHintClass}>{t('intro')}</p>

      {snapshots.map((snap) => {
        const title =
          snap.kind === 'switch' && snap.versionName
            ? t('switched', { name: snap.versionName })
            : snap.kind === 'restore' && snap.versionName
              ? t('restored', { name: snap.versionName })
              : snap.label;
        const brandColor = snap.siteConfig.theme?.brandColor;
        const blockCount = snap.siteConfig.blocks?.length ?? snap.siteConfig.sections.length;
        const createdAt = Date.parse(snap.createdAt);

        return (
          <article key={snap.id} className={studioCardClass}>
            <div className="flex min-w-0 items-center gap-2">
              <h3 className="min-w-0 flex-1 truncate text-sm font-semibold text-stone-900">{title}</h3>
              <BrandDot color={brandColor} />
            </div>

            <p className="text-xs text-stone-500 tabular-nums">
              {Number.isFinite(createdAt)
                ? format.dateTime(new Date(createdAt), { dateStyle: 'short', timeStyle: 'short' })
                : snap.createdAt}
              {' · '}
              {t('blocks', { count: blockCount })}
              {snap.kind !== 'switch' && snap.kind !== 'restore' && snap.versionName
                ? ` · ${t('versionName', { name: snap.versionName })}`
                : null}
            </p>

            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                icon={<RotateCcw size={16} aria-hidden="true" />}
                disabled={busy}
                onClick={() => void onRestoreSnapshot(snap.id, 'draft')}
              >
                {t('toDraft')}
              </Button>
              <Button
                size="sm"
                variant="primary"
                icon={<UploadCloud size={16} aria-hidden="true" />}
                disabled={busy}
                onClick={() => void onRestoreSnapshot(snap.id, 'publish')}
              >
                {t('publish')}
              </Button>
            </div>
          </article>
        );
      })}
    </div>
  );
}
