import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { PageBlockRenderer } from '@/components/blocks/PageBlockRenderer';
import { isHeroFullBleedOverlay } from '@/components/blocks/types';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { PreviewBanner } from '@/components/SiteSection';
import { ThemeShell } from '@/components/ThemeShell';
import { can } from '@/lib/admin-roles';
import { getSessionPrincipal } from '@/lib/auth';
import { buildDefaultLocationBlocks } from '@/lib/blocks/schema';
import {
  resolveEffectiveFooterConfig,
  resolveEffectiveHeaderConfig,
} from '@/lib/chrome-config';
import { loadStorefrontData } from '@/lib/page-data';
import { buildPageMetadata } from '@/lib/page-metadata';
import { clipText } from '@/lib/seo';
import { getLockedLocationCode } from '@/lib/lom-client';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ preview?: string }>;
}): Promise<Metadata> {
  const [{ code }, sp] = await Promise.all([params, searchParams]);
  const lockedCode = getLockedLocationCode();
  const { catalog, cmsState } = await loadStorefrontData({ locationCode: code });
  const loc = catalog.locations[0];
  if (!loc || (lockedCode && code.trim().toUpperCase() !== lockedCode)) {
    const t = await getTranslations('storefront.seo');
    return { title: t('locationNotFound'), robots: { index: false, follow: false } };
  }
  return buildPageMetadata({
    site: cmsState.siteConfig,
    path: `/co-so/${encodeURIComponent(loc.code.toLowerCase())}`,
    title: loc.name,
    description: clipText(loc.description),
    imageUrl: loc.coverImageUrl,
    noIndex: Boolean(sp.preview),
  });
}

export default async function LocationShowcasePage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ preview?: string }>;
}) {
  const [{ code }, sp] = await Promise.all([params, searchParams]);
  const lockedCode = getLockedLocationCode();
  if (lockedCode && code.trim().toUpperCase() !== lockedCode) {
    notFound();
  }
  const principal = sp.preview === 'draft' ? await getSessionPrincipal() : null;
  const allowDraft = Boolean(principal && can(principal.role, 'theme'));

  const [allData, scopedData] = await Promise.all([
    loadStorefrontData({ useDraft: allowDraft }),
    loadStorefrontData({ locationCode: code, useDraft: allowDraft }),
  ]);

  const loc = scopedData.catalog.locations[0];
  if (!loc) {
    notFound();
  }

  const { siteConfig } = scopedData.cmsState;
  const locCode = loc.code.toUpperCase();
  const blocks = buildDefaultLocationBlocks(loc, siteConfig);

  const headerConfig = resolveEffectiveHeaderConfig(siteConfig);
  const footerConfig = resolveEffectiveFooterConfig(siteConfig);
  const useOverlayHeader = isHeroFullBleedOverlay(blocks, headerConfig);
  const locationPath = `/co-so/${encodeURIComponent(loc.code.toLowerCase())}`;

  const overlayHeaderNode = useOverlayHeader ? (
    <SiteHeader
      siteConfig={siteConfig}
      locations={allData.catalog.locations}
      theme={scopedData.theme}
      headerConfig={headerConfig}
      activePath={`/co-so/${loc.code.toLowerCase()}`}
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
        <PreviewBanner
          message={
            <>
              <strong>Đang xem trước bản nháp cơ sở {locCode}</strong> (chỉ hiển thị cho Quản trị viên).
            </>
          }
          studioLabel="Quay về Studio"
          liveLabel="Xem bản đang xuất bản"
          liveHref={locationPath}
        />
      )}

      {!useOverlayHeader && (
        <SiteHeader
          siteConfig={siteConfig}
          locations={allData.catalog.locations}
          theme={scopedData.theme}
          headerConfig={headerConfig}
          activePath={`/co-so/${loc.code.toLowerCase()}`}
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
          overlayHeader={overlayHeaderNode}
        />
      </main>

      <SiteFooter
        siteConfig={siteConfig}
        locations={allData.catalog.locations}
        footerConfig={footerConfig}
        activePath={`/co-so/${loc.code.toLowerCase()}`}
      />
    </ThemeShell>
  );
}
