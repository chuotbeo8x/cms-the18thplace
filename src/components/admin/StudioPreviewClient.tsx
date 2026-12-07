'use client';

import type React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { PageBlockRenderer } from '@/components/blocks/PageBlockRenderer';
import { isHeroFullBleedOverlay, type StudioPreviewControls } from '@/components/blocks/types';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { ThemeShell } from '@/components/ThemeShell';
import {
  buildDefaultHomeBlocks,
  buildDefaultLocationBlocks,
} from '@/lib/blocks/schema';
import {
  FOOTER_LAYOUT_OPTIONS,
  HEADER_LAYOUT_OPTIONS,
  resolveEffectiveFooterConfig,
  resolveEffectiveHeaderConfig,
} from '@/lib/chrome-config';
import { resolveEffectiveTheme } from '@/lib/themes';
import type {
  LocationThemeOverride,
  MergedCatalogResult,
  SiteConfig,
} from '@/lib/types';
import {
  isStudioSyncMessage,
  STUDIO_FOOTER_ID,
  STUDIO_HEADER_ID,
  type StudioPreviewToParentMessage,
  type StudioScope,
} from './studio/protocol';

interface StudioPreviewClientProps {
  initialSiteConfig: SiteConfig;
  initialLocationThemes: Record<string, LocationThemeOverride>;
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
      className={`studio-preview-block studio-preview-chrome-target${isOverlaySlot ? ' is-overlay-header-slot' : ''}${isSelected ? ' is-selected' : ''}`}
      onClickCapture={handleClickCapture}
    >
      <div className="studio-preview-chrome" data-studio-toolbar="true">
        <button
          type="button"
          className="studio-preview-label"
          onClick={(e) => {
            e.stopPropagation();
            onSelect();
          }}
        >
          <span className="studio-preview-label-title">{label}</span>
          {variantLabel && <span className="studio-preview-label-variant">· {variantLabel}</span>}
        </button>
      </div>
      <div className="studio-preview-body">{children}</div>
    </div>
  );
}

export function StudioPreviewClient({
  initialSiteConfig,
  initialLocationThemes,
  catalog,
  lomUnavailable = false,
}: StudioPreviewClientProps) {
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(initialSiteConfig);
  const [locationThemes, setLocationThemes] =
    useState<Record<string, LocationThemeOverride>>(initialLocationThemes);
  const [scope, setScope] = useState<StudioScope>('home');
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
      if (payload.locationThemes) {
        setLocationThemes(payload.locationThemes);
      }
      if (typeof payload.scope === 'string') {
        setScope(payload.scope);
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

  const normalizedScope = scope === 'home' ? 'home' : scope.trim().toUpperCase();
  const locationScope = useMemo(() => {
    if (normalizedScope === 'home') return null;
    return (
      catalog.locations.find((loc) => loc.code.toUpperCase() === normalizedScope) ?? null
    );
  }, [catalog.locations, normalizedScope]);

  const locationOverride = locationScope
    ? locationThemes[locationScope.code.toUpperCase()] ?? null
    : null;

  const effectiveTheme = useMemo(
    () => resolveEffectiveTheme(siteConfig, locationOverride),
    [siteConfig, locationOverride],
  );

  const effectiveHeaderConfig = useMemo(
    () => resolveEffectiveHeaderConfig(siteConfig, locationOverride),
    [siteConfig, locationOverride],
  );

  const effectiveFooterConfig = useMemo(
    () => resolveEffectiveFooterConfig(siteConfig, effectiveTheme, locationOverride),
    [siteConfig, effectiveTheme, locationOverride],
  );

  const effectiveBlocks = useMemo(() => {
    if (locationScope) {
      if (Array.isArray(locationOverride?.blocks) && locationOverride.blocks.length > 0) {
        return locationOverride.blocks;
      }
      return buildDefaultLocationBlocks(locationScope, siteConfig);
    }
    if (Array.isArray(siteConfig.blocks) && siteConfig.blocks.length > 0) {
      return siteConfig.blocks;
    }
    return buildDefaultHomeBlocks(siteConfig);
  }, [locationScope, locationOverride, siteConfig]);

  const scopedCatalog = useMemo<MergedCatalogResult>(() => {
    if (!locationScope) return catalog;
    return {
      ...catalog,
      locations: [locationScope],
      spaces: locationScope.mergedSpaces,
    };
  }, [catalog, locationScope]);

  const useOverlayHeader = isHeroFullBleedOverlay(
    effectiveBlocks,
    effectiveTheme,
    effectiveHeaderConfig,
  );
  const activePath = locationScope
    ? `/co-so/${locationScope.code.toLowerCase()}`
    : '/';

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

  const headerLayoutLabel =
    HEADER_LAYOUT_OPTIONS.find((o) => o.id === effectiveHeaderConfig.layout)?.label ??
    effectiveHeaderConfig.layout;
  const footerLayoutLabel =
    FOOTER_LAYOUT_OPTIONS.find((o) => o.id === effectiveFooterConfig.layout)?.label ??
    effectiveFooterConfig.layout;

  const wrapHeaderForStudio = (node: React.ReactNode) => (
    <StudioChromeOverlay
      instanceId={STUDIO_HEADER_ID}
      label="Đầu trang (Header)"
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
      basePathForPreview={activePath}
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
    <div className="studio-preview-canvas" onClickCapture={handleCanvasClickCapture}>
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
            basePathForPreview={activePath}
            variant="solid"
            studioWrapper={wrapHeaderForStudio}
          />
        )}

        <main>
          {effectiveBlocks.length === 0 ? (
            <div className="container" style={{ paddingBlock: '4rem' }}>
              <div className="blk-empty-studio-note">
                Trang hiện chưa có khối nào. Hãy bấm <strong>+ Thêm khối</strong> ở cột trái để bắt đầu dựng giao diện.
              </div>
            </div>
          ) : (
            <PageBlockRenderer
              blocks={effectiveBlocks}
              catalog={scopedCatalog}
              siteConfig={siteConfig}
              theme={effectiveTheme}
              locationScope={locationScope}
              overlayHeader={overlayHeaderNode}
              studioPreview={studioPreviewControls}
            />
          )}
        </main>

        <SiteFooter
          siteConfig={siteConfig}
          locations={catalog.locations}
          footerConfig={effectiveFooterConfig}
          footerStyle={effectiveTheme.footerStyle}
          theme={effectiveTheme}
          studioWrapper={(footerNode) => (
            <StudioChromeOverlay
              instanceId={STUDIO_FOOTER_ID}
              label="Chân trang (Footer)"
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
