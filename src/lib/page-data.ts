import { mergeLomCatalogWithCms } from './catalog-merge';
import {
  defaultCmsState,
  getCmsState,
  getStudioWorkspaceData,
  getThemeVersionPreviewSite,
} from './cms-store';
import { applyDesignToSite, designFromSite } from './theme-versions';
import { fetchLomCatalog } from './lom-client';
import { resolveTheme } from './themes';
import type { CmsState, MergedCatalogResult, ThemeTokens } from './types';

export async function loadStorefrontData(options?: {
  locationCode?: string | null;
  includeDraftPosts?: boolean;
  useDraft?: boolean;
  /** Xem thử một giao diện chưa dùng. Chỉ truyền khi đã kiểm tra là quản trị viên. */
  previewVersionId?: string | null;
}): Promise<{
  catalog: MergedCatalogResult;
  cmsState: CmsState;
  theme: ThemeTokens;
  isDraftPreview: boolean;
  isVersionPreview: boolean;
  lomUnavailable: boolean;
}> {
  let cmsState: CmsState;
  let isDraftPreview = false;
  let isVersionPreview = false;
  try {
    cmsState = await getCmsState();
    if (options?.previewVersionId) {
      const site = await getThemeVersionPreviewSite(options.previewVersionId);
      if (site) {
        cmsState = { ...cmsState, siteConfig: site };
        isVersionPreview = true;
      }
    } else if (options?.useDraft) {
      const workspace = await getStudioWorkspaceData();
      if (workspace.draft) {
        // Bản nháp chỉ mang phần giao diện; tên, liên hệ lấy theo bản đang chạy.
        cmsState = {
          ...cmsState,
          siteConfig: applyDesignToSite(cmsState.siteConfig, designFromSite(workspace.draft.siteConfig)),
        };
        isDraftPreview = true;
      }
    }
  } catch (err) {
    console.error('[cms] Failed to load CMS state, falling back to defaultCmsState:', err);
    cmsState = defaultCmsState();
  }
  const requestedLoc = options?.locationCode?.trim().toUpperCase() || null;
  const theme = resolveTheme(cmsState.siteConfig.theme);

  try {
    const rawCatalog = await fetchLomCatalog({ locationCode: requestedLoc });
    const merged = mergeLomCatalogWithCms(rawCatalog, cmsState, {
      includeDraftPosts: options?.includeDraftPosts ?? false,
    });
    return {
      catalog: merged,
      cmsState,
      theme,
      isDraftPreview,
      isVersionPreview,
      lomUnavailable: false,
    };
  } catch {
    return {
      catalog: {
        generatedAt: new Date().toISOString(),
        catalogVersion: 'offline',
        sourceMode: 'live',
        locations: [],
        spaces: [],
        archivedProfiles: [],
        posts: [],
      },
      cmsState,
      theme,
      isDraftPreview,
      isVersionPreview,
      lomUnavailable: true,
    };
  }
}
