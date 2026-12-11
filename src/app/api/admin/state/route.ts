import { NextResponse } from 'next/server';
import { visiblePostsFor } from '@/lib/admin-roles';
import { handleGatewayError, requireAdmin } from '@/lib/api-utils';
import { mergeLomCatalogWithCms } from '@/lib/catalog-merge';
import {
  getCmsState,
  getStorageDiagnostics,
  getStudioWorkspaceData,
  getThemeVersionsData,
} from '@/lib/cms-store';
import { fetchLomCatalog } from '@/lib/lom-client';
import { getPublicSiteInfo } from '@/lib/site-url';
import { BUILTIN_THEME_PACKAGES } from '@/theme-packages';

export async function GET(req: Request) {
  const gate = await requireAdmin(req);
  if (gate.denied) return gate.denied;

  try {
    // Danh sách giao diện đọc trước: lần đầu nó tự tạo giao diện đầu tiên và ghi mã vào cấu hình web.
    const themeVersions = await getThemeVersionsData();
    const [catalog, cmsState, workspace] = await Promise.all([
      fetchLomCatalog(),
      getCmsState(),
      getStudioWorkspaceData(),
    ]);
    const merged = mergeLomCatalogWithCms(catalog, cmsState, { includeDraftPosts: true, includeEditors: true });
    // Người viết bài chỉ thấy bài của mình.
    merged.posts = visiblePostsFor(gate.principal, merged.posts);
    return NextResponse.json(
      {
        catalog: merged,
        siteConfig: cmsState.siteConfig,
        roomProfiles: cmsState.roomProfiles,
        posts: visiblePostsFor(gate.principal, cmsState.posts),
        draft: workspace.draft,
        snapshots: workspace.snapshots,
        themeVersions: themeVersions.versions,
        activeThemeVersionId: themeVersions.activeId,
        themePackages: BUILTIN_THEME_PACKAGES,
        storage: getStorageDiagnostics(),
        publicSite: getPublicSiteInfo(),
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (err) {
    return handleGatewayError(err);
  }
}
