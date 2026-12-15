import { sanitizeUrl, slugifyVi } from './format';
import type {
  ArchivedRoomProfile,
  CmsState,
  LomCatalogResponse,
  MergedCatalogResult,
  MergedLocation,
  MergedSpace,
} from './types';

/** Tên người sửa chỉ dành cho trang quản trị, không gửi ra web công khai. */
function withoutEditors<T extends { createdBy?: unknown; updatedBy?: unknown }>(item: T): T {
  const copy = { ...item };
  delete copy.createdBy;
  delete copy.updatedBy;
  return copy;
}

/**
 * Ghép một chiều từ LOM Catalog (gốc) -> CMS Editorial (mở rộng).
 * Nguyên tắc cứng: Client / CMS KHÔNG BAO GIỜ tự sáng tác phòng.
 * - Mọi phòng hiển thị bắt buộc phải tồn tại trong catalog.locations[].spaces từ LOM.
 * - Các hồ sơ phòng mồ côi trong CMS (do phòng trên LOM đã tắt bán/xóa) chỉ nằm ở archivedProfiles (cho Admin xem lại), không bao giờ xuất hiện ra website công khai.
 * - Thông số vận hành/giá từ LOM (capacity, includedGuests, extraGuestFee, nightlyRate, weekendRate, cleaningFee, currency, code) luôn giữ nguyên gốc LOM.
 */
export function mergeLomCatalogWithCms(
  catalog: LomCatalogResponse,
  cmsState: CmsState,
  options: { includeDraftPosts?: boolean; includeEditors?: boolean } = {},
): MergedCatalogResult {
  const activeSpaceIds = new Set<string>();
  const locations: MergedLocation[] = [];
  const allSpaces: MergedSpace[] = [];

  const usedSlugs = new Set<string>();

  for (const loc of catalog.locations) {
    const fallbackCover = sanitizeUrl(loc.coverImageUrl) || '/images/room-deluxe.jpg';
    const mergedSpaces: MergedSpace[] = loc.spaces
      .map((sp) => {
        activeSpaceIds.add(sp.id);
        const profile = cmsState.roomProfiles[sp.id] ?? null;
        const customGallery = (profile?.galleryUrls ?? [])
          .map((u) => sanitizeUrl(u))
          .filter(Boolean);
        const lomImages = (sp.images ?? []).map((u) => sanitizeUrl(u)).filter(Boolean);
        const galleryUrls = customGallery.length > 0 ? customGallery : lomImages;
        const primaryImageUrl = galleryUrls[0] ?? fallbackCover;

        const displayName = profile?.customTitle.trim() || sp.name;
        const defaultSlug = slugifyVi(`${loc.code}-${sp.code}-${sp.name}`) || sp.id;
        const baseSlug = profile?.slug.trim() ? slugifyVi(profile.slug.trim()) || defaultSlug : defaultSlug;
        let slug = baseSlug;
        if (usedSlugs.has(slug)) {
          const withCode = slugifyVi(`${baseSlug}-${loc.code}-${sp.code}`);
          slug = withCode && !usedSlugs.has(withCode) ? withCode : `${baseSlug}-${sp.id.slice(0, 6)}`;
        }
        usedSlugs.add(slug);

        const merged: MergedSpace = {
          ...sp,
          locationCode: loc.code,
          locationName: loc.name,
          locationAddress: loc.address,
          timezone: loc.timezone,
          defaultCheckInTime: loc.defaultCheckInTime,
          defaultCheckOutTime: loc.defaultCheckOutTime,
          weekendDays: loc.weekendDays,
          displayName,
          slug,
          primaryImageUrl,
          galleryUrls: galleryUrls.length > 0 ? galleryUrls : [fallbackCover],
          hasOwnImages: galleryUrls.length > 0,
          hasEditorialProfile: Boolean(profile),
          editorial: profile && !options.includeEditors ? withoutEditors(profile) : profile,
        };
        return merged;
      })
      .sort((a, b) => {
        if (Boolean(b.editorial?.featured) !== Boolean(a.editorial?.featured)) {
          return Number(Boolean(b.editorial?.featured)) - Number(Boolean(a.editorial?.featured));
        }
        const orderA = a.editorial?.sortOrder ?? 100;
        const orderB = b.editorial?.sortOrder ?? 100;
        if (orderA !== orderB) return orderA - orderB;
        return a.nightlyRate - b.nightlyRate;
      });

    allSpaces.push(...mergedSpaces);
    locations.push({
      ...loc,
      coverImageUrl: sanitizeUrl(loc.coverImageUrl),
      mergedSpaces,
    });
  }

  const archivedProfiles: ArchivedRoomProfile[] = Object.entries(cmsState.roomProfiles)
    .filter(([lomSpaceId]) => !activeSpaceIds.has(lomSpaceId))
    .map(([lomSpaceId, profile]) => ({
      lomSpaceId,
      profile: options.includeEditors ? profile : withoutEditors(profile),
    }));

  const posts = cmsState.posts
    .filter((post) => (options.includeDraftPosts ? true : post.status === 'published'))
    .map((post) => ({
      ...(options.includeEditors ? post : withoutEditors(post)),
      attachedSpaceIds: post.attachedSpaceIds.filter((spaceId) => activeSpaceIds.has(spaceId)),
    }));

  return {
    generatedAt: catalog.generatedAt,
    catalogVersion: catalog.catalogVersion,
    sourceMode: catalog.sourceMode ?? 'live',
    locations,
    spaces: allSpaces,
    archivedProfiles,
    posts,
  };
}
