import { cache } from 'react';
import { headers } from 'next/headers';
import { extractVisitorIp } from './api-utils';
import { mergeLomCatalogWithCms } from './catalog-merge';
import {
  defaultCmsState,
  getCmsState,
  getStudioWorkspaceData,
  getThemeVersionPreviewSite,
} from './cms-store';
import { applyDesignToSite, designFromSite } from './theme-versions';
import { fetchLomCatalog, getLockedLocationCode } from './lom-client';
import { resolveTheme } from './themes';
import type { CmsState, MergedCatalogResult, ThemeTokens } from './types';

/**
 * Trong một lượt mở trang, phần tiêu đề (metadata) và nội dung trang cùng cần dữ liệu web và danh sách phòng.
 * Gói bằng cache() để mỗi lượt chỉ đọc Firebase và gọi LOM một lần, đỡ tốn hạn mức miễn phí.
 */
export const getCmsStateForRequest = cache(getCmsState);
/**
 * Gửi kèm IP của khách để LOM tính giới hạn số lượt xem cho từng khách,
 * thay vì cho cả máy chủ CMS (mọi khách dùng chung một hạn mức).
 */
async function visitorIpForRequest(): Promise<string | null> {
  try {
    return extractVisitorIp({ headers: await headers() });
  } catch {
    // Ngoài một lượt mở trang (ví dụ lúc build) thì không có header.
    return null;
  }
}

const fetchLomCatalogForRequest = cache(async (locationCode: string | null) =>
  fetchLomCatalog({ locationCode }, { clientIp: await visitorIpForRequest() }),
);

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
    cmsState = await getCmsStateForRequest();
    if (options?.previewVersionId) {
      const site = await getThemeVersionPreviewSite(options.previewVersionId);
      if (site) {
        cmsState = { ...cmsState, siteConfig: site };
        isVersionPreview = true;
      }
    } else if (options?.useDraft) {
      const workspace = await getStudioWorkspaceData(cmsState);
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
  const lockedLoc = getLockedLocationCode();
  const rawLoc = options?.locationCode?.trim().toUpperCase() || null;
  const requestedLoc = lockedLoc && (!rawLoc || rawLoc === lockedLoc) ? lockedLoc : rawLoc;
  const theme = resolveTheme(cmsState.siteConfig.theme);
  const includeDraftPosts = options?.includeDraftPosts ?? false;

  try {
    const rawCatalog = await fetchLomCatalogForRequest(requestedLoc);
    const merged = mergeLomCatalogWithCms(rawCatalog, cmsState, {
      includeDraftPosts,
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
    const mergedOffline = mergeLomCatalogWithCms(
      {
        generatedAt: new Date().toISOString(),
        catalogVersion: 'offline',
        sourceMode: 'live',
        locations: [],
      },
      cmsState,
      { includeDraftPosts },
    );
    return {
      catalog: mergedOffline,
      cmsState,
      theme,
      isDraftPreview,
      isVersionPreview,
      lomUnavailable: true,
    };
  }
}
