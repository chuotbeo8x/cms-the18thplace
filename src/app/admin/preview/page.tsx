import { getTranslations } from 'next-intl/server';
import { ButtonLink } from '@/components/admin/ui';
import { AuthCard, AuthIntro } from '@/components/admin/workspace/AuthCard';
import { StudioPreviewClient } from '@/components/admin/StudioPreviewClient';
import { can } from '@/lib/admin-roles';
import { getSessionPrincipal } from '@/lib/auth';
import { mergeLomCatalogWithCms } from '@/lib/catalog-merge';
import { defaultCmsState, getCmsState, getStudioWorkspaceData } from '@/lib/cms-store';
import { fetchLomCatalog } from '@/lib/lom-client';
import { applyDesignToSite, designFromSite } from '@/lib/theme-versions';
import type { CmsState, MergedCatalogResult } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function AdminStudioPreviewPage() {
  const principal = await getSessionPrincipal();
  const authenticated = Boolean(principal && can(principal.role, 'theme'));

  if (!authenticated) {
    const t = await getTranslations('admin.previewGate');
    return (
      <AuthCard title={t('title')}>
        <AuthIntro>{t('intro')}</AuthIntro>
        <ButtonLink href="/admin" variant="primary">
          {t('goToLogin')}
        </ButtonLink>
      </AuthCard>
    );
  }

  let cmsState: CmsState;
  let initialSiteConfig;
  try {
    const state = await getCmsState();
    const workspace = await getStudioWorkspaceData(state);
    cmsState = state;
    initialSiteConfig = workspace.draft
      ? applyDesignToSite(workspace.siteConfig, designFromSite(workspace.draft.siteConfig))
      : workspace.siteConfig;
  } catch {
    cmsState = defaultCmsState();
    initialSiteConfig = cmsState.siteConfig;
  }

  let catalog: MergedCatalogResult;
  let lomUnavailable = false;
  try {
    const rawCatalog = await fetchLomCatalog();
    catalog = mergeLomCatalogWithCms(rawCatalog, cmsState, { includeDraftPosts: false });
  } catch {
    lomUnavailable = true;
    catalog = mergeLomCatalogWithCms(
      {
        generatedAt: new Date().toISOString(),
        catalogVersion: 'offline',
        sourceMode: 'live',
        locations: [],
      },
      cmsState,
      { includeDraftPosts: false },
    );
  }

  return (
    <StudioPreviewClient
      initialSiteConfig={initialSiteConfig}
      catalog={catalog}
      lomUnavailable={lomUnavailable}
    />
  );
}
