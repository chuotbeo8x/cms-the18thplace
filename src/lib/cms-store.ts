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
import { DEFAULT_HOMEPAGE_SECTIONS, DEFAULT_THEME_SETTINGS, sanitizeThemeSettings } from './themes';
import { sanitizeQuickContact } from './quick-contact';
import { sanitizeSiteSeo } from './seo';
import {
  applyDesignToSite,
  designFromSite,
  MAX_THEME_VERSIONS,
  sanitizeThemeDesign,
  sanitizeVersionId,
  sanitizeVersionName,
} from './theme-versions';
import type {
  CmsPost,
  CmsState,
  EditorRef,
  RoomEditorialProfile,
  SiteConfig,
  SiteFooterConfig,
  SiteHeaderConfig,
  StudioDraftPayload,
  StudioSnapshot,
  StudioSnapshotKind,
  ThemeDesign,
  ThemeVersion,
} from './types';

export type SiteConfigPatch = Partial<Omit<SiteConfig, 'headerConfig' | 'footerConfig'>> & {
  headerConfig?: SiteHeaderConfig | null;
  footerConfig?: SiteFooterConfig | null;
};

export const FIRESTORE_COLLECTIONS = {
  siteConfig: 'cms_site_config',
  roomProfiles: 'cms_room_profiles',
  posts: 'cms_posts',
  themeVersions: 'cms_theme_versions',
  studioSnapshots: 'cms_studio_snapshots',
} as const;

const STUDIO_DOC_IDS = {
  default: 'default',
  draft: 'studio_draft',
  snapshots: 'studio_snapshots',
} as const;

export const MAX_STUDIO_SNAPSHOTS = 10;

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
    theme: sanitizeThemeSettings(patch.theme !== undefined ? patch.theme : base.theme),
    sections,
    updatedAt: typeof cleanPatch.updatedAt === 'string' ? cleanPatch.updatedAt : base.updatedAt,
  };

  // Phần "Hiện trên Google" thuộc về web: lấy bản mới nếu có, luôn làm sạch.
  if (patch.seo !== undefined || base.seo !== undefined) {
    out.seo = sanitizeSiteSeo(patch.seo !== undefined ? patch.seo : base.seo);
  } else {
    delete out.seo;
  }

  // Nút nhắn nhanh cũng thuộc về web, xử lý như phần "Hiện trên Google".
  if (patch.quickContact !== undefined || base.quickContact !== undefined) {
    out.quickContact = sanitizeQuickContact(
      patch.quickContact !== undefined ? patch.quickContact : base.quickContact,
    );
  } else {
    delete out.quickContact;
  }

  const activeId = sanitizeVersionId(out.activeThemeVersionId);
  if (activeId) out.activeThemeVersionId = activeId;
  else delete out.activeThemeVersionId;

  // Dữ liệu cũ có thể còn trường của 4 giao diện mẫu đã bỏ: không mang sang.
  const legacy = out as SiteConfig & { themeId?: unknown; customTheme?: unknown };
  delete legacy.themeId;
  delete legacy.customTheme;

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

function sanitizeDraftPayload(raw: unknown, fallbackSite: SiteConfig): StudioDraftPayload | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (!obj.siteConfig || typeof obj.siteConfig !== 'object') return null;
  const siteConfig = mergeDefinedSitePatch(fallbackSite, obj.siteConfig as Partial<SiteConfig>);
  return {
    siteConfig,
    updatedAt:
      typeof obj.updatedAt === 'string' && obj.updatedAt.trim()
        ? obj.updatedAt.trim().slice(0, 64)
        : new Date().toISOString(),
  };
}

function sanitizeThemeVersion(raw: unknown, fallbackSite: SiteConfig): ThemeVersion | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const id = sanitizeVersionId(obj.id);
  if (!id) return null;
  const now = new Date().toISOString();
  return {
    id,
    name: sanitizeVersionName(obj.name, 'Giao diện'),
    createdAt: typeof obj.createdAt === 'string' && obj.createdAt.trim() ? obj.createdAt.trim().slice(0, 64) : now,
    updatedAt: typeof obj.updatedAt === 'string' && obj.updatedAt.trim() ? obj.updatedAt.trim().slice(0, 64) : now,
    design: sanitizeThemeDesign(obj.design, fallbackSite),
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
    const snapshot: StudioSnapshot = { id, label, createdAt, siteConfig };
    if (obj.kind === 'publish' || obj.kind === 'switch' || obj.kind === 'restore') snapshot.kind = obj.kind;
    const versionId = sanitizeVersionId(obj.versionId);
    if (versionId) snapshot.versionId = versionId;
    if (typeof obj.versionName === 'string' && obj.versionName.trim()) {
      snapshot.versionName = sanitizeVersionName(obj.versionName, '');
    }
    out.push(snapshot);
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
    theme: { ...DEFAULT_THEME_SETTINGS, colors: {} },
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
      seoTitle: 'Sân vườn Indochine phố cổ',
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
      seoTitle: 'Nghỉ dưỡng đồi thông Đà Lạt',
      seoDescription: 'Gợi ý chọn phòng và mẹo đặt phòng cuối tuần tại Đà Lạt.',
      publishedAt: '2026-12-03T08:00:00.000Z',
      createdAt: '2026-12-03T08:00:00.000Z',
      updatedAt: '2026-12-03T08:00:00.000Z',
    },
  ];

  return {
    siteConfig,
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
  const out: CmsState = {
    siteConfig,
    roomProfiles: raw?.roomProfiles ?? {},
    posts: Array.isArray(raw?.posts) ? raw.posts : defaults.posts,
  };

  if (raw?.draft !== undefined) {
    out.draft = sanitizeDraftPayload(raw.draft, defaults.siteConfig);
  }
  if (Array.isArray(raw?.snapshots)) {
    out.snapshots = sanitizeSnapshots(raw.snapshots, defaults.siteConfig);
  }
  if (Array.isArray(raw?.themeVersions)) {
    out.themeVersions = raw.themeVersions
      .map((item) => sanitizeThemeVersion(item, defaults.siteConfig))
      .filter((item): item is ThemeVersion => item !== null)
      .slice(0, MAX_THEME_VERSIONS);
  }

  return out;
}

// Ghi tuần tự trên máy để hai thao tác cùng lúc không đè dữ liệu của nhau.
let fileQueue: Promise<unknown> = Promise.resolve();

function runWithFileLock<T>(task: () => Promise<T>): Promise<T> {
  const next = fileQueue.then(task);
  fileQueue = next.catch(() => undefined);
  return next;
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

function mutateFileStore<T>(change: (state: CmsState) => { next: CmsState; result: T } | Promise<{ next: CmsState; result: T }>): Promise<T> {
  return runWithFileLock(async () => {
    const current = await readFileStore();
    const { next, result } = await change(current);
    await writeFileStore(next);
    return result;
  });
}

function parseEditorRef(raw: unknown): EditorRef | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const ref = raw as Record<string, unknown>;
  if (typeof ref.id !== 'string' || !ref.id) return undefined;
  return { id: ref.id, name: typeof ref.name === 'string' ? ref.name : '' };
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
    createdBy: parseEditorRef(data.createdBy),
    updatedBy: parseEditorRef(data.updatedBy),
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
    updatedBy: parseEditorRef(data.updatedBy),
  };
}

/**
 * BẤT BIẾN: Chỉ đọc 3 collection hiện có (`cms_site_config/default`, `cms_room_profiles`, `cms_posts`).
 * Không đọc thêm collection/doc phụ trong hàm này để đảm bảo tương thích với invariant tests.
 */
export async function readStateFromFirestore(db: Firestore): Promise<CmsState> {
  const defaults = defaultCmsState();
  const [siteSnap, roomSnap, postSnap] = await Promise.all([
    db.collection(FIRESTORE_COLLECTIONS.siteConfig).doc(STUDIO_DOC_IDS.default).get(),
    db.collection(FIRESTORE_COLLECTIONS.roomProfiles).get(),
    db.collection(FIRESTORE_COLLECTIONS.posts).get(),
  ]);

  const rawSite = siteSnap.exists ? (siteSnap.data() as Partial<SiteConfig>) : undefined;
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

export async function saveSiteConfig(
  input: { siteConfig: SiteConfigPatch },
  existingState?: CmsState,
): Promise<CmsState> {
  const db = await getFirestoreDb();
  if (!db) {
    return mutateFileStore((current) => {
      const nextSite: SiteConfig = {
        ...mergeDefinedSitePatch(current.siteConfig, input.siteConfig),
        updatedAt: new Date().toISOString(),
      };
      const nextState: CmsState = { ...current, siteConfig: nextSite };
      return { next: nextState, result: nextState };
    });
  }

  const current = existingState ?? (await readStateFromFirestore(db));
  const nextSite: SiteConfig = {
    ...mergeDefinedSitePatch(current.siteConfig, input.siteConfig),
    updatedAt: new Date().toISOString(),
  };

  await seedFirestoreDefaultsIfFresh(db);
  await db
    .collection(FIRESTORE_COLLECTIONS.siteConfig)
    .doc(STUDIO_DOC_IDS.default)
    .set(stripUndefined(nextSite));
  return { ...current, siteConfig: nextSite };
}

export interface StudioWorkspaceData {
  siteConfig: SiteConfig;
  draft: StudioDraftPayload | null;
  snapshots: StudioSnapshot[];
}

export async function getStudioWorkspaceData(existingState?: CmsState): Promise<StudioWorkspaceData> {
  const db = await getFirestoreDb();
  if (!db) {
    const state = existingState ?? (await readFileStore());
    return {
      siteConfig: state.siteConfig,
      draft: state.draft ?? null,
      snapshots: state.snapshots ?? [],
    };
  }

  const [state, draftSnap, snapshotColSnap, legacySnapshotsSnap] = await Promise.all([
    existingState ? Promise.resolve(existingState) : readStateFromFirestore(db),
    db.collection(FIRESTORE_COLLECTIONS.siteConfig).doc(STUDIO_DOC_IDS.draft).get(),
    db
      .collection(FIRESTORE_COLLECTIONS.studioSnapshots)
      .orderBy('createdAt', 'desc')
      .limit(MAX_STUDIO_SNAPSHOTS)
      .get(),
    db.collection(FIRESTORE_COLLECTIONS.siteConfig).doc(STUDIO_DOC_IDS.snapshots).get(),
  ]);

  const defaultSite = defaultCmsState().siteConfig;
  const draft = draftSnap.exists
    ? sanitizeDraftPayload(draftSnap.data(), defaultSite)
    : null;

  const colItems = snapshotColSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  const snapshots =
    colItems.length > 0
      ? sanitizeSnapshots(colItems, defaultSite)
      : legacySnapshotsSnap.exists
        ? sanitizeSnapshots((legacySnapshotsSnap.data() as { items?: unknown }).items, defaultSite)
        : [];

  return {
    siteConfig: state.siteConfig,
    draft,
    snapshots,
  };
}

export async function saveStudioDraft(input: {
  siteConfig?: SiteConfigPatch;
}): Promise<StudioDraftPayload> {
  const db = await getFirestoreDb();
  if (!db) {
    return mutateFileStore((current) => {
      const baseSite = current.draft?.siteConfig ?? current.siteConfig;
      const now = new Date().toISOString();
      const draft: StudioDraftPayload = {
        siteConfig: {
          ...mergeDefinedSitePatch(baseSite, input.siteConfig),
          updatedAt: now,
        },
        updatedAt: now,
      };
      return { next: { ...current, draft }, result: draft };
    });
  }

  const workspace = await getStudioWorkspaceData();
  const baseSite = workspace.draft?.siteConfig ?? workspace.siteConfig;
  const now = new Date().toISOString();

  const nextSite: SiteConfig = {
    ...mergeDefinedSitePatch(baseSite, input.siteConfig),
    updatedAt: now,
  };

  const draft: StudioDraftPayload = {
    siteConfig: nextSite,
    updatedAt: now,
  };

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
    await mutateFileStore((current) => ({
      next: { ...current, draft: null },
      result: undefined,
    }));
    return;
  }

  await db.collection(FIRESTORE_COLLECTIONS.siteConfig).doc(STUDIO_DOC_IDS.draft).delete();
}

interface SnapshotMeta {
  label: string;
  kind: StudioSnapshotKind;
  versionId?: string;
  versionName?: string;
}

function defaultPublishLabel(): string {
  return `Xuất bản ${new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(new Date())}`;
}

/** Đưa một cấu hình lên web, bỏ bản nháp và ghi một dòng vào Lịch sử. */
async function publishWithSnapshot(
  site: SiteConfig,
  meta: SnapshotMeta,
  existing?: { state?: CmsState },
): Promise<{ state: CmsState; snapshot: StudioSnapshot }> {
  const db = await getFirestoreDb();
  const now = new Date().toISOString();
  const snapshotId = `snap_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
  const label = meta.label.trim().slice(0, 120) || defaultPublishLabel();

  if (!db) {
    return mutateFileStore((current) => {
      const nextSite: SiteConfig = {
        ...mergeDefinedSitePatch(current.siteConfig, {
          ...site,
          headerConfig: site.headerConfig ?? null,
          footerConfig: site.footerConfig ?? null,
        }),
        updatedAt: now,
      };
      const snapshot: StudioSnapshot = {
        id: snapshotId,
        label,
        createdAt: now,
        siteConfig: nextSite,
        kind: meta.kind,
        ...(meta.versionId ? { versionId: meta.versionId } : {}),
        ...(meta.versionName ? { versionName: meta.versionName } : {}),
      };
      const nextSnapshots = [snapshot, ...(current.snapshots ?? [])].slice(0, MAX_STUDIO_SNAPSHOTS);
      const nextState: CmsState = {
        ...current,
        siteConfig: nextSite,
        draft: null,
        snapshots: nextSnapshots,
      };
      return { next: nextState, result: { state: nextState, snapshot } };
    });
  }

  const publishedState = await saveSiteConfig(
    {
      siteConfig: {
        ...site,
        headerConfig: site.headerConfig ?? null,
        footerConfig: site.footerConfig ?? null,
      },
    },
    existing?.state,
  );

  const snapshot: StudioSnapshot = {
    id: snapshotId,
    label,
    createdAt: now,
    siteConfig: publishedState.siteConfig,
    kind: meta.kind,
  };
  if (meta.versionId) snapshot.versionId = meta.versionId;
  if (meta.versionName) snapshot.versionName = meta.versionName;

  const snapCol = db.collection(FIRESTORE_COLLECTIONS.studioSnapshots);
  const existingDocs = await snapCol.orderBy('createdAt', 'desc').get();
  const batch = db.batch();
  batch.delete(db.collection(FIRESTORE_COLLECTIONS.siteConfig).doc(STUDIO_DOC_IDS.draft));
  batch.set(snapCol.doc(snapshot.id), stripUndefined(snapshot));
  // Giữ tối đa MAX_STUDIO_SNAPSHOTS bản (1 bản mới + tối đa MAX - 1 bản cũ).
  for (const stale of existingDocs.docs.slice(MAX_STUDIO_SNAPSHOTS - 1)) {
    batch.delete(stale.ref);
  }
  await batch.commit();

  return { state: publishedState, snapshot };
}

/**
 * Đăng bản đang sửa của giao diện đang dùng. Chỉ phần giao diện (màu, chữ, khối,
 * đầu trang, chân trang) được lấy từ bản nháp; tên, liên hệ và nội dung khác giữ nguyên.
 */
export async function publishStudioConfig(input: {
  siteConfig?: SiteConfigPatch;
  snapshotLabel?: string;
}): Promise<{ state: CmsState; snapshot: StudioSnapshot }> {
  const current = await getCmsState();
  const workspace = await getStudioWorkspaceData(current);
  const sourceSite = input.siteConfig
    ? mergeDefinedSitePatch(workspace.draft?.siteConfig ?? workspace.siteConfig, input.siteConfig)
    : workspace.draft?.siteConfig ?? workspace.siteConfig;

  const versions = await getThemeVersionsData(current);
  const active = versions.versions.find((v) => v.id === versions.activeId);
  const nextSite = applyDesignToSite(current.siteConfig, designFromSite(sourceSite));

  return publishWithSnapshot(
    nextSite,
    {
      label: input.snapshotLabel?.trim() || defaultPublishLabel(),
      kind: 'publish',
      versionId: active?.id,
      versionName: active?.name,
    },
    { state: current },
  );
}

export async function restoreStudioSnapshot(
  snapshotId: string,
  mode: 'draft' | 'publish' = 'draft',
): Promise<
  | { mode: 'draft'; draft: StudioDraftPayload; snapshot: StudioSnapshot }
  | { mode: 'publish'; state: CmsState; snapshot: StudioSnapshot; restoredFrom: StudioSnapshot }
  | null
> {
  const current = await getCmsState();
  const workspace = await getStudioWorkspaceData(current);
  const target = workspace.snapshots.find((s) => s.id === snapshotId);
  if (!target) return null;

  const design = designFromSite(target.siteConfig);

  if (mode === 'draft') {
    const draftSite = applyDesignToSite(workspace.siteConfig, design);
    const draft = await saveStudioDraft({
      siteConfig: {
        ...draftSite,
        headerConfig: draftSite.headerConfig ?? null,
        footerConfig: draftSite.footerConfig ?? null,
      },
    });
    return { mode: 'draft', draft, snapshot: target };
  }

  // Quay lại cả giao diện đang dùng lúc đó. Giao diện đã bị xoá thì tạo lại với mã cũ nếu còn chỗ.
  const data = await getThemeVersionsData(current);
  let nextActive = data.versions.find((v) => v.id === data.activeId);
  const wanted = target.versionId ? data.versions.find((v) => v.id === target.versionId) : undefined;
  if (wanted) {
    nextActive = wanted;
  } else if (target.versionId && data.versions.length < MAX_THEME_VERSIONS) {
    const recreated = newThemeVersion(target.versionName || target.label, design, target.versionId);
    await writeThemeVersion(recreated);
    nextActive = recreated;
  }
  if (nextActive && nextActive.id !== data.activeId) {
    await storeActiveDesign(data);
  }

  const nextSite: SiteConfig = {
    ...applyDesignToSite(current.siteConfig, design),
    activeThemeVersionId: nextActive?.id ?? data.activeId,
  };
  const { state, snapshot } = await publishWithSnapshot(
    nextSite,
    {
      label: `Quay lại: ${target.label}`,
      kind: 'restore',
      versionId: nextActive?.id,
      versionName: nextActive?.name,
    },
    { state: current },
  );
  return { mode: 'publish', state, snapshot, restoredFrom: target };
}

/* ------------------------------------------------------------------ */
/* Nhiều giao diện trong một web                                       */
/* ------------------------------------------------------------------ */

export type ThemeVersionErrorCode =
  | 'too_many_versions'
  | 'version_in_use'
  | 'version_not_found'
  | 'version_is_active';

const THEME_VERSION_ERROR_STATUS: Record<ThemeVersionErrorCode, number> = {
  too_many_versions: 409,
  version_in_use: 409,
  version_not_found: 404,
  version_is_active: 409,
};

/** Lỗi khi làm việc với danh sách giao diện; route trả mã này cho trang quản trị dịch. */
export class ThemeVersionError extends Error {
  readonly code: ThemeVersionErrorCode;
  readonly status: number;

  constructor(code: ThemeVersionErrorCode) {
    super(code);
    this.code = code;
    this.status = THEME_VERSION_ERROR_STATUS[code];
  }
}

export interface ThemeVersionsData {
  versions: ThemeVersion[];
  activeId: string;
}

const FIRST_VERSION_ID = 'main';
const FIRST_VERSION_NAME = 'Giao diện chính';

function newThemeVersionId(): string {
  return `tv_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
}

function newThemeVersion(name: string, design: ThemeDesign, id?: string): ThemeVersion {
  const now = new Date().toISOString();
  return {
    id: sanitizeVersionId(id) || newThemeVersionId(),
    name: sanitizeVersionName(name, FIRST_VERSION_NAME),
    createdAt: now,
    updatedAt: now,
    design,
  };
}

async function readThemeVersionsRaw(): Promise<ThemeVersion[]> {
  const db = await getFirestoreDb();
  let versions: ThemeVersion[];
  if (!db) {
    versions = (await readFileStore()).themeVersions ?? [];
  } else {
    const fallback = defaultCmsState().siteConfig;
    const snap = await db.collection(FIRESTORE_COLLECTIONS.themeVersions).get();
    versions = snap.docs
      .map((doc) => sanitizeThemeVersion({ ...doc.data(), id: doc.id }, fallback))
      .filter((item): item is ThemeVersion => item !== null);
  }
  return versions.sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(0, MAX_THEME_VERSIONS);
}

async function writeThemeVersion(version: ThemeVersion): Promise<void> {
  const db = await getFirestoreDb();
  if (!db) {
    await mutateFileStore((current) => {
      const others = (current.themeVersions ?? []).filter((v) => v.id !== version.id);
      return {
        next: { ...current, themeVersions: [...others, version] },
        result: undefined,
      };
    });
    return;
  }
  await db.collection(FIRESTORE_COLLECTIONS.themeVersions).doc(version.id).set(stripUndefined(version));
}

async function removeThemeVersion(id: string): Promise<void> {
  const db = await getFirestoreDb();
  if (!db) {
    await mutateFileStore((current) => ({
      next: {
        ...current,
        themeVersions: (current.themeVersions ?? []).filter((v) => v.id !== id),
      },
      result: undefined,
    }));
    return;
  }
  await db.collection(FIRESTORE_COLLECTIONS.themeVersions).doc(id).delete();
}

/** Trước khi đổi sang giao diện khác: lưu lại giao diện đang dùng đúng như trên web. */
async function storeActiveDesign(data: ThemeVersionsData): Promise<void> {
  const active = data.versions.find((v) => v.id === data.activeId);
  if (!active) return;
  await writeThemeVersion({ ...active, updatedAt: new Date().toISOString() });
}

/**
 * Danh sách giao diện và giao diện đang dùng. Lần đầu tự tạo một giao diện từ web hiện tại.
 * Giao diện đang dùng luôn lấy đúng phần giao diện đang chạy trên web.
 */
export async function getThemeVersionsData(existingState?: CmsState): Promise<ThemeVersionsData> {
  let state = existingState ?? (await getCmsState());
  let versions = await readThemeVersionsRaw();

  if (versions.length === 0) {
    const first = newThemeVersion(FIRST_VERSION_NAME, designFromSite(state.siteConfig), FIRST_VERSION_ID);
    await writeThemeVersion(first);
    versions = [first];
  }

  let activeId = state.siteConfig.activeThemeVersionId ?? '';
  if (!versions.some((v) => v.id === activeId)) {
    activeId = versions[0].id;
    state = await saveSiteConfig({ siteConfig: { activeThemeVersionId: activeId } }, state);
  }

  const liveDesign = designFromSite(state.siteConfig);
  return {
    activeId,
    versions: versions.map((v) => (v.id === activeId ? { ...v, design: liveDesign } : v)),
  };
}

function requireVersion(data: ThemeVersionsData, id: string): ThemeVersion {
  const version = data.versions.find((v) => v.id === id);
  if (!version) throw new ThemeVersionError('version_not_found');
  return version;
}

/** Thêm một giao diện mới. Đủ MAX_THEME_VERSIONS thì báo lỗi, không ghi đè cái nào. */
export async function createThemeVersion(input: {
  name: string;
  design: ThemeDesign;
  /** Chỉ dùng khi hoàn tác việc xoá, để giao diện giữ mã cũ. */
  id?: string;
}): Promise<{ data: ThemeVersionsData; version: ThemeVersion }> {
  const data = await getThemeVersionsData();
  if (data.versions.length >= MAX_THEME_VERSIONS) throw new ThemeVersionError('too_many_versions');
  const wantedId = sanitizeVersionId(input.id);
  const id = wantedId && !data.versions.some((v) => v.id === wantedId) ? wantedId : undefined;
  const version = newThemeVersion(input.name, input.design, id);
  await writeThemeVersion(version);
  return { data: await getThemeVersionsData(), version };
}

/**
 * Đổi tên, hoặc lưu thẳng phần giao diện của một giao diện chưa dùng.
 * Giao diện đang dùng chỉ đổi qua bản nháp và nút Đăng lên web.
 */
export async function updateThemeVersion(
  id: string,
  patch: { name?: string; design?: ThemeDesign },
): Promise<ThemeVersionsData> {
  const data = await getThemeVersionsData();
  const version = requireVersion(data, id);
  if (patch.design && id === data.activeId) throw new ThemeVersionError('version_is_active');
  await writeThemeVersion({
    ...version,
    name: patch.name !== undefined ? sanitizeVersionName(patch.name, version.name) : version.name,
    design: patch.design ?? version.design,
    updatedAt: new Date().toISOString(),
  });
  return getThemeVersionsData();
}

/** Xoá một giao diện chưa dùng. Trả lại bản đã xoá để có thể hoàn tác. */
export async function deleteThemeVersion(
  id: string,
): Promise<{ data: ThemeVersionsData; deleted: ThemeVersion }> {
  const data = await getThemeVersionsData();
  const version = requireVersion(data, id);
  if (id === data.activeId) throw new ThemeVersionError('version_in_use');
  await removeThemeVersion(id);
  return { data: await getThemeVersionsData(), deleted: version };
}

/** Dùng một giao diện cho web: đổi ngay, bỏ bản nháp và ghi một dòng vào Lịch sử. */
export async function activateThemeVersion(id: string): Promise<{
  data: ThemeVersionsData;
  state: CmsState;
  snapshot: StudioSnapshot;
}> {
  const current = await getCmsState();
  const data = await getThemeVersionsData(current);
  const target = requireVersion(data, id);
  if (id !== data.activeId) await storeActiveDesign(data);

  const nextSite: SiteConfig = {
    ...applyDesignToSite(current.siteConfig, target.design),
    activeThemeVersionId: target.id,
  };
  const { state, snapshot } = await publishWithSnapshot(
    nextSite,
    {
      label: `Đổi sang: ${target.name}`,
      kind: 'switch',
      versionId: target.id,
      versionName: target.name,
    },
    { state: current },
  );
  return { data: await getThemeVersionsData(state), state, snapshot };
}

/** Cấu hình web khi xem thử một giao diện (chỉ quản trị viên). */
export async function getThemeVersionPreviewSite(id: string): Promise<SiteConfig | null> {
  const state = await getCmsState();
  const data = await getThemeVersionsData(state);
  const version = data.versions.find((v) => v.id === sanitizeVersionId(id));
  if (!version) return null;
  return applyDesignToSite(state.siteConfig, version.design);
}

/**
 * Lưu nội dung mở rộng (ảnh đẹp, bài mô tả, SEO) cho một phòng đã xác minh thuộc LOM.
 * Tuyệt đối không tạo phòng mới độc lập — lomSpaceId bắt buộc phải kiểm tra từ LOM trước khi gọi hàm này.
 */
export async function upsertRoomEditorialProfile(
  lomSpaceId: string,
  patch: Partial<Omit<RoomEditorialProfile, 'lomSpaceId' | 'updatedAt' | 'updatedBy'>>,
  actor?: EditorRef,
): Promise<RoomEditorialProfile> {
  const db = await getFirestoreDb();

  const buildProfile = (current: CmsState): RoomEditorialProfile => {
    const prev = current.roomProfiles[lomSpaceId];
    const requestedSlug = slugifyVi((patch.slug ?? prev?.slug ?? '').trim());
    const slugConflict =
      requestedSlug !== '' &&
      Object.values(current.roomProfiles).some(
        (other) => other.lomSpaceId !== lomSpaceId && other.slug === requestedSlug,
      );
    const slug = slugConflict
      ? `${requestedSlug.slice(0, 88)}-${lomSpaceId.slice(0, 6)}`
      : requestedSlug;
    return {
      lomSpaceId,
      customTitle: (patch.customTitle ?? prev?.customTitle ?? '').trim().slice(0, 120),
      slug,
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
      updatedBy: actor ?? prev?.updatedBy,
    };
  };

  if (!db) {
    return mutateFileStore((current) => {
      const next = buildProfile(current);
      current.roomProfiles[lomSpaceId] = next;
      return { next: current, result: next };
    });
  }

  const current = await readStateFromFirestore(db);
  const next = buildProfile(current);
  await db.collection(FIRESTORE_COLLECTIONS.roomProfiles).doc(lomSpaceId).set(stripUndefined(next));
  return next;
}

export async function upsertCmsPost(
  input: Partial<Omit<CmsPost, 'createdBy' | 'updatedBy'>> & { id?: string; title: string; bodyMarkdown: string },
  actor?: EditorRef,
): Promise<CmsPost> {
  const buildPost = (current: CmsState): CmsPost => {
    const existing = input.id ? current.posts.find((p) => p.id === input.id) : undefined;
    const now = new Date().toISOString();
    const status: 'draft' | 'published' = input.status === 'published' ? 'published' : 'draft';
    const rawSlug = (input.slug ?? existing?.slug ?? '').trim();
    const baseSlug = slugifyVi(rawSlug || input.title) || `bai-viet-${Date.now()}`;
    const conflictSlug = current.posts.some((p) => p.slug === baseSlug && p.id !== existing?.id);
    const slug = conflictSlug ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;

    return {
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
      createdBy: existing ? existing.createdBy : actor,
      updatedBy: actor ?? existing?.updatedBy,
    };
  };

  const db = await getFirestoreDb();
  if (!db) {
    return mutateFileStore((current) => {
      const next = buildPost(current);
      const others = current.posts.filter((p) => p.id !== next.id);
      return { next: { ...current, posts: [next, ...others] }, result: next };
    });
  }

  const current = await readStateFromFirestore(db);
  const next = buildPost(current);
  await seedFirestoreDefaultsIfFresh(db);
  await db.collection(FIRESTORE_COLLECTIONS.posts).doc(next.id).set(stripUndefined(next));
  return next;
}

export async function deleteCmsPost(id: string): Promise<boolean> {
  const db = await getFirestoreDb();
  if (!db) {
    return mutateFileStore((current) => {
      const filtered = current.posts.filter((p) => p.id !== id);
      if (filtered.length === current.posts.length) {
        return { next: current, result: false };
      }
      return { next: { ...current, posts: filtered }, result: true };
    });
  }

  await seedFirestoreDefaultsIfFresh(db);
  const ref = db.collection(FIRESTORE_COLLECTIONS.posts).doc(id);
  const snap = await ref.get();
  if (!snap.exists) return false;
  await ref.delete();
  return true;
}
