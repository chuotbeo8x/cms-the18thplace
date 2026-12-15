import { NextResponse } from 'next/server';
import { can, visiblePostsFor } from '@/lib/admin-roles';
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

  const { role } = gate.principal;
  const canTheme = can(role, 'theme');
  const canBrand = can(role, 'brand');
  const canRooms = can(role, 'rooms');
  const canSettings = can(role, 'settings');

  try {
    const [catalog, cmsState] = await Promise.all([fetchLomCatalog(), getCmsState()]);
    const themeVersions = canTheme ? await getThemeVersionsData(cmsState) : null;
    const workspace = canTheme ? await getStudioWorkspaceData(cmsState) : null;
    const effectiveSiteConfig = workspace?.siteConfig ?? cmsState.siteConfig;
    const effectiveState =
      effectiveSiteConfig === cmsState.siteConfig ? cmsState : { ...cmsState, siteConfig: effectiveSiteConfig };

    const merged = mergeLomCatalogWithCms(catalog, effectiveState, { includeDraftPosts: true, includeEditors: true });
    merged.posts = visiblePostsFor(gate.principal, merged.posts);

    const safeSiteConfig =
      canTheme || canBrand
        ? effectiveSiteConfig
        : {
            brandName: effectiveSiteConfig.brandName,
            tagline: effectiveSiteConfig.tagline,
            heroBadge: '',
            heroTitle: '',
            heroSubtitle: '',
            heroImageUrl: '',
            storyTitle: '',
            storyMarkdown: '',
            contactEmail: '',
            contactPhone: '',
            contactAddress: '',
            footerNote: '',
            theme: effectiveSiteConfig.theme,
            sections: [],
            updatedAt: effectiveSiteConfig.updatedAt,
          };

    return NextResponse.json(
      {
        catalog: merged,
        siteConfig: safeSiteConfig,
        ...(canRooms ? { roomProfiles: effectiveState.roomProfiles } : {}),
        posts: visiblePostsFor(gate.principal, effectiveState.posts),
        ...(canTheme && workspace && themeVersions
          ? {
              draft: workspace.draft,
              snapshots: workspace.snapshots,
              themeVersions: themeVersions.versions,
              activeThemeVersionId: themeVersions.activeId,
              themePackages: BUILTIN_THEME_PACKAGES,
            }
          : {}),
        ...(canSettings ? { storage: getStorageDiagnostics() } : {}),
        ...(canBrand || canSettings ? { publicSite: getPublicSiteInfo() } : {}),
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (err) {
    return handleGatewayError(err);
  }
}
