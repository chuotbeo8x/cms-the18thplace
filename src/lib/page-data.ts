import { mergeLomCatalogWithCms } from './catalog-merge';
import { defaultCmsState, getCmsState } from './cms-store';
import { fetchLomCatalog } from './lom-client';
import { resolveEffectiveTheme, sanitizeThemeId } from './themes';
import type { CmsState, MergedCatalogResult, ThemeTokens } from './types';

export async function loadStorefrontData(options?: {
  locationCode?: string | null;
  themePreview?: string | null;
  includeDraftPosts?: boolean;
}): Promise<{
  catalog: MergedCatalogResult;
  cmsState: CmsState;
  theme: ThemeTokens;
  previewThemeId: string | null;
  lomUnavailable: boolean;
}> {
  let cmsState: CmsState;
  try {
    cmsState = await getCmsState();
  } catch (err) {
    console.error('[cms] Failed to load CMS state, falling back to defaultCmsState:', err);
    cmsState = defaultCmsState();
  }
  const requestedLoc = options?.locationCode?.trim().toUpperCase() || null;
  const locationOverride = requestedLoc ? cmsState.locationThemes[requestedLoc] ?? null : null;

  const previewId =
    options?.themePreview === 'boutique' ||
    options?.themePreview === 'homestay' ||
    options?.themePreview === 'minimal'
      ? sanitizeThemeId(options.themePreview)
      : null;

  const effectiveSite = previewId
    ? { ...cmsState.siteConfig, themeId: previewId }
    : cmsState.siteConfig;

  const theme = resolveEffectiveTheme(
    effectiveSite,
    previewId ? null : locationOverride,
  );

  try {
    const rawCatalog = await fetchLomCatalog({ locationCode: requestedLoc });
    const merged = mergeLomCatalogWithCms(rawCatalog, cmsState, {
      includeDraftPosts: options?.includeDraftPosts ?? false,
    });
    return {
      catalog: merged,
      cmsState,
      theme,
      previewThemeId: previewId,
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
      previewThemeId: previewId,
      lomUnavailable: true,
    };
  }
}
