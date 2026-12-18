'use client';

import { useTranslations } from 'next-intl';
import { QueryState, useAdminErrorMessage } from '@/components/admin/ui';
import { ThemeBlockStudio, type StudioWorkspacePatch } from '@/components/admin/studio/ThemeBlockStudio';
import { useAdminWorkspace } from '../workspace/AdminWorkspace';

/** Trang Giao diện: mở Theme Studio trên toàn bề rộng. */
export function ThemePage() {
  const t = useTranslations('admin.theme');
  const { data, loading, error, reload, patch } = useAdminWorkspace();
  const errorMessage = useAdminErrorMessage();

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
        <div className="flex min-w-0 flex-1 flex-col lg:min-h-0">
          <h1 className="sr-only">{t('title')}</h1>
          <ThemeBlockStudio
            catalog={data.catalog}
            publishedSiteConfig={data.siteConfig}
            initialDraft={data.draft ?? null}
            initialSnapshots={data.snapshots ?? []}
            initialVersions={data.themeVersions ?? []}
            initialActiveVersionId={data.activeThemeVersionId ?? ''}
            themePackages={data.themePackages ?? []}
            onWorkspaceUpdated={handleWorkspaceUpdated}
            onStateChanged={reload}
          />
        </div>
      ) : null}
    </QueryState>
  );
}
