import type { Metadata } from 'next';
import Link from 'next/link';
import { PageBlockRenderer } from '@/components/blocks/PageBlockRenderer';
import { isHeroFullBleedOverlay } from '@/components/blocks/types';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { ThemeShell } from '@/components/ThemeShell';
import { JsonLd } from '@/components/JsonLd';
import { can } from '@/lib/admin-roles';
import { getSessionPrincipal } from '@/lib/auth';
import { buildDefaultHomeBlocks } from '@/lib/blocks/schema';
import {
  resolveEffectiveFooterConfig,
  resolveEffectiveHeaderConfig,
} from '@/lib/chrome-config';
import { loadStorefrontData } from '@/lib/page-data';
import { buildPageMetadata } from '@/lib/page-metadata';
import { buildLodgingJsonLd, resolveSiteSeo } from '@/lib/seo';
import { getPublicSiteInfo } from '@/lib/site-url';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ preview?: string }>;
}): Promise<Metadata> {
  const sp = await searchParams;
  const { cmsState } = await loadStorefrontData();
  const site = cmsState.siteConfig;
  const seo = resolveSiteSeo(site);
  return buildPageMetadata({
    site,
    path: '/',
    absoluteTitle: seo.title,
    noIndex: Boolean(sp.preview),
  });
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ preview?: string; id?: string }>;
}) {
  const sp = await searchParams;
  const wantsPreview = sp.preview === 'draft' || (sp.preview === 'version' && Boolean(sp.id));
  const principal = wantsPreview ? await getSessionPrincipal() : null;
  const isAdmin = Boolean(principal && can(principal.role, 'theme'));

  const { catalog, cmsState, theme, isDraftPreview, isVersionPreview, lomUnavailable } =
    await loadStorefrontData({
      useDraft: isAdmin && sp.preview === 'draft',
      previewVersionId: isAdmin && sp.preview === 'version' ? sp.id : null,
    });

  const { siteConfig } = cmsState;
  const blocks =
    Array.isArray(siteConfig.blocks) && siteConfig.blocks.length > 0
      ? siteConfig.blocks
      : buildDefaultHomeBlocks(siteConfig);

  const headerConfig = resolveEffectiveHeaderConfig(siteConfig);
  const footerConfig = resolveEffectiveFooterConfig(siteConfig);
  const useOverlayHeader = isHeroFullBleedOverlay(blocks, headerConfig);

  const overlayHeaderNode = useOverlayHeader ? (
    <SiteHeader
      siteConfig={siteConfig}
      locations={catalog.locations}
      theme={theme}
      headerConfig={headerConfig}
      activePath="/"
      variant="overlay"
    />
  ) : undefined;

  return (
    <ThemeShell theme={theme} sourceMode={catalog.sourceMode} lomUnavailable={lomUnavailable}>
      {isDraftPreview && (
        <div className="draft-preview-banner" role="status">
          <span>
            <strong>Đang xem trước bản nháp Studio</strong> (chưa xuất bản công khai — chỉ hiển thị cho Quản trị viên).
          </span>
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
            <Link href="/admin/giao-dien" className="link-underline" style={{ fontWeight: 600 }}>
              Quay về Studio
            </Link>
            <Link href="/" className="link-underline">
              Xem bản đang xuất bản
            </Link>
          </div>
        </div>
      )}

      {isVersionPreview && (
        <div className="draft-preview-banner" role="status">
          <span>
            <strong>Đang xem thử một giao diện chưa dùng</strong> (khách chưa thấy — chỉ hiển thị cho Quản trị viên).
          </span>
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
            <Link href="/admin/giao-dien" className="link-underline" style={{ fontWeight: 600 }}>
              Quay về Studio
            </Link>
            <Link href="/" className="link-underline">
              Xem web đang chạy
            </Link>
          </div>
        </div>
      )}

      {!useOverlayHeader && (
        <SiteHeader
          siteConfig={siteConfig}
          locations={catalog.locations}
          theme={theme}
          headerConfig={headerConfig}
          activePath="/"
          variant="solid"
        />
      )}

      {!isDraftPreview && !isVersionPreview ? (
        <JsonLd
          data={buildLodgingJsonLd({
            site: siteConfig,
            location: catalog.locations.length === 1 ? catalog.locations[0] : null,
            baseUrl: getPublicSiteInfo().baseUrl,
          })}
        />
      ) : null}

      <main>
        <PageBlockRenderer
          blocks={blocks}
          catalog={catalog}
          siteConfig={siteConfig}
          theme={theme}
          overlayHeader={overlayHeaderNode}
        />
      </main>

      <SiteFooter
        siteConfig={siteConfig}
        locations={catalog.locations}
        footerConfig={footerConfig}
        activePath="/"
      />
    </ThemeShell>
  );
}
