import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PageBlockRenderer } from '@/components/blocks/PageBlockRenderer';
import { isHeroFullBleedOverlay } from '@/components/blocks/types';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { ThemeShell } from '@/components/ThemeShell';
import { isAdminSession } from '@/lib/auth';
import { buildDefaultLocationBlocks } from '@/lib/blocks/schema';
import {
  resolveEffectiveFooterConfig,
  resolveEffectiveHeaderConfig,
} from '@/lib/chrome-config';
import { loadStorefrontData } from '@/lib/page-data';
import { getLockedLocationCode } from '@/lib/lom-client';

export const dynamic = 'force-dynamic';

export default async function LocationShowcasePage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ theme?: string; preview?: string }>;
}) {
  const [{ code }, sp] = await Promise.all([params, searchParams]);
  const lockedCode = getLockedLocationCode();
  if (lockedCode && code.trim().toUpperCase() !== lockedCode) {
    notFound();
  }
  const allowDraft = sp.preview === 'draft' ? await isAdminSession() : false;

  const [allData, scopedData] = await Promise.all([
    loadStorefrontData({ themePreview: sp.theme, useDraft: allowDraft }),
    loadStorefrontData({ locationCode: code, themePreview: sp.theme, useDraft: allowDraft }),
  ]);

  const loc = scopedData.catalog.locations[0];
  if (!loc) {
    notFound();
  }

  const { siteConfig } = scopedData.cmsState;
  const locCode = loc.code.toUpperCase();
  const locOverride = scopedData.cmsState.locationThemes[locCode];
  const blocks =
    Array.isArray(locOverride?.blocks) && locOverride.blocks.length > 0
      ? locOverride.blocks
      : buildDefaultLocationBlocks(loc, siteConfig);

  const headerConfig = resolveEffectiveHeaderConfig(siteConfig, locOverride);
  const footerConfig = resolveEffectiveFooterConfig(siteConfig, scopedData.theme, locOverride);
  const useOverlayHeader = isHeroFullBleedOverlay(blocks, scopedData.theme, headerConfig);
  const locationPath = `/co-so/${encodeURIComponent(loc.code.toLowerCase())}`;

  const overlayHeaderNode = useOverlayHeader ? (
    <SiteHeader
      siteConfig={siteConfig}
      locations={allData.catalog.locations}
      theme={scopedData.theme}
      headerConfig={headerConfig}
      activePath={`/co-so/${loc.code.toLowerCase()}`}
      previewThemeId={scopedData.previewThemeId}
      basePathForPreview={locationPath}
      variant="overlay"
    />
  ) : undefined;

  return (
    <ThemeShell
      theme={scopedData.theme}
      sourceMode={scopedData.catalog.sourceMode}
      lomUnavailable={scopedData.lomUnavailable}
    >
      {scopedData.isDraftPreview && (
        <div className="draft-preview-banner" role="status">
          <span>
            <strong>Đang xem trước bản nháp cơ sở {locCode}</strong> (chỉ hiển thị cho Quản trị viên).
          </span>
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
            <Link href="/admin" className="link-underline" style={{ fontWeight: 600 }}>
              Quay về Studio
            </Link>
            <Link href={locationPath} className="link-underline">
              Xem bản đang xuất bản
            </Link>
          </div>
        </div>
      )}

      {!useOverlayHeader && (
        <SiteHeader
          siteConfig={siteConfig}
          locations={allData.catalog.locations}
          theme={scopedData.theme}
          headerConfig={headerConfig}
          activePath={`/co-so/${loc.code.toLowerCase()}`}
          previewThemeId={scopedData.previewThemeId}
          basePathForPreview={locationPath}
          variant="solid"
        />
      )}

      <main>
        <PageBlockRenderer
          blocks={blocks}
          catalog={scopedData.catalog}
          siteConfig={siteConfig}
          theme={scopedData.theme}
          locationScope={loc}
          previewThemeId={scopedData.previewThemeId}
          overlayHeader={overlayHeaderNode}
        />
      </main>

      <SiteFooter
        siteConfig={siteConfig}
        locations={allData.catalog.locations}
        footerConfig={footerConfig}
        footerStyle={scopedData.theme.footerStyle}
        theme={scopedData.theme}
        previewThemeId={scopedData.previewThemeId}
      />
    </ThemeShell>
  );
}
