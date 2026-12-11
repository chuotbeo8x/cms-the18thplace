'use client';

import { useTranslations } from 'next-intl';
import { QueryState, useAdminErrorMessage, useToast } from '@/components/admin/ui';
import { ThemeBlockStudio, type StudioWorkspacePatch } from '@/components/admin/studio/ThemeBlockStudio';
import { useAdminWorkspace } from '../workspace/AdminWorkspace';

/** Trang Giao diện: mở Theme Studio trên toàn bề rộng. */
export function ThemePage() {
  const t = useTranslations('admin.theme');
  const { data, loading, error, reload, patch } = useAdminWorkspace();
  const errorMessage = useAdminErrorMessage();
  const toast = useToast();

  function handleWorkspaceUpdated(update: StudioWorkspacePatch) {
    patch(
      Object.fromEntries(Object.entries(update).filter(([, value]) => value !== undefined)) as StudioWorkspacePatch,
    );
  }

  return (
    <QueryState
      loading={loading && !data}
      error={!data && error ? errorMessage(error) : null}
      onRetry={() => void reload()}
      skeletonLines={10}
    >
      {data ? (
        <div className="admin-studio-host">
          <h1 className="aui-sr-only">{t('title')}</h1>
          <ThemeBlockStudio
            catalog={data.catalog}
            publishedSiteConfig={data.siteConfig}
            publishedLocationThemes={data.locationThemes}
            initialDraft={data.draft ?? null}
            initialSavedThemes={data.savedThemes ?? []}
            initialSnapshots={data.snapshots ?? []}
            onWorkspaceUpdated={handleWorkspaceUpdated}
            onStateChanged={reload}
            onNotice={(notice) => {
              if (!notice) return;
              if (notice.tone === 'ok') toast.success(notice.text);
              else toast.error(notice.text);
            }}
          />
        </div>
      ) : null}
    </QueryState>
  );
}
