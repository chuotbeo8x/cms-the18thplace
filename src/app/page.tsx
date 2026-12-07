import Link from 'next/link';
import { PageBlockRenderer } from '@/components/blocks/PageBlockRenderer';
import { isHeroFullBleedOverlay } from '@/components/blocks/types';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { ThemeShell } from '@/components/ThemeShell';
import { isAdminSession } from '@/lib/auth';
import { buildDefaultHomeBlocks } from '@/lib/blocks/schema';
import {
  resolveEffectiveFooterConfig,
  resolveEffectiveHeaderConfig,
} from '@/lib/chrome-config';
import { loadStorefrontData } from '@/lib/page-data';

export const dynamic = 'force-dynamic';

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ theme?: string; preview?: string }>;
}) {
  const sp = await searchParams;
  const allowDraft = sp.preview === 'draft' ? await isAdminSession() : false;

  const { catalog, cmsState, theme, previewThemeId, isDraftPreview, lomUnavailable } =
    await loadStorefrontData({
      themePreview: sp.theme,
      useDraft: allowDraft,
    });

  const { siteConfig } = cmsState;
  const blocks =
    Array.isArray(siteConfig.blocks) && siteConfig.blocks.length > 0
      ? siteConfig.blocks
      : buildDefaultHomeBlocks(siteConfig);

  const headerConfig = resolveEffectiveHeaderConfig(siteConfig);
  const footerConfig = resolveEffectiveFooterConfig(siteConfig, theme);
  const useOverlayHeader = isHeroFullBleedOverlay(blocks, theme, headerConfig);

  const overlayHeaderNode = useOverlayHeader ? (
    <SiteHeader
      siteConfig={siteConfig}
      locations={catalog.locations}
      theme={theme}
      headerConfig={headerConfig}
      activePath="/"
      previewThemeId={previewThemeId}
      basePathForPreview="/"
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
            <Link href="/admin" className="link-underline" style={{ fontWeight: 600 }}>
              Quay về Studio
            </Link>
            <Link href="/" className="link-underline">
              Xem bản đang xuất bản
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
          previewThemeId={previewThemeId}
          basePathForPreview="/"
          variant="solid"
        />
      )}

      <main>
        <PageBlockRenderer
          blocks={blocks}
          catalog={catalog}
          siteConfig={siteConfig}
          theme={theme}
          previewThemeId={previewThemeId}
          overlayHeader={overlayHeaderNode}
        />
      </main>

      <SiteFooter
        siteConfig={siteConfig}
        locations={catalog.locations}
        footerConfig={footerConfig}
        footerStyle={theme.footerStyle}
        theme={theme}
        previewThemeId={previewThemeId}
      />
    </ThemeShell>
  );
}
