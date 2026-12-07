import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { Firestore } from 'firebase-admin/firestore';
import { blocksToLegacySections, sanitizePageBlocks } from './blocks/schema';
import {
  defaultFooterConfig,
  defaultHeaderConfig,
  sanitizeFooterConfig,
  sanitizeHeaderConfig,
} from './chrome-config';
import {
  getFirebaseBackendLabel,
  getFirebaseProjectId,
  getFirestoreDb,
  getStorageBackendLabel,
  getStorageBucketName,
} from './firebase-admin';
import { sanitizeUrl, slugifyVi } from './format';
import { DEMO_SPACE_DL_201_ID, DEMO_SPACE_HN_101_ID, DEMO_SPACE_HN_102_ID } from './lom-client';
import { DEFAULT_HOMEPAGE_SECTIONS, sanitizeThemeId, sanitizeThemeOverrides } from './themes';
import type {
  CmsPost,
  CmsState,
  LocationThemeOverride,
  RoomEditorialProfile,
  SavedThemePreset,
  SiteConfig,
  SiteFooterConfig,
  SiteHeaderConfig,
  StudioDraftPayload,
  StudioSnapshot,
} from './types';

export type SiteConfigPatch = Partial<Omit<SiteConfig, 'headerConfig' | 'footerConfig'>> & {
  headerConfig?: SiteHeaderConfig | null;
  footerConfig?: SiteFooterConfig | null;
};

export const FIRESTORE_COLLECTIONS = {
  siteConfig: 'cms_site_config',
  locationThemes: 'cms_location_themes',
  roomProfiles: 'cms_room_profiles',
  posts: 'cms_posts',
} as const;

const STUDIO_DOC_IDS = {
  default: 'default',
  draft: 'studio_draft',
  presets: 'theme_presets',
  snapshots: 'studio_snapshots',
} as const;

export const MAX_STUDIO_SNAPSHOTS = 10;
export const MAX_SAVED_THEME_PRESETS = 30;

function stripUndefined<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function mergeDefinedSitePatch(base: SiteConfig, patch?: SiteConfigPatch): SiteConfig {
  if (!patch) return base;
  const cleanPatch: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(patch)) {
    if (v !== undefined) {
      cleanPatch[k] = v;
    }
  }
  const merged = { ...base, ...cleanPatch } as SiteConfig;
  const hasBlocks = Array.isArray(patch.blocks) || Array.isArray(base.blocks);
  const blocks = Array.isArray(patch.blocks)
    ? sanitizePageBlocks(patch.blocks)
    : Array.isArray(base.blocks)
      ? sanitizePageBlocks(base.blocks)
      : undefined;

  const sections =
    Array.isArray(patch.sections) && patch.sections.length > 0
      ? patch.sections
      : Array.isArray(patch.blocks)
        ? blocksToLegacySections(blocks ?? [])
        : Array.isArray(base.sections) && base.sections.length > 0
          ? base.sections
          : DEFAULT_HOMEPAGE_SECTIONS;

  const out: SiteConfig = {
    ...merged,
    heroImageUrl:
      patch.heroImageUrl !== undefined
        ? sanitizeUrl(patch.heroImageUrl) || base.heroImageUrl
        : sanitizeUrl(base.heroImageUrl) || '/images/hero-courtyard.jpg',
    themeId: sanitizeThemeId(patch.themeId ?? merged.themeId, base.themeId),
    customTheme:
      patch.customTheme !== undefined
        ? sanitizeThemeOverrides(patch.customTheme)
        : sanitizeThemeOverrides(base.customTheme),
    sections,
    updatedAt: typeof cleanPatch.updatedAt === 'string' ? cleanPatch.updatedAt : base.updatedAt,
  };

  if (hasBlocks && blocks) {
    out.blocks = blocks;
  } else {
    delete out.blocks;
  }

  if (patch.headerConfig === null) {
    delete out.headerConfig;
  } else if (patch.headerConfig !== undefined) {
    out.headerConfig = sanitizeHeaderConfig(patch.headerConfig, defaultHeaderConfig(merged));
  } else if (base.headerConfig) {
    out.headerConfig = sanitizeHeaderConfig(base.headerConfig, defaultHeaderConfig(merged));
  } else {
    delete out.headerConfig;
  }

  if (patch.footerConfig === null) {
    delete out.footerConfig;
  } else if (patch.footerConfig !== undefined) {
    out.footerConfig = sanitizeFooterConfig(patch.footerConfig, defaultFooterConfig(merged));
  } else if (base.footerConfig) {
    out.footerConfig = sanitizeFooterConfig(base.footerConfig, defaultFooterConfig(merged));
  } else {
    delete out.footerConfig;
  }

  return out;
}

export const VALID_LOCATION_CODE_RE = /^[A-Z0-9_-]{1,24}$/;
export const MAX_LOCATION_THEMES = 50;

function sanitizeLocationThemesMap(
  raw: Record<string, LocationThemeOverride> | undefined | null,
  fallbackThemeId: SiteConfig['themeId'],
): Record<string, LocationThemeOverride> {
  const out: Record<string, LocationThemeOverride> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;

  let count = 0;
  for (const [rawCode, entry] of Object.entries(raw)) {
    if (count >= MAX_LOCATION_THEMES) break;
    const code = rawCode.trim().toUpperCase();
    if (!VALID_LOCATION_CODE_RE.test(code) || !entry || typeof entry !== 'object') continue;
    const nextEntry: LocationThemeOverride = {
      locationCode: code,
      themeId: sanitizeThemeId(entry.themeId, fallbackThemeId),
      custom: sanitizeThemeOverrides(entry.custom),
    };
    if (Array.isArray(entry.blocks)) {
      nextEntry.blocks = sanitizePageBlocks(entry.blocks);
    }
    if (
      entry.headerConfig &&
      typeof entry.headerConfig === 'object' &&
      !Array.isArray(entry.headerConfig)
    ) {
      nextEntry.headerConfig = sanitizeHeaderConfig(entry.headerConfig);
    }
    if (
      entry.footerConfig &&
      typeof entry.footerConfig === 'object' &&
      !Array.isArray(entry.footerConfig)
    ) {
      nextEntry.footerConfig = sanitizeFooterConfig(entry.footerConfig);
    }
    out[code] = nextEntry;
    count++;
  }
  return out;
}

export function sanitizeSavedThemePresets(raw: unknown): SavedThemePreset[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: SavedThemePreset[] = [];
  for (const item of raw) {
    if (out.length >= MAX_SAVED_THEME_PRESETS) break;
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const obj = item as Record<string, unknown>;
    const name = typeof obj.name === 'string' ? obj.name.trim().slice(0, 80) : '';
    if (!name) continue;
    let id =
      typeof obj.id === 'string'
        ? obj.id.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64)
        : '';
    if (!id) id = `preset_${out.length + 1}`;
    while (seen.has(id)) {
      id = `${id}_${out.length + 1}`;
    }
    seen.add(id);

    out.push({
      id,
      name,
      description: typeof obj.description === 'string' ? obj.description.trim().slice(0, 240) : '',
      baseThemeId: sanitizeThemeId(obj.baseThemeId, 'boutique'),
      overrides: sanitizeThemeOverrides(obj.overrides),
      updatedAt:
        typeof obj.updatedAt === 'string' && obj.updatedAt.trim()
          ? obj.updatedAt.trim().slice(0, 64)
          : new Date().toISOString(),
    });
  }
  return out;
}

function sanitizeDraftPayload(raw: unknown, fallbackSite: SiteConfig): StudioDraftPayload | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (!obj.siteConfig || typeof obj.siteConfig !== 'object') return null;
  const siteConfig = mergeDefinedSitePatch(fallbackSite, obj.siteConfig as Partial<SiteConfig>);
  const locationThemes = sanitizeLocationThemesMap(
    obj.locationThemes as Record<string, LocationThemeOverride> | undefined,
    siteConfig.themeId,
  );
  return {
    siteConfig,
    locationThemes,
    updatedAt:
      typeof obj.updatedAt === 'string' && obj.updatedAt.trim()
        ? obj.updatedAt.trim().slice(0, 64)
        : new Date().toISOString(),
  };
}

function sanitizeSnapshots(raw: unknown, fallbackSite: SiteConfig): StudioSnapshot[] {
  if (!Array.isArray(raw)) return [];
  const out: StudioSnapshot[] = [];
  for (const item of raw) {
    if (out.length >= MAX_STUDIO_SNAPSHOTS) break;
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const obj = item as Record<string, unknown>;
    if (!obj.siteConfig || typeof obj.siteConfig !== 'object') continue;
    const id =
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64)
        : `snap_${out.length + 1}`;
    const label =
      typeof obj.label === 'string' && obj.label.trim()
        ? obj.label.trim().slice(0, 120)
        : 'Bản xuất bản';
    const createdAt =
      typeof obj.createdAt === 'string' && obj.createdAt.trim()
        ? obj.createdAt.trim().slice(0, 64)
        : new Date().toISOString();
    const siteConfig = mergeDefinedSitePatch(fallbackSite, obj.siteConfig as Partial<SiteConfig>);
    const locationThemes = sanitizeLocationThemesMap(
      obj.locationThemes as Record<string, LocationThemeOverride> | undefined,
      siteConfig.themeId,
    );
    out.push({ id, label, createdAt, siteConfig, locationThemes });
  }
  return out;
}

export function defaultCmsState(): CmsState {
  const now = '2026-12-05T09:00:00.000Z';
  const siteConfig: SiteConfig = {
    brandName: 'The 18th Place',
    tagline: 'Chuỗi Villa & Homestay Bản Sắc Việt',
    heroBadge: 'Đồng bộ phòng & bảng giá trực tiếp từ LOM',
    heroTitle: 'Chạm vào sự bình yên bản địa, đặt phòng chuẩn giá từng đêm',
    heroSubtitle:
      'Toàn bộ hạng phòng, lịch trống theo ngày, bảng giá cuối tuần, đợt Lễ/Khuyến mãi và mã ưu đãi đều đồng bộ theo thời gian thực từ LOM.',
    heroImageUrl: '/images/hero-courtyard.jpg',
    storyTitle: 'Không gian lưu trú được chăm chút như ngôi nhà thứ hai',
    storyMarkdown:
      'Tại **The 18th Place**, mỗi cơ sở là một lát cắt kiến trúc bản địa — từ sân trong nắng ấm giữa lòng phố cổ Hà Nội tới sườn đồi thông lộng gió ở Đà Lạt.\n\n- **Chính sách minh bạch:** Giá ngày thường, cuối tuần, phụ thu thêm khách và ưu đãi hiển thị đầy đủ trước khi gửi yêu cầu.\n- **Đặt nhanh, xác nhận chuẩn:** Mọi đơn đặt từ website tự động giữ trạng thái chờ xác nhận để lễ tân cơ sở rà soát và hỗ trợ tận tình.',
    contactEmail: 'booking@the18thplace.vn',
    contactPhone: '024 3825 1818',
    contactAddress: '18 Hàng Bạc, Hoàn Kiếm, Hà Nội',
    footerNote: 'Hệ thống CMS giới thiệu & đặt phòng trực tiếp kết nối Firebase + cổng LOM Public Booking.',
    themeId: 'boutique',
    customTheme: {},
    sections: DEFAULT_HOMEPAGE_SECTIONS,
    updatedAt: now,
  };

  const posts: CmsPost[] = [
    {
      id: 'post-indochine-morning',
      slug: 'buoi-sang-cham-trong-khu-vuon-indochine-pho-co',
      title: 'Một buổi sáng chậm giữa sân vườn Indochine giữa lòng phố cổ',
      excerpt: 'Kiến trúc tường đá ong, gỗ tếch và cách chúng tôi giữ khoảng thở xanh mát ngay trung tâm Hà Nội.',
      category: 'Kiến trúc & Câu chuyện',
      coverImageUrl: '/images/hero-courtyard.jpg',
      bodyMarkdown:
        '## Khoảng lặng sau cánh cổng gỗ\n\nChỉ cách nhịp sống sôi động vài bước chân, khoảng sân lát đá tự nhiên cùng hồ cảnh quan giúp nhiệt độ trong khuôn viên luôn dịu mát hơn bên ngoài.\n\n> Đặt phòng trực tiếp trên website giúp bạn chọn đúng ngày nhận – trả phòng và nhận báo giá cuối tuần hoặc ưu đãi dài ngày tự động.\n\n### Trải nghiệm được yêu thích\n\n- Thưởng thức trà sen sáng bên hiên gỗ.\n- Phòng rộng đón ánh nắng tự nhiên với nội thất mây tre đan thủ công.\n- Hỗ trợ nhận phòng linh hoạt khi liên hệ trước cùng lễ tân.',
      status: 'published',
      locationCode: 'HN',
      attachedSpaceIds: [DEMO_SPACE_HN_101_ID, DEMO_SPACE_HN_102_ID],
      seoTitle: 'Sân vườn Indochine phố cổ | The 18th Place',
      seoDescription: 'Khám phá kiến trúc sân vườn Indochine và các hạng phòng mở đặt trực tuyến tại Hà Nội.',
      publishedAt: '2026-12-01T08:00:00.000Z',
      createdAt: '2026-12-01T08:00:00.000Z',
      updatedAt: '2026-12-01T08:00:00.000Z',
    },
    {
      id: 'post-dalat-pine-guide',
      slug: 'kinh-nghiem-nghi-duong-cuoi-tuan-tai-doi-thong-da-lat',
      title: 'Kinh nghiệm nghỉ dưỡng cuối tuần tại căn gác mái đồi thông Đà Lạt',
      excerpt: 'Gợi ý khung giờ săn mây, chọn hạng phòng cho nhóm 3–5 khách và mẹo áp dụng mã ưu đãi khi đặt sớm.',
      category: 'Cẩm nang du lịch',
      coverImageUrl: '/images/room-garden.jpg',
      bodyMarkdown:
        '## Chuẩn bị cho kỳ nghỉ ngắn ngày\n\nCơ sở Đà Lạt áp dụng **giá cuối tuần từ Thứ 6 đến Chủ nhật**. Nếu đi nhóm từ 3 khách trở lên, bạn có thể nhập số lượng khách thực tế ngay tại khung tìm kiếm để xem ngay chi phí chuẩn đã gồm phụ thu.\n\n1. Kiểm tra lịch ngày trống ngay trên trang chi tiết phòng.\n2. Đi từ 2 đêm trở lên để tận dụng mức giá ưu đãi.\n3. Nhập mã ưu đãi ở bước báo giá trước khi gửi yêu cầu đặt phòng.',
      status: 'published',
      locationCode: 'DL',
      attachedSpaceIds: [DEMO_SPACE_DL_201_ID],
      seoTitle: 'Nghỉ dưỡng đồi thông Đà Lạt | The 18th Place',
      seoDescription: 'Gợi ý chọn phòng và mẹo đặt phòng cuối tuần tại Đà Lạt.',
      publishedAt: '2026-12-03T08:00:00.000Z',
      createdAt: '2026-12-03T08:00:00.000Z',
      updatedAt: '2026-12-03T08:00:00.000Z',
    },
  ];

  return {
    siteConfig,
    locationThemes: {},
    roomProfiles: {},
    posts,
  };
}

function getDataFilePath(): string {
  const customPath = process.env.CMS_DATA_FILE?.trim();
  return customPath ? path.resolve(customPath) : path.join(process.cwd(), 'data', 'cms-store.json');
}

function normalizeState(raw: Partial<CmsState> | null | undefined): CmsState {
  const defaults = defaultCmsState();
  const siteConfig = mergeDefinedSitePatch(defaults.siteConfig, raw?.siteConfig);
  const locationThemes = sanitizeLocationThemesMap(raw?.locationThemes, siteConfig.themeId);
  const out: CmsState = {
    siteConfig,
    locationThemes,
    roomProfiles: raw?.roomProfiles ?? {},
    posts: Array.isArray(raw?.posts) ? raw.posts : defaults.posts,
  };

  if (Array.isArray(raw?.savedThemes)) {
    out.savedThemes = sanitizeSavedThemePresets(raw.savedThemes);
  }
  if (raw?.draft !== undefined) {
    out.draft = sanitizeDraftPayload(raw.draft, defaults.siteConfig);
  }
  if (Array.isArray(raw?.snapshots)) {
    out.snapshots = sanitizeSnapshots(raw.snapshots, defaults.siteConfig);
  }

  return out;
}

async function readFileStore(): Promise<CmsState> {
  const filePath = getDataFilePath();
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return normalizeState(JSON.parse(raw) as Partial<CmsState>);
  } catch {
    return defaultCmsState();
  }
}

async function writeFileStore(state: CmsState): Promise<void> {
  const filePath = getDataFilePath();
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.${crypto.randomUUID()}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(stripUndefined(state), null, 2), 'utf8');
  await fs.rename(tempPath, filePath);
}

function parseFirestorePost(id: string, data: Record<string, unknown>): CmsPost {
  return {
    id,
    slug: String(data.slug ?? id),
    title: String(data.title ?? ''),
    excerpt: String(data.excerpt ?? ''),
    category: String(data.category ?? 'Cẩm nang'),
    coverImageUrl: sanitizeUrl(typeof data.coverImageUrl === 'string' ? data.coverImageUrl : ''),
    bodyMarkdown: String(data.bodyMarkdown ?? ''),
    status: data.status === 'published' ? 'published' : 'draft',
    locationCode: String(data.locationCode ?? ''),
    attachedSpaceIds: Array.isArray(data.attachedSpaceIds) ? data.attachedSpaceIds.map(String) : [],
    seoTitle: String(data.seoTitle ?? ''),
    seoDescription: String(data.seoDescription ?? ''),
    publishedAt: typeof data.publishedAt === 'string' ? data.publishedAt : null,
    createdAt: String(data.createdAt ?? new Date().toISOString()),
    updatedAt: String(data.updatedAt ?? new Date().toISOString()),
  };
}

function parseFirestoreRoomProfile(lomSpaceId: string, data: Record<string, unknown>): RoomEditorialProfile {
  return {
    lomSpaceId,
    customTitle: String(data.customTitle ?? ''),
    slug: String(data.slug ?? ''),
    subtitle: String(data.subtitle ?? ''),
    editorialMarkdown: String(data.editorialMarkdown ?? ''),
    highlights: Array.isArray(data.highlights) ? data.highlights.map(String) : [],
    galleryUrls: Array.isArray(data.galleryUrls) ? data.galleryUrls.map(String) : [],
    videoUrl: sanitizeUrl(typeof data.videoUrl === 'string' ? data.videoUrl : ''),
    seoTitle: String(data.seoTitle ?? ''),
    seoDescription: String(data.seoDescription ?? ''),
    featured: Boolean(data.featured),
    sortOrder: Number.isFinite(Number(data.sortOrder)) ? Number(data.sortOrder) : 100,
    updatedAt: String(data.updatedAt ?? new Date().toISOString()),
  };
}

/**
 * BẤT BIẾN: Chỉ đọc 4 collection hiện có (`cms_site_config/default`, `cms_location_themes`, `cms_room_profiles`, `cms_posts`).
 * Không đọc thêm collection/doc phụ trong hàm này để đảm bảo tương thích với invariant tests.
 */
export async function readStateFromFirestore(db: Firestore): Promise<CmsState> {
  const defaults = defaultCmsState();
  const [siteSnap, locSnap, roomSnap, postSnap] = await Promise.all([
    db.collection(FIRESTORE_COLLECTIONS.siteConfig).doc(STUDIO_DOC_IDS.default).get(),
    db.collection(FIRESTORE_COLLECTIONS.locationThemes).get(),
    db.collection(FIRESTORE_COLLECTIONS.roomProfiles).get(),
    db.collection(FIRESTORE_COLLECTIONS.posts).get(),
  ]);

  const rawSite = siteSnap.exists ? (siteSnap.data() as Partial<SiteConfig>) : undefined;
  const locationThemes: Record<string, LocationThemeOverride> = {};
  for (const doc of locSnap.docs) {
    if (Object.keys(locationThemes).length >= MAX_LOCATION_THEMES) break;
    const code = doc.id.trim().toUpperCase();
    const d = doc.data() as Record<string, unknown>;
    if (!VALID_LOCATION_CODE_RE.test(code)) continue;
    const entry: LocationThemeOverride = {
      locationCode: code,
      themeId: sanitizeThemeId(d.themeId, rawSite?.themeId ?? 'boutique'),
      custom: sanitizeThemeOverrides(d.custom),
    };
    if (Array.isArray(d.blocks)) {
      entry.blocks = sanitizePageBlocks(d.blocks);
    }
    if (d.headerConfig && typeof d.headerConfig === 'object' && !Array.isArray(d.headerConfig)) {
      entry.headerConfig = sanitizeHeaderConfig(d.headerConfig);
    }
    if (d.footerConfig && typeof d.footerConfig === 'object' && !Array.isArray(d.footerConfig)) {
      entry.footerConfig = sanitizeFooterConfig(d.footerConfig);
    }
    locationThemes[code] = entry;
  }

  const roomProfiles: Record<string, RoomEditorialProfile> = {};
  for (const doc of roomSnap.docs) {
    roomProfiles[doc.id] = parseFirestoreRoomProfile(doc.id, doc.data() as Record<string, unknown>);
  }

  const hasBootstrapped = siteSnap.exists || postSnap.docs.length > 0;
  const posts: CmsPost[] = hasBootstrapped
    ? postSnap.docs
        .map((doc) => parseFirestorePost(doc.id, doc.data() as Record<string, unknown>))
        .sort((a, b) => (b.publishedAt ?? b.createdAt).localeCompare(a.publishedAt ?? a.createdAt))
    : defaults.posts;

  return normalizeState({
    siteConfig: rawSite as SiteConfig | undefined,
    locationThemes,
    roomProfiles,
    posts,
  });
}

export async function seedFirestoreDefaultsIfFresh(db: Firestore): Promise<void> {
  const siteRef = db.collection(FIRESTORE_COLLECTIONS.siteConfig).doc(STUDIO_DOC_IDS.default);
  const siteSnap = await siteRef.get();
  if (siteSnap.exists) return;

  const defaults = defaultCmsState();
  const existingPosts = await db.collection(FIRESTORE_COLLECTIONS.posts).limit(1).get();
  const batch = db.batch();
  batch.set(siteRef, stripUndefined(defaults.siteConfig));
  if (existingPosts.empty) {
    for (const post of defaults.posts) {
      batch.set(db.collection(FIRESTORE_COLLECTIONS.posts).doc(post.id), stripUndefined(post));
    }
  }
  await batch.commit();
}

export function getStorageDiagnostics() {
  return {
    databaseBackend: getFirebaseBackendLabel(),
    storageBackend: getStorageBackendLabel(),
    projectId: getFirebaseProjectId(),
    storageBucket: getStorageBucketName(),
  };
}

export async function getCmsState(): Promise<CmsState> {
  const db = await getFirestoreDb();
  if (!db) {
    return readFileStore();
  }
  return readStateFromFirestore(db);
}

export async function saveSiteConfigAndThemes(input: {
  siteConfig: SiteConfigPatch;
  locationThemes?: Record<string, LocationThemeOverride>;
}): Promise<CmsState> {
  const current = await getCmsState();
  const nextSite: SiteConfig = {
    ...mergeDefinedSitePatch(current.siteConfig, input.siteConfig),
    updatedAt: new Date().toISOString(),
  };

  const nextLocationThemes = sanitizeLocationThemesMap(
    input.locationThemes ?? current.locationThemes,
    nextSite.themeId,
  );

  const db = await getFirestoreDb();
  if (!db) {
    const nextState: CmsState = {
      ...current,
      siteConfig: nextSite,
      locationThemes: nextLocationThemes,
    };
    await writeFileStore(nextState);
    return nextState;
  }

  await seedFirestoreDefaultsIfFresh(db);
  const batch = db.batch();
  batch.set(
    db.collection(FIRESTORE_COLLECTIONS.siteConfig).doc(STUDIO_DOC_IDS.default),
    stripUndefined(nextSite),
  );

  if (input.locationThemes) {
    const existingLocDocs = await db.collection(FIRESTORE_COLLECTIONS.locationThemes).get();
    for (const doc of existingLocDocs.docs) {
      if (!nextLocationThemes[doc.id]) {
        batch.delete(doc.ref);
      }
    }
    for (const entry of Object.values(nextLocationThemes)) {
      batch.set(
        db.collection(FIRESTORE_COLLECTIONS.locationThemes).doc(entry.locationCode),
        stripUndefined(entry),
      );
    }
  }

  await batch.commit();
  return readStateFromFirestore(db);
}

export interface StudioWorkspaceData {
  siteConfig: SiteConfig;
  locationThemes: Record<string, LocationThemeOverride>;
  savedThemes: SavedThemePreset[];
  draft: StudioDraftPayload | null;
  snapshots: StudioSnapshot[];
}

export async function getStudioWorkspaceData(): Promise<StudioWorkspaceData> {
  const db = await getFirestoreDb();
  if (!db) {
    const state = await readFileStore();
    return {
      siteConfig: state.siteConfig,
      locationThemes: state.locationThemes,
      savedThemes: state.savedThemes ?? [],
      draft: state.draft ?? null,
      snapshots: state.snapshots ?? [],
    };
  }

  const [state, draftSnap, presetsSnap, snapshotsSnap] = await Promise.all([
    readStateFromFirestore(db),
    db.collection(FIRESTORE_COLLECTIONS.siteConfig).doc(STUDIO_DOC_IDS.draft).get(),
    db.collection(FIRESTORE_COLLECTIONS.siteConfig).doc(STUDIO_DOC_IDS.presets).get(),
    db.collection(FIRESTORE_COLLECTIONS.siteConfig).doc(STUDIO_DOC_IDS.snapshots).get(),
  ]);

  const defaultSite = defaultCmsState().siteConfig;
  const draft = draftSnap.exists
    ? sanitizeDraftPayload(draftSnap.data(), defaultSite)
    : null;
  const savedThemes = presetsSnap.exists
    ? sanitizeSavedThemePresets((presetsSnap.data() as { items?: unknown }).items)
    : [];
  const snapshots = snapshotsSnap.exists
    ? sanitizeSnapshots((snapshotsSnap.data() as { items?: unknown }).items, defaultSite)
    : [];

  return {
    siteConfig: state.siteConfig,
    locationThemes: state.locationThemes,
    savedThemes,
    draft,
    snapshots,
  };
}

export async function saveStudioDraft(input: {
  siteConfig?: SiteConfigPatch;
  locationThemes?: Record<string, LocationThemeOverride>;
}): Promise<StudioDraftPayload> {
  const workspace = await getStudioWorkspaceData();
  const baseSite = workspace.draft?.siteConfig ?? workspace.siteConfig;
  const baseLocThemes = workspace.draft?.locationThemes ?? workspace.locationThemes;
  const now = new Date().toISOString();

  const nextSite: SiteConfig = {
    ...mergeDefinedSitePatch(baseSite, input.siteConfig),
    updatedAt: now,
  };
  const nextLocationThemes = sanitizeLocationThemesMap(
    input.locationThemes ?? baseLocThemes,
    nextSite.themeId,
  );

  const draft: StudioDraftPayload = {
    siteConfig: nextSite,
    locationThemes: nextLocationThemes,
    updatedAt: now,
  };

  const db = await getFirestoreDb();
  if (!db) {
    const current = await readFileStore();
    await writeFileStore({
      ...current,
      draft,
    });
    return draft;
  }

  await seedFirestoreDefaultsIfFresh(db);
  await db
    .collection(FIRESTORE_COLLECTIONS.siteConfig)
    .doc(STUDIO_DOC_IDS.draft)
    .set(stripUndefined(draft));
  return draft;
}

export async function discardStudioDraft(): Promise<void> {
  const db = await getFirestoreDb();
  if (!db) {
    const current = await readFileStore();
    await writeFileStore({
      ...current,
      draft: null,
    });
    return;
  }

  await db.collection(FIRESTORE_COLLECTIONS.siteConfig).doc(STUDIO_DOC_IDS.draft).delete();
}

export async function publishStudioConfig(input: {
  siteConfig?: SiteConfigPatch;
  locationThemes?: Record<string, LocationThemeOverride>;
  snapshotLabel?: string;
}): Promise<{ state: CmsState; snapshot: StudioSnapshot }> {
  const workspace = await getStudioWorkspaceData();
  const sourceSite = input.siteConfig
    ? mergeDefinedSitePatch(workspace.draft?.siteConfig ?? workspace.siteConfig, input.siteConfig)
    : workspace.draft?.siteConfig ?? workspace.siteConfig;

  const sourceLocThemes =
    input.locationThemes ?? workspace.draft?.locationThemes ?? workspace.locationThemes;

  const publishedState = await saveSiteConfigAndThemes({
    siteConfig: {
      ...sourceSite,
      headerConfig: sourceSite.headerConfig ?? null,
      footerConfig: sourceSite.footerConfig ?? null,
    },
    locationThemes: sourceLocThemes,
  });

  const now = new Date().toISOString();
  const cleanLabel =
    typeof input.snapshotLabel === 'string' && input.snapshotLabel.trim()
      ? input.snapshotLabel.trim().slice(0, 120)
      : `Xuất bản ${new Intl.DateTimeFormat('vi-VN', {
          dateStyle: 'short',
          timeStyle: 'short',
        }).format(new Date())}`;

  const snapshot: StudioSnapshot = {
    id: `snap_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
    label: cleanLabel,
    createdAt: now,
    siteConfig: publishedState.siteConfig,
    locationThemes: publishedState.locationThemes,
  };

  const nextSnapshots = [snapshot, ...workspace.snapshots].slice(0, MAX_STUDIO_SNAPSHOTS);

  const db = await getFirestoreDb();
  if (!db) {
    const current = await readFileStore();
    await writeFileStore({
      ...current,
      siteConfig: publishedState.siteConfig,
      locationThemes: publishedState.locationThemes,
      draft: null,
      snapshots: nextSnapshots,
    });
    return { state: publishedState, snapshot };
  }

  const batch = db.batch();
  batch.delete(db.collection(FIRESTORE_COLLECTIONS.siteConfig).doc(STUDIO_DOC_IDS.draft));
  batch.set(
    db.collection(FIRESTORE_COLLECTIONS.siteConfig).doc(STUDIO_DOC_IDS.snapshots),
    stripUndefined({ items: nextSnapshots, updatedAt: now }),
  );
  await batch.commit();

  return { state: publishedState, snapshot };
}

export async function saveThemePresets(presets: SavedThemePreset[]): Promise<SavedThemePreset[]> {
  const sanitized = sanitizeSavedThemePresets(presets);
  const now = new Date().toISOString();
  const db = await getFirestoreDb();
  if (!db) {
    const current = await readFileStore();
    await writeFileStore({
      ...current,
      savedThemes: sanitized,
    });
    return sanitized;
  }

  await seedFirestoreDefaultsIfFresh(db);
  await db
    .collection(FIRESTORE_COLLECTIONS.siteConfig)
    .doc(STUDIO_DOC_IDS.presets)
    .set(stripUndefined({ items: sanitized, updatedAt: now }));
  return sanitized;
}

export async function restoreStudioSnapshot(
  snapshotId: string,
  mode: 'draft' | 'publish' = 'draft',
): Promise<
  | { mode: 'draft'; draft: StudioDraftPayload; snapshot: StudioSnapshot }
  | { mode: 'publish'; state: CmsState; snapshot: StudioSnapshot; restoredFrom: StudioSnapshot }
  | null
> {
  const workspace = await getStudioWorkspaceData();
  const target = workspace.snapshots.find((s) => s.id === snapshotId);
  if (!target) return null;

  const restoredSitePatch: SiteConfigPatch = {
    ...target.siteConfig,
    headerConfig: target.siteConfig.headerConfig ?? null,
    footerConfig: target.siteConfig.footerConfig ?? null,
  };

  if (mode === 'publish') {
    const { state, snapshot } = await publishStudioConfig({
      siteConfig: restoredSitePatch,
      locationThemes: target.locationThemes,
      snapshotLabel: `Khôi phục: ${target.label}`,
    });
    return { mode: 'publish', state, snapshot, restoredFrom: target };
  }

  const draft = await saveStudioDraft({
    siteConfig: restoredSitePatch,
    locationThemes: target.locationThemes,
  });
  return { mode: 'draft', draft, snapshot: target };
}

/**
 * Lưu nội dung mở rộng (ảnh đẹp, bài mô tả, SEO) cho một phòng đã xác minh thuộc LOM.
 * Tuyệt đối không tạo phòng mới độc lập — lomSpaceId bắt buộc phải kiểm tra từ LOM trước khi gọi hàm này.
 */
export async function upsertRoomEditorialProfile(
  lomSpaceId: string,
  patch: Partial<Omit<RoomEditorialProfile, 'lomSpaceId' | 'updatedAt'>>,
): Promise<RoomEditorialProfile> {
  const current = await getCmsState();
  const prev = current.roomProfiles[lomSpaceId];
  const next: RoomEditorialProfile = {
    lomSpaceId,
    customTitle: (patch.customTitle ?? prev?.customTitle ?? '').trim().slice(0, 120),
    slug: slugifyVi((patch.slug ?? prev?.slug ?? '').trim()),
    subtitle: (patch.subtitle ?? prev?.subtitle ?? '').trim().slice(0, 200),
    editorialMarkdown: (patch.editorialMarkdown ?? prev?.editorialMarkdown ?? '').trim().slice(0, 20000),
    highlights: (patch.highlights ?? prev?.highlights ?? [])
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 12),
    galleryUrls: (patch.galleryUrls ?? prev?.galleryUrls ?? [])
      .map((u) => sanitizeUrl(u))
      .filter(Boolean)
      .slice(0, 15),
    videoUrl: sanitizeUrl(patch.videoUrl ?? prev?.videoUrl ?? ''),
    seoTitle: (patch.seoTitle ?? prev?.seoTitle ?? '').trim().slice(0, 120),
    seoDescription: (patch.seoDescription ?? prev?.seoDescription ?? '').trim().slice(0, 300),
    featured: patch.featured ?? prev?.featured ?? false,
    sortOrder: Number.isFinite(patch.sortOrder) ? Number(patch.sortOrder) : prev?.sortOrder ?? 100,
    updatedAt: new Date().toISOString(),
  };

  const db = await getFirestoreDb();
  if (!db) {
    current.roomProfiles[lomSpaceId] = next;
    await writeFileStore(current);
    return next;
  }

  await db.collection(FIRESTORE_COLLECTIONS.roomProfiles).doc(lomSpaceId).set(stripUndefined(next));
  return next;
}

export async function upsertCmsPost(
  input: Partial<CmsPost> & { id?: string; title: string; bodyMarkdown: string },
): Promise<CmsPost> {
  const current = await getCmsState();
  const existing = input.id ? current.posts.find((p) => p.id === input.id) : undefined;
  const now = new Date().toISOString();
  const status: 'draft' | 'published' = input.status === 'published' ? 'published' : 'draft';
  const rawSlug = (input.slug ?? existing?.slug ?? '').trim();
  const baseSlug = slugifyVi(rawSlug || input.title) || `bai-viet-${Date.now()}`;
  const conflictSlug = current.posts.some((p) => p.slug === baseSlug && p.id !== existing?.id);
  const slug = conflictSlug ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;

  const next: CmsPost = {
    id: existing?.id ?? input.id ?? `post-${Date.now().toString(36)}`,
    slug,
    title: input.title.trim().slice(0, 180),
    excerpt: (input.excerpt ?? existing?.excerpt ?? '').trim().slice(0, 320),
    category: (input.category ?? existing?.category ?? 'Cẩm nang').trim().slice(0, 60) || 'Cẩm nang',
    coverImageUrl: sanitizeUrl(input.coverImageUrl ?? existing?.coverImageUrl ?? ''),
    bodyMarkdown: input.bodyMarkdown.trim().slice(0, 50000),
    status,
    locationCode: (input.locationCode ?? existing?.locationCode ?? '').trim().toUpperCase(),
    attachedSpaceIds: Array.isArray(input.attachedSpaceIds)
      ? Array.from(new Set(input.attachedSpaceIds.filter(Boolean)))
      : existing?.attachedSpaceIds ?? [],
    seoTitle: (input.seoTitle ?? existing?.seoTitle ?? '').trim().slice(0, 120),
    seoDescription: (input.seoDescription ?? existing?.seoDescription ?? '').trim().slice(0, 300),
    publishedAt: status === 'published' ? existing?.publishedAt ?? now : null,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };

  const db = await getFirestoreDb();
  if (!db) {
    const others = current.posts.filter((p) => p.id !== next.id);
    current.posts = [next, ...others];
    await writeFileStore(current);
    return next;
  }

  await seedFirestoreDefaultsIfFresh(db);
  await db.collection(FIRESTORE_COLLECTIONS.posts).doc(next.id).set(stripUndefined(next));
  return next;
}

export async function deleteCmsPost(id: string): Promise<boolean> {
  const db = await getFirestoreDb();
  if (!db) {
    const current = await getCmsState();
    const before = current.posts.length;
    current.posts = current.posts.filter((p) => p.id !== id);
    if (current.posts.length === before) return false;
    await writeFileStore(current);
    return true;
  }

  await seedFirestoreDefaultsIfFresh(db);
  const ref = db.collection(FIRESTORE_COLLECTIONS.posts).doc(id);
  const snap = await ref.get();
  if (!snap.exists) return false;
  await ref.delete();
  return true;
}
