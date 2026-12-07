import Link from 'next/link';
import { Lock } from 'lucide-react';
import { StudioPreviewClient } from '@/components/admin/StudioPreviewClient';
import { isAdminSession } from '@/lib/auth';
import { mergeLomCatalogWithCms } from '@/lib/catalog-merge';
import { defaultCmsState, getCmsState, getStudioWorkspaceData } from '@/lib/cms-store';
import { fetchLomCatalog } from '@/lib/lom-client';
import type { CmsState, MergedCatalogResult } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function AdminStudioPreviewPage() {
  const authenticated = await isAdminSession();

  if (!authenticated) {
    return (
      <div className="admin-shell" style={{ display: 'grid', placeItems: 'center', padding: '1.5rem' }}>
        <div className="admin-panel" style={{ width: 'min(440px, 100%)', textAlign: 'center' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.6rem' }}>
            <Lock size={18} aria-hidden="true" />
            <h1 style={{ margin: 0, fontSize: '1.15rem' }}>Chưa đăng nhập quản trị CMS</h1>
          </div>
          <p style={{ margin: '0 0 1.25rem', color: '#4b5563', fontSize: '0.88rem' }}>
            Trang xem trước trực tiếp (Studio Live Preview) chỉ khả dụng sau khi bạn đăng nhập tài khoản quản trị CMS.
          </p>
          <Link
            href="/admin"
            className="btn btn-primary"
            style={{ background: '#143628', color: '#fff' }}
          >
            Đăng nhập vào Quản trị CMS
          </Link>
        </div>
      </div>
    );
  }

  let cmsState: CmsState;
  let initialSiteConfig;
  let initialLocationThemes;
  try {
    const [state, workspace] = await Promise.all([getCmsState(), getStudioWorkspaceData()]);
    cmsState = state;
    initialSiteConfig = workspace.draft?.siteConfig ?? workspace.siteConfig;
    initialLocationThemes = workspace.draft?.locationThemes ?? workspace.locationThemes;
  } catch {
    cmsState = defaultCmsState();
    initialSiteConfig = cmsState.siteConfig;
    initialLocationThemes = cmsState.locationThemes;
  }

  let catalog: MergedCatalogResult;
  let lomUnavailable = false;
  try {
    const rawCatalog = await fetchLomCatalog();
    catalog = mergeLomCatalogWithCms(rawCatalog, cmsState, { includeDraftPosts: false });
  } catch {
    lomUnavailable = true;
    catalog = {
      generatedAt: new Date().toISOString(),
      catalogVersion: 'offline',
      sourceMode: 'live',
      locations: [],
      spaces: [],
      archivedProfiles: [],
      posts: [],
    };
  }

  return (
    <StudioPreviewClient
      initialSiteConfig={initialSiteConfig}
      initialLocationThemes={initialLocationThemes}
      catalog={catalog}
      lomUnavailable={lomUnavailable}
    />
  );
}
