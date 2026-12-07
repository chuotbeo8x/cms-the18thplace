import { NextResponse } from 'next/server';
import { handleGatewayError, requireAdminOr401 } from '@/lib/api-utils';
import { mergeLomCatalogWithCms } from '@/lib/catalog-merge';
import { getCmsState, getStorageDiagnostics, getStudioWorkspaceData } from '@/lib/cms-store';
import { fetchLomCatalog } from '@/lib/lom-client';

export async function GET(req: Request) {
  const denied = requireAdminOr401(req);
  if (denied) return denied;

  try {
    const [catalog, cmsState, workspace] = await Promise.all([
      fetchLomCatalog(),
      getCmsState(),
      getStudioWorkspaceData(),
    ]);
    const merged = mergeLomCatalogWithCms(catalog, cmsState, { includeDraftPosts: true });
    return NextResponse.json(
      {
        catalog: merged,
        siteConfig: cmsState.siteConfig,
        locationThemes: cmsState.locationThemes,
        roomProfiles: cmsState.roomProfiles,
        posts: cmsState.posts,
        draft: workspace.draft,
        savedThemes: workspace.savedThemes,
        snapshots: workspace.snapshots,
        storage: getStorageDiagnostics(),
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (err) {
    return handleGatewayError(err);
  }
}
