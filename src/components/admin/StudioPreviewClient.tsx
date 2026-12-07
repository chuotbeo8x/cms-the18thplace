'use client';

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
import { resolveEffectiveTheme } from '@/lib/themes';
import type {
  LocationThemeOverride,
  MergedCatalogResult,
  SiteConfig,
} from '@/lib/types';
import {
  isStudioSyncMessage,
  type StudioPreviewToParentMessage,
  type StudioScope,
} from './studio/protocol';

interface StudioPreviewClientProps {
  initialSiteConfig: SiteConfig;
  initialLocationThemes: Record<string, LocationThemeOverride>;
  catalog: MergedCatalogResult;
  lomUnavailable?: boolean;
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

  const useOverlayHeader = isHeroFullBleedOverlay(effectiveBlocks, effectiveTheme);
  const activePath = locationScope
    ? `/co-so/${locationScope.code.toLowerCase()}`
    : '/';

  const studioPreviewControls: StudioPreviewControls = {
    selectedInstanceId,
    onSelectBlock: (instanceId) => {
      lastScrolledIdRef.current = instanceId;
      setSelectedInstanceId(instanceId);
      postToParent({ type: 'CMS_STUDIO_ACTION', action: 'select', instanceId });
    },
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

  const overlayHeaderNode = useOverlayHeader ? (
    <SiteHeader
      siteConfig={siteConfig}
      locations={catalog.locations}
      theme={effectiveTheme}
      activePath={activePath}
      basePathForPreview={activePath}
      variant="overlay"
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
            activePath={activePath}
            basePathForPreview={activePath}
            variant="solid"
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
          footerStyle={effectiveTheme.footerStyle}
        />
      </ThemeShell>
    </div>
  );
}
