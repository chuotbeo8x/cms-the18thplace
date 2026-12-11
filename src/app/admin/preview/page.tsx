import { Lock } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { ButtonLink, Panel } from '@/components/admin/ui';
import { StudioPreviewClient } from '@/components/admin/StudioPreviewClient';
import { isAdminSession } from '@/lib/auth';
import { mergeLomCatalogWithCms } from '@/lib/catalog-merge';
import { defaultCmsState, getCmsState, getStudioWorkspaceData } from '@/lib/cms-store';
import { fetchLomCatalog } from '@/lib/lom-client';
import type { CmsState, MergedCatalogResult } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function AdminStudioPreviewPage() {
  const authenticated = await isAdminSession();

  if (!authenticated) {
    const t = await getTranslations('admin.previewGate');
    return (
      <div className="aui-root admin-login">
        <Panel className="admin-login__panel">
          <h1 className="admin-login__title">
            <Lock size={20} aria-hidden="true" />
            {t('title')}
          </h1>
          <p className="admin-login__intro">{t('intro')}</p>
          <ButtonLink href="/admin" variant="primary">
            {t('goToLogin')}
          </ButtonLink>
        </Panel>
      </div>
    );
  }

  let cmsState: CmsState;
  let initialSiteConfig;
  let initialLocationThemes;
  try {
    const [state, workspace] = await Promise.all([getCmsState(), getStudioWorkspaceData()]);
    cmsState = state;
    initialSiteConfig = workspace.draft?.siteConfig ?? workspace.siteConfig;
    initialLocationThemes = workspace.draft?.locationThemes ?? workspace.locationThemes;
  } catch {
    cmsState = defaultCmsState();
    initialSiteConfig = cmsState.siteConfig;
    initialLocationThemes = cmsState.locationThemes;
  }

  let catalog: MergedCatalogResult;
  let lomUnavailable = false;
  try {
    const rawCatalog = await fetchLomCatalog();
    catalog = mergeLomCatalogWithCms(rawCatalog, cmsState, { includeDraftPosts: false });
  } catch {
    lomUnavailable = true;
    catalog = {
      generatedAt: new Date().toISOString(),
      catalogVersion: 'offline',
      sourceMode: 'live',
      locations: [],
      spaces: [],
      archivedProfiles: [],
      posts: [],
    };
  }

  return (
    <StudioPreviewClient
      initialSiteConfig={initialSiteConfig}
      initialLocationThemes={initialLocationThemes}
      catalog={catalog}
      lomUnavailable={lomUnavailable}
    />
  );
}
