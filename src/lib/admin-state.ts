import type {
  LocationThemeOverride,
  MergedCatalogResult,
  SavedThemePreset,
  SiteConfig,
  StudioDraftPayload,
  StudioSnapshot,
} from './types';

/** Nơi lưu nội dung và ảnh mà máy chủ báo về cho trang Cài đặt. */
export interface StorageDiagnostics {
  databaseBackend: 'firestore' | 'local_file';
  storageBackend: 'firebase_storage' | 'local_uploads';
  projectId: string | null;
  storageBucket: string | null;
}

/** Dữ liệu GET /api/admin/state trả về: mọi trang quản trị dùng chung một bản. */
export interface AdminStatePayload {
  catalog: MergedCatalogResult;
  siteConfig: SiteConfig;
  locationThemes: Record<string, LocationThemeOverride>;
  draft?: StudioDraftPayload | null;
  savedThemes?: SavedThemePreset[];
  snapshots?: StudioSnapshot[];
  storage?: StorageDiagnostics;
}

/** Đường dẫn các trang quản trị: một nơi duy nhất, không viết lại ở từng màn hình. */
export const ADMIN_ROUTES = {
  rooms: '/admin',
  posts: '/admin/bai-viet',
  theme: '/admin/giao-dien',
  brand: '/admin/thong-tin',
  settings: '/admin/cai-dat',
} as const;

export type AdminSection = keyof typeof ADMIN_ROUTES;

/** Trang nào đang mở, dựa vào đường dẫn. /admin chính là trang Phòng. */
export function sectionFromPath(pathname: string): AdminSection {
  const match = (Object.entries(ADMIN_ROUTES) as [AdminSection, string][])
    .filter(([, href]) => href !== ADMIN_ROUTES.rooms)
    .find(([, href]) => pathname === href || pathname.startsWith(`${href}/`));
  return match ? match[0] : 'rooms';
}
