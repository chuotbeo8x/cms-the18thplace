'use client';

import type React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { PageBlockRenderer } from '@/components/blocks/PageBlockRenderer';
import { isHeroFullBleedOverlay, type StudioPreviewControls } from '@/components/blocks/types';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { ThemeShell } from '@/components/ThemeShell';
import { StudioEmptyNote } from '@/components/SiteSection';
import { containerClass } from '@/components/site-ui';
import { cx } from '@/lib/cx';
import {
  studioOverlayBarClass,
  studioOverlayClass,
  studioOverlayLabelClass,
  studioOverlayVariantClass,
} from '@/components/blocks/studio-overlay';
import { buildDefaultHomeBlocks } from '@/lib/blocks/schema';
import {
  resolveEffectiveFooterConfig,
  resolveEffectiveHeaderConfig,
} from '@/lib/chrome-config';
import { resolveTheme } from '@/lib/themes';
import type { MergedCatalogResult, SiteConfig } from '@/lib/types';
import {
  isStudioSyncMessage,
  STUDIO_FOOTER_ID,
  STUDIO_HEADER_ID,
  type StudioPreviewToParentMessage,
} from './studio/protocol';

interface StudioPreviewClientProps {
  initialSiteConfig: SiteConfig;
  catalog: MergedCatalogResult;
  lomUnavailable?: boolean;
}

function StudioChromeOverlay({
  instanceId,
  label,
  variantLabel,
  isSelected,
  isOverlaySlot = false,
  onSelect,
  children,
}: {
  instanceId: string;
  label: string;
  variantLabel: string;
  isSelected: boolean;
  isOverlaySlot?: boolean;
  onSelect: () => void;
  children: React.ReactNode;
}) {
  function handleClickCapture(e: React.MouseEvent<HTMLDivElement>) {
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-studio-toolbar="true"]')) return;
    if (target?.closest('a')) {
      e.preventDefault();
    }
    if (target?.closest('button[type="submit"]')) {
      e.preventDefault();
    }
    onSelect();
  }

  return (
    <div
      data-block-instance={instanceId}
      className={studioOverlayClass({ selected: isSelected, overlayHeaderSlot: isOverlaySlot })}
      onClickCapture={handleClickCapture}
    >
      <div
        className={studioOverlayBarClass({ visible: isSelected, position: isOverlaySlot ? 'below' : 'top' })}
        data-studio-toolbar="true"
      >
        <button
          type="button"
          className={studioOverlayLabelClass}
          onClick={(e) => {
            e.stopPropagation();
            onSelect();
          }}
        >
          <span>{label}</span>
          {variantLabel && <span className={studioOverlayVariantClass}>· {variantLabel}</span>}
        </button>
      </div>
      <div data-overlay-body>{children}</div>
    </div>
  );
}

export function StudioPreviewClient({
  initialSiteConfig,
  catalog,
  lomUnavailable = false,
}: StudioPreviewClientProps) {
  const t = useTranslations('admin.studio.preview');
  const tLayouts = useTranslations('admin.studio');
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(initialSiteConfig);
  const [selectedInstanceId, setSelectedInstanceId] = useState<string | null>(null);
  const lastScrolledIdRef = useRef<string | null>(null);

  function postToParent(msg: StudioPreviewToParentMessage) {
    if (typeof window === 'undefined' || window.parent === window) return;
    window.parent.postMessage(msg, window.location.origin);
  }

  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin) return;
      if (window.parent !== window && event.source !== window.parent) return;
      if (!isStudioSyncMessage(event.data)) return;
      const { payload } = event.data;
      if (payload.siteConfig) {
        setSiteConfig(payload.siteConfig);
      }
      setSelectedInstanceId(payload.selectedInstanceId ?? null);
    }

    window.addEventListener('message', handleMessage);
    if (window.parent !== window) {
      window.parent.postMessage({ type: 'CMS_STUDIO_PREVIEW_READY' }, window.location.origin);
    }

    return () => {
      window.removeEventListener('message', handleMessage);
    };
  }, []);

  useEffect(() => {
    function handleGlobalClickCapture(event: MouseEvent) {
      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-studio-toolbar="true"]')) return;
      if (target?.closest('a')) {
        event.preventDefault();
      }
    }

    window.addEventListener('click', handleGlobalClickCapture, true);
    return () => {
      window.removeEventListener('click', handleGlobalClickCapture, true);
    };
  }, []);

  useEffect(() => {
    if (!selectedInstanceId || selectedInstanceId === lastScrolledIdRef.current) return;
    lastScrolledIdRef.current = selectedInstanceId;
    const escaped =
      typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
        ? CSS.escape(selectedInstanceId)
        : selectedInstanceId.replace(/"/g, '\\"');
    const el = document.querySelector<HTMLElement>(`[data-block-instance="${escaped}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [selectedInstanceId]);

  const effectiveTheme = useMemo(() => resolveTheme(siteConfig.theme), [siteConfig.theme]);
  const effectiveHeaderConfig = useMemo(() => resolveEffectiveHeaderConfig(siteConfig), [siteConfig]);
  const effectiveFooterConfig = useMemo(() => resolveEffectiveFooterConfig(siteConfig), [siteConfig]);
  const effectiveBlocks = useMemo(
    () =>
      Array.isArray(siteConfig.blocks) && siteConfig.blocks.length > 0
        ? siteConfig.blocks
        : buildDefaultHomeBlocks(siteConfig),
    [siteConfig],
  );
  const useOverlayHeader = isHeroFullBleedOverlay(effectiveBlocks, effectiveHeaderConfig);
  const activePath = '/';

  function selectInstance(instanceId: string) {
    lastScrolledIdRef.current = instanceId;
    setSelectedInstanceId(instanceId);
    postToParent({ type: 'CMS_STUDIO_ACTION', action: 'select', instanceId });
  }

  const studioPreviewControls: StudioPreviewControls = {
    selectedInstanceId,
    onSelectBlock: selectInstance,
    onMoveBlock: (instanceId, delta) => {
      postToParent({ type: 'CMS_STUDIO_ACTION', action: 'move', instanceId, delta });
    },
    onDuplicateBlock: (instanceId) => {
      postToParent({ type: 'CMS_STUDIO_ACTION', action: 'duplicate', instanceId });
    },
    onDeleteBlock: (instanceId) => {
      postToParent({ type: 'CMS_STUDIO_ACTION', action: 'delete', instanceId });
    },
  };

  const headerLayoutLabel = tLayouts(`header.layouts.${effectiveHeaderConfig.layout}.name`);
  const footerLayoutLabel = tLayouts(`footer.layouts.${effectiveFooterConfig.layout}.name`);

  const wrapHeaderForStudio = (node: React.ReactNode) => (
    <StudioChromeOverlay
      instanceId={STUDIO_HEADER_ID}
      label={t('header')}
      variantLabel={headerLayoutLabel}
      isSelected={selectedInstanceId === STUDIO_HEADER_ID}
      isOverlaySlot={useOverlayHeader}
      onSelect={() => selectInstance(STUDIO_HEADER_ID)}
    >
      {node}
    </StudioChromeOverlay>
  );

  const overlayHeaderNode = useOverlayHeader ? (
    <SiteHeader
      siteConfig={siteConfig}
      locations={catalog.locations}
      theme={effectiveTheme}
      headerConfig={effectiveHeaderConfig}
      activePath={activePath}
      variant="overlay"
      studioWrapper={wrapHeaderForStudio}
    />
  ) : undefined;

  function handleCanvasClickCapture(e: React.MouseEvent<HTMLDivElement>) {
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-studio-toolbar="true"]')) return;
    if (target?.closest('a')) {
      e.preventDefault();
    }
  }

  return (
    <div className="min-h-dvh" onClickCapture={handleCanvasClickCapture}>
      <ThemeShell
        theme={effectiveTheme}
        sourceMode={catalog.sourceMode}
        lomUnavailable={lomUnavailable}
      >
        {!useOverlayHeader && (
          <SiteHeader
            siteConfig={siteConfig}
            locations={catalog.locations}
            theme={effectiveTheme}
            headerConfig={effectiveHeaderConfig}
            activePath={activePath}
            variant="solid"
            studioWrapper={wrapHeaderForStudio}
          />
        )}

        <main>
          {effectiveBlocks.length === 0 ? (
            <div className={cx(containerClass(), 'py-16')}>
              <StudioEmptyNote>{t.rich('empty', { strong: (chunks) => <strong>{chunks}</strong> })}</StudioEmptyNote>
            </div>
          ) : (
            <PageBlockRenderer
              blocks={effectiveBlocks}
              catalog={catalog}
              siteConfig={siteConfig}
              theme={effectiveTheme}
              overlayHeader={overlayHeaderNode}
              studioPreview={studioPreviewControls}
            />
          )}
        </main>

        <SiteFooter
          siteConfig={siteConfig}
          locations={catalog.locations}
          footerConfig={effectiveFooterConfig}
          studioWrapper={(footerNode) => (
            <StudioChromeOverlay
              instanceId={STUDIO_FOOTER_ID}
              label={t('footer')}
              variantLabel={footerLayoutLabel}
              isSelected={selectedInstanceId === STUDIO_FOOTER_ID}
              onSelect={() => selectInstance(STUDIO_FOOTER_ID)}
            >
              {footerNode}
            </StudioChromeOverlay>
          )}
        />
      </ThemeShell>
    </div>
  );
}
