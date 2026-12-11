'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  ExternalLink,
  Maximize2,
  Minimize2,
  Monitor,
  MoreHorizontal,
  Redo2,
  Save,
  Smartphone,
  Tablet,
  Trash2,
  Undo2,
  UploadCloud,
} from 'lucide-react';
import {
  Badge,
  Button,
  ConfirmDialog,
  Field,
  Menu,
  TextInput,
  useAdminErrorMessage,
  useToast,
} from '@/components/admin/ui';
import { adminSend } from '@/lib/admin-api';
import { BLOCK_REGISTRY, createBlockInstance } from '@/lib/blocks/registry';
import {
  blocksToLegacySections,
  buildDefaultHomeBlocks,
  MAX_BLOCKS_PER_PAGE,
  sanitizePageBlocks,
} from '@/lib/blocks/schema';
import {
  resolveEffectiveFooterConfig,
  resolveEffectiveHeaderConfig,
} from '@/lib/chrome-config';
import type {
  BlockType,
  MergedCatalogResult,
  PageBlock,
  SiteConfig,
  SiteFooterConfig,
  SiteHeaderConfig,
  StudioDraftPayload,
  StudioSnapshot,
  ThemeSettings,
} from '@/lib/types';
import { BlockInspectorPanel } from './BlockInspectorPanel';
import { BlockOutlinePanel, type LeftStudioTab } from './BlockOutlinePanel';
import { FooterInspectorPanel } from './FooterInspectorPanel';
import { HeaderInspectorPanel } from './HeaderInspectorPanel';
import {
  isStudioPreviewMessage,
  STUDIO_FOOTER_ID,
  STUDIO_HEADER_ID,
} from './protocol';

export interface StudioWorkspacePatch {
  siteConfig?: SiteConfig;
  draft?: StudioDraftPayload | null;
  snapshots?: StudioSnapshot[];
}

interface ThemeBlockStudioProps {
  catalog: MergedCatalogResult;
  publishedSiteConfig: SiteConfig;
  initialDraft: StudioDraftPayload | null;
  initialSnapshots: StudioSnapshot[];
  onWorkspaceUpdated: (patch: StudioWorkspacePatch) => void;
  onStateChanged: () => Promise<void>;
}

interface StudioDoc {
  siteConfig: SiteConfig;
}

interface HistoryState {
  past: StudioDoc[];
  present: StudioDoc;
  future: StudioDoc[];
  isDirty: boolean;
}

type ViewportMode = 'desktop' | 'tablet' | 'mobile';

const MAX_UNDO_STEPS = 40;

const VIEWPORT_WIDTH_PX: Record<ViewportMode, number> = {
  desktop: 1280,
  tablet: 768,
  mobile: 390,
};

const VIEWPORTS: Array<{ mode: ViewportMode; icon: typeof Monitor }> = [
  { mode: 'desktop', icon: Monitor },
  { mode: 'tablet', icon: Tablet },
  { mode: 'mobile', icon: Smartphone },
];

const DRAFT_PREVIEW_HREF = '/?preview=draft';
const MAX_HISTORY_ENTRIES = 10;

interface ThemeSaveResponse {
  draft?: StudioDraftPayload;
  siteConfig?: SiteConfig;
  snapshot?: StudioSnapshot;
}

function ensureHomeBlocks(site: SiteConfig): SiteConfig {
  const blocks =
    Array.isArray(site.blocks) && site.blocks.length > 0
      ? sanitizePageBlocks(site.blocks)
      : buildDefaultHomeBlocks(site);
  return {
    ...site,
    blocks,
    sections: blocksToLegacySections(blocks),
  };
}

function buildInitialDoc(publishedSite: SiteConfig, draft: StudioDraftPayload | null): StudioDoc {
  return { siteConfig: ensureHomeBlocks(draft ? draft.siteConfig : publishedSite) };
}

export function ThemeBlockStudio({
  catalog,
  publishedSiteConfig,
  initialDraft,
  initialSnapshots,
  onWorkspaceUpdated,
  onStateChanged,
}: ThemeBlockStudioProps) {
  const t = useTranslations('admin.studio');
  const tCommon = useTranslations('common');
  const toast = useToast();
  const errorMessage = useAdminErrorMessage();
  const tBlocks = useTranslations('admin.blocks.types');
  const [history, setHistory] = useState<HistoryState>(() => ({
    past: [],
    present: buildInitialDoc(publishedSiteConfig, initialDraft),
    future: [],
    isDirty: false,
  }));

  const doc = history.present;
  const isDirty = history.isDirty;

  const [hasServerDraft, setHasServerDraft] = useState(Boolean(initialDraft));
  const [snapshots, setSnapshots] = useState<StudioSnapshot[]>(initialSnapshots);

  const [leftTab, setLeftTab] = useState<LeftStudioTab>('blocks');
  const [selectedInstanceId, setSelectedInstanceId] = useState<string | null>(
    () => doc.siteConfig.blocks?.[0]?.instanceId ?? null,
  );
  const [viewport, setViewport] = useState<ViewportMode>('desktop');
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [busy, setBusy] = useState(false);
  const [publishBarOpen, setPublishBarOpen] = useState(false);
  const [snapshotLabel, setSnapshotLabel] = useState('');
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [previewReady, setPreviewReady] = useState(false);
  const [stageBox, setStageBox] = useState<{ width: number; height: number }>({
    width: 900,
    height: 640,
  });

  // Measure actual preview stage width/height via ResizeObserver for true viewport scaling
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageBox({ width: Math.floor(rect.width), height: Math.floor(rect.height) });
      }
    };

    updateSize();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updateSize);
      return () => window.removeEventListener('resize', updateSize);
    }

    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, [isFullscreen]);

  const effectiveHeaderConfig = useMemo(
    () => resolveEffectiveHeaderConfig(doc.siteConfig),
    [doc.siteConfig],
  );

  const effectiveFooterConfig = useMemo(
    () => resolveEffectiveFooterConfig(doc.siteConfig),
    [doc.siteConfig],
  );

  const activeBlocks = useMemo<PageBlock[]>(
    () => doc.siteConfig.blocks ?? buildDefaultHomeBlocks(doc.siteConfig),
    [doc.siteConfig],
  );

  const selectedBlock = useMemo(
    () => activeBlocks.find((b) => b.instanceId === selectedInstanceId) ?? null,
    [activeBlocks, selectedInstanceId],
  );

  // Unified pure History updater (StrictMode-safe: zero nested setState calls)
  const commitDoc = useCallback((updater: (prev: StudioDoc) => StudioDoc) => {
    setHistory((prev) => {
      const next = updater(prev.present);
      if (next === prev.present) return prev;
      return {
        past: [...prev.past.slice(-(MAX_UNDO_STEPS - 1)), prev.present],
        present: next,
        future: [],
        isDirty: true,
      };
    });
  }, []);

  const handleUndo = useCallback(() => {
    setHistory((prev) => {
      if (prev.past.length === 0) return prev;
      const previous = prev.past[prev.past.length - 1];
      return {
        past: prev.past.slice(0, -1),
        present: previous,
        future: [prev.present, ...prev.future.slice(0, MAX_UNDO_STEPS - 1)],
        isDirty: true,
      };
    });
  }, []);

  const handleRedo = useCallback(() => {
    setHistory((prev) => {
      if (prev.future.length === 0) return prev;
      const next = prev.future[0];
      return {
        past: [...prev.past.slice(-(MAX_UNDO_STEPS - 1)), prev.present],
        present: next,
        future: prev.future.slice(1),
        isDirty: true,
      };
    });
  }, []);

  // Keyboard shortcuts: Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      const mod = e.metaKey || e.ctrlKey;
      if (!mod || e.key.toLowerCase() !== 'z') return;
      e.preventDefault();
      if (e.shiftKey) {
        handleRedo();
      } else {
        handleUndo();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleUndo, handleRedo]);

  const setActiveBlocks = useCallback(
    (updater: (currentBlocks: PageBlock[]) => PageBlock[]) => {
      commitDoc((prev) => {
        const current = prev.siteConfig.blocks ?? buildDefaultHomeBlocks(prev.siteConfig);
        const nextBlocks = updater(current);
        if (nextBlocks === current) return prev;
        return {
          ...prev,
          siteConfig: {
            ...prev.siteConfig,
            blocks: nextBlocks,
            sections: blocksToLegacySections(nextBlocks),
          },
        };
      });
    },
    [commitDoc],
  );

  const handleInsertBlock = useCallback(
    (type: BlockType, insertIndex?: number) => {
      const meta = BLOCK_REGISTRY[type];
      if (!meta) return;

      if (activeBlocks.length >= MAX_BLOCKS_PER_PAGE) {
        toast.error(t('notice.tooManyBlocks', { max: MAX_BLOCKS_PER_PAGE }));
        return;
      }

      if (!meta.allowMultiple) {
        const existing = activeBlocks.find((b) => b.type === type);
        if (existing) {
          setSelectedInstanceId(existing.instanceId);
          toast.info(t('notice.alreadyOnPage', { name: tBlocks(`${type}.name`) }));
          return;
        }
      }

      const instance = createBlockInstance(type, {
        siteConfig: doc.siteConfig,
      });

      setActiveBlocks((curr) => {
        const idx =
          typeof insertIndex === 'number'
            ? Math.min(curr.length, Math.max(0, insertIndex))
            : curr.length;
        const copy = [...curr];
        copy.splice(idx, 0, instance);
        return copy;
      });
      setSelectedInstanceId(instance.instanceId);
    },
    [activeBlocks, doc.siteConfig, setActiveBlocks, t, tBlocks, toast],
  );

  const handleReorderBlocks = useCallback(
    (fromIndex: number, toIndex: number) => {
      setActiveBlocks((curr) => {
        if (
          fromIndex < 0 ||
          fromIndex >= curr.length ||
          toIndex < 0 ||
          toIndex >= curr.length ||
          fromIndex === toIndex
        ) {
          return curr;
        }
        const copy = [...curr];
        const [moved] = copy.splice(fromIndex, 1);
        copy.splice(toIndex, 0, moved);
        return copy;
      });
    },
    [setActiveBlocks],
  );

  const handleMoveBlock = useCallback(
    (instanceId: string, delta: -1 | 1) => {
      setActiveBlocks((curr) => {
        const idx = curr.findIndex((b) => b.instanceId === instanceId);
        if (idx < 0) return curr;
        const nextIdx = idx + delta;
        if (nextIdx < 0 || nextIdx >= curr.length) return curr;
        const copy = [...curr];
        const [moved] = copy.splice(idx, 1);
        copy.splice(nextIdx, 0, moved);
        return copy;
      });
    },
    [setActiveBlocks],
  );

  const handleToggleBlockEnabled = useCallback(
    (instanceId: string) => {
      setActiveBlocks((curr) =>
        curr.map((b) => (b.instanceId === instanceId ? { ...b, enabled: !b.enabled } : b)),
      );
    },
    [setActiveBlocks],
  );

  const handleDuplicateBlock = useCallback(
    (instanceId: string) => {
      const target = activeBlocks.find((b) => b.instanceId === instanceId);
      if (!target) return;
      const meta = BLOCK_REGISTRY[target.type];
      if (meta && !meta.allowMultiple) {
        toast.error(t('notice.noDuplicate', { name: tBlocks(`${target.type}.name`) }));
        return;
      }
      if (activeBlocks.length >= MAX_BLOCKS_PER_PAGE) {
        toast.error(t('notice.tooManyBlocks', { max: MAX_BLOCKS_PER_PAGE }));
        return;
      }

      const clone: PageBlock = {
        ...JSON.parse(JSON.stringify(target)),
        instanceId: `blk_${target.type}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      };

      setActiveBlocks((curr) => {
        const idx = curr.findIndex((b) => b.instanceId === instanceId);
        const copy = [...curr];
        copy.splice(idx >= 0 ? idx + 1 : copy.length, 0, clone);
        return copy;
      });
      setSelectedInstanceId(clone.instanceId);
    },
    [activeBlocks, setActiveBlocks, t, tBlocks, toast],
  );

  const handleDeleteBlock = useCallback(
    (instanceId: string) => {
      setActiveBlocks((curr) => {
        if (!curr.some((b) => b.instanceId === instanceId)) return curr;
        return curr.filter((b) => b.instanceId !== instanceId);
      });
      setSelectedInstanceId((prev) => (prev === instanceId ? null : prev));
    },
    [setActiveBlocks],
  );

  const handleUpdateBlock = useCallback(
    (instanceId: string, updater: (prev: PageBlock) => PageBlock) => {
      setActiveBlocks((curr) =>
        curr.map((b) => (b.instanceId === instanceId ? updater(b) : b)),
      );
    },
    [setActiveBlocks],
  );

  const handleResetBlockDefault = useCallback(
    (instanceId: string) => {
      setActiveBlocks((curr) =>
        curr.map((b) => {
          if (b.instanceId !== instanceId) return b;
          const fresh = createBlockInstance(b.type, {
            siteConfig: doc.siteConfig,
          });
          return {
            ...fresh,
            instanceId: b.instanceId,
          };
        }),
      );
    },
    [doc.siteConfig, setActiveBlocks],
  );

  const handleChangeTheme = useCallback(
    (theme: ThemeSettings) => {
      commitDoc((prev) => ({ ...prev, siteConfig: { ...prev.siteConfig, theme } }));
    },
    [commitDoc],
  );

  const handleChangeHeaderConfig = useCallback(
    (nextHeader: SiteHeaderConfig) => {
      commitDoc((prev) => ({ ...prev, siteConfig: { ...prev.siteConfig, headerConfig: nextHeader } }));
    },
    [commitDoc],
  );

  const handleResetHeaderDefault = useCallback(() => {
    commitDoc((prev) => {
      const { headerConfig: _removed, ...restSite } = prev.siteConfig;
      void _removed;
      return { ...prev, siteConfig: restSite };
    });
  }, [commitDoc]);

  const handleChangeFooterConfig = useCallback(
    (nextFooter: SiteFooterConfig) => {
      commitDoc((prev) => ({ ...prev, siteConfig: { ...prev.siteConfig, footerConfig: nextFooter } }));
    },
    [commitDoc],
  );

  const handleResetFooterDefault = useCallback(() => {
    commitDoc((prev) => {
      const { footerConfig: _removed, ...restSite } = prev.siteConfig;
      void _removed;
      return { ...prev, siteConfig: restSite };
    });
  }, [commitDoc]);

  // Sync live studio doc down to /admin/preview iframe
  const syncPreviewNow = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      {
        type: 'CMS_STUDIO_SYNC',
        payload: {
          siteConfig: doc.siteConfig,
          selectedInstanceId,
        },
      },
      window.location.origin,
    );
  }, [doc.siteConfig, selectedInstanceId]);

  useEffect(() => {
    if (!previewReady) return;
    syncPreviewNow();
  }, [previewReady, syncPreviewNow]);

  // Listen for actions from /admin/preview iframe (origin + source verified)
  useEffect(() => {
    function handleIframeMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin) return;
      if (event.source !== iframeRef.current?.contentWindow) return;
      if (!isStudioPreviewMessage(event.data)) return;

      if (event.data.type === 'CMS_STUDIO_PREVIEW_READY') {
        setPreviewReady(true);
        return;
      }

      if (event.data.type === 'CMS_STUDIO_ACTION') {
        if (event.data.action === 'select') {
          setSelectedInstanceId(event.data.instanceId);
        } else if (event.data.action === 'move') {
          handleMoveBlock(event.data.instanceId, event.data.delta);
        } else if (event.data.action === 'duplicate') {
          handleDuplicateBlock(event.data.instanceId);
        } else if (event.data.action === 'delete') {
          handleDeleteBlock(event.data.instanceId);
        }
      }
    }

    window.addEventListener('message', handleIframeMessage);
    return () => window.removeEventListener('message', handleIframeMessage);
  }, [handleMoveBlock, handleDuplicateBlock, handleDeleteBlock]);

  function draftBody() {
    return {
      ...doc.siteConfig,
      headerConfig: doc.siteConfig.headerConfig ?? null,
      footerConfig: doc.siteConfig.footerConfig ?? null,
    };
  }

  async function handleSaveDraft() {
    setBusy(true);
    try {
      const json = await adminSend<ThemeSaveResponse>('/api/admin/theme', 'PUT', {
        mode: 'draft',
        siteConfig: draftBody(),
      });
      setHasServerDraft(true);
      setHistory((prev) => ({ ...prev, isDirty: false }));
      onWorkspaceUpdated({ draft: json.draft ?? null });
      toast.success(t('notice.draftSaved'));
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleDiscardDraft() {
    setBusy(true);
    try {
      await adminSend('/api/admin/theme', 'DELETE');
      const cleanDoc = buildInitialDoc(publishedSiteConfig, null);
      setHistory({ past: [], present: cleanDoc, future: [], isDirty: false });
      setHasServerDraft(false);
      setSelectedInstanceId(cleanDoc.siteConfig.blocks?.[0]?.instanceId ?? null);
      onWorkspaceUpdated({ draft: null });
      setConfirmDiscard(false);
      toast.success(t('notice.draftDiscarded'));
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function withNewSnapshot(snapshot: StudioSnapshot | undefined): StudioSnapshot[] {
    return snapshot ? [snapshot, ...snapshots].slice(0, MAX_HISTORY_ENTRIES) : snapshots;
  }

  async function handlePublish() {
    setBusy(true);
    try {
      const json = await adminSend<ThemeSaveResponse>('/api/admin/theme', 'PUT', {
        mode: 'publish',
        siteConfig: draftBody(),
        snapshotLabel: snapshotLabel.trim() || undefined,
      });
      const nextSnapshots = withNewSnapshot(json.snapshot);
      setHasServerDraft(false);
      setHistory((prev) => ({ ...prev, isDirty: false }));
      setPublishBarOpen(false);
      setSnapshotLabel('');
      setSnapshots(nextSnapshots);
      onWorkspaceUpdated({ siteConfig: json.siteConfig, draft: null, snapshots: nextSnapshots });
      toast.success(t('notice.published'));
      await onStateChanged();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleRestoreSnapshot(snapshotId: string, mode: 'draft' | 'publish') {
    setBusy(true);
    try {
      const json = await adminSend<ThemeSaveResponse>('/api/admin/theme/snapshots', 'POST', { snapshotId, mode });
      if (!json.siteConfig) return;
      const restoredDoc: StudioDoc = { siteConfig: ensureHomeBlocks(json.siteConfig) };
      setHistory((prev) => ({
        past: [...prev.past.slice(-(MAX_UNDO_STEPS - 1)), prev.present],
        present: restoredDoc,
        future: [],
        isDirty: false,
      }));

      if (mode === 'publish') {
        const nextSnapshots = withNewSnapshot(json.snapshot);
        setHasServerDraft(false);
        setSnapshots(nextSnapshots);
        onWorkspaceUpdated({ siteConfig: json.siteConfig, draft: null, snapshots: nextSnapshots });
        toast.success(t('notice.restoredPublished'));
        await onStateChanged();
      } else {
        setHasServerDraft(true);
        onWorkspaceUpdated({ draft: json.draft ?? null });
        toast.success(t('notice.restoredDraft'));
      }
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const previewRouteLabel = '/';

  // True-viewport scale computation
  const targetWidth = VIEWPORT_WIDTH_PX[viewport];
  const availableWidth = Math.max(280, stageBox.width - 28);
  const availableHeight = Math.max(520, stageBox.height - 28);
  const scale = availableWidth < targetWidth ? Math.max(0.25, availableWidth / targetWidth) : 1;
  const zoomPercent = Math.round(scale * 100);
  const outerWidth = Math.round(targetWidth * scale);
  const innerHeight = Math.round(availableHeight / scale);

  return (
    <div className={`studio-shell${isFullscreen ? ' is-fullscreen' : ''}`}>
      <div className="studio-toolbar" role="toolbar" aria-label={t('toolbar.aria')}>
        <div className="studio-toolbar-left">
          <div className="studio-segmented" role="group" aria-label={t('toolbar.viewport')}>
            {VIEWPORTS.map(({ mode, icon: Icon }) => (
              <Button
                key={mode}
                size="sm"
                variant={viewport === mode ? 'secondary' : 'ghost'}
                iconOnly
                icon={<Icon size={16} aria-hidden="true" />}
                aria-pressed={viewport === mode}
                onClick={() => setViewport(mode)}
              >
                {t(`toolbar.${mode}`, { width: VIEWPORT_WIDTH_PX[mode] })}
              </Button>
            ))}
          </div>
          <div className="studio-segmented" role="group">
            <Button
              size="sm"
              variant="ghost"
              iconOnly
              icon={<Undo2 size={16} aria-hidden="true" />}
              disabled={history.past.length === 0}
              onClick={handleUndo}
            >
              {t('toolbar.undo')}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              iconOnly
              icon={<Redo2 size={16} aria-hidden="true" />}
              disabled={history.future.length === 0}
              onClick={handleRedo}
            >
              {t('toolbar.redo')}
            </Button>
          </div>
          <Button
            size="sm"
            variant="ghost"
            iconOnly
            icon={isFullscreen ? <Minimize2 size={16} aria-hidden="true" /> : <Maximize2 size={16} aria-hidden="true" />}
            aria-pressed={isFullscreen}
            onClick={() => setIsFullscreen((v) => !v)}
          >
            {isFullscreen ? t('toolbar.fullscreenOff') : t('toolbar.fullscreenOn')}
          </Button>
        </div>

        <div className="studio-toolbar-right">
          <div className="studio-toolbar-status" aria-live="polite">
            {isDirty ? (
              <Badge tone="warning">{t('toolbar.unsaved')}</Badge>
            ) : hasServerDraft ? (
              <Badge tone="primary">{t('toolbar.hasDraft')}</Badge>
            ) : null}
          </div>
          <Menu
            label={t('toolbar.more')}
            icon={<MoreHorizontal size={16} aria-hidden="true" />}
            items={[
              {
                key: 'view-draft',
                label: t('toolbar.viewDraft'),
                icon: <ExternalLink size={16} aria-hidden="true" />,
                href: DRAFT_PREVIEW_HREF,
                disabled: !hasServerDraft,
              },
              {
                key: 'discard-draft',
                label: t('toolbar.discardDraft'),
                icon: <Trash2 size={16} aria-hidden="true" />,
                danger: true,
                disabled: !hasServerDraft || busy,
                onSelect: () => setConfirmDiscard(true),
              },
            ]}
          />
          <Button
            size="sm"
            icon={<Save size={16} aria-hidden="true" />}
            loading={busy && !publishBarOpen}
            disabled={busy}
            onClick={() => void handleSaveDraft()}
          >
            {t('toolbar.saveDraft')}
          </Button>
          <Button
            size="sm"
            variant="primary"
            icon={<UploadCloud size={16} aria-hidden="true" />}
            disabled={busy}
            aria-expanded={publishBarOpen}
            onClick={() => setPublishBarOpen((v) => !v)}
          >
            {t('toolbar.publish')}
          </Button>
        </div>
      </div>

      {publishBarOpen && (
        <div className="studio-publish-bar" role="region" aria-label={t('toolbar.publishTitle')}>
          <div className="studio-publish-text">
            <strong>{t('toolbar.publishTitle')}</strong>
            <p>{t('toolbar.publishText')}</p>
          </div>
          <Field label={t('toolbar.publishName')} optional className="studio-publish-name">
            {(ids) => (
              <TextInput
                id={ids.id}
                describedBy={ids.describedBy}
                placeholder={t('toolbar.publishNamePlaceholder')}
                value={snapshotLabel}
                onChange={(e) => setSnapshotLabel(e.target.value)}
              />
            )}
          </Field>
          <div className="studio-publish-actions">
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => setPublishBarOpen(false)}>
              {tCommon('actions.cancel')}
            </Button>
            <Button
              size="sm"
              variant="primary"
              icon={<UploadCloud size={16} aria-hidden="true" />}
              loading={busy}
              onClick={() => void handlePublish()}
            >
              {t('toolbar.publishNow')}
            </Button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmDiscard}
        title={t('toolbar.discardTitle')}
        description={t('toolbar.discardText')}
        confirmLabel={t('toolbar.discardDraft')}
        tone="danger"
        busy={busy}
        onConfirm={() => void handleDiscardDraft()}
        onCancel={() => setConfirmDiscard(false)}
      />

      {/* 3-COLUMN WORKSPACE */}
      <div className="studio-workspace">
        {/* LEFT COLUMN */}
        <BlockOutlinePanel
          activeTab={leftTab}
          onChangeTab={setLeftTab}
          headerLayoutLabel={t(`header.layouts.${effectiveHeaderConfig.layout}.name`)}
          footerLayoutLabel={t(`footer.layouts.${effectiveFooterConfig.layout}.name`)}
          blocks={activeBlocks}
          selectedInstanceId={selectedInstanceId}
          onSelectBlock={setSelectedInstanceId}
          onInsertBlock={handleInsertBlock}
          onReorderBlocks={handleReorderBlocks}
          onMoveBlock={handleMoveBlock}
          onToggleBlockEnabled={handleToggleBlockEnabled}
          onDuplicateBlock={handleDuplicateBlock}
          onDeleteBlock={handleDeleteBlock}
          siteConfig={doc.siteConfig}
          onChangeTheme={handleChangeTheme}
          snapshots={snapshots}
          busy={busy}
          onRestoreSnapshot={handleRestoreSnapshot}
        />

        {/* CENTER COLUMN: TRUE-VIEWPORT SCALED LIVE PREVIEW IFRAME */}
        <section className="studio-col studio-col-center" aria-label={t('preview.aria')}>
          <div className="studio-preview-bar">
            <span className="studio-preview-url">{previewRouteLabel}</span>
            <span className="studio-preview-zoom-pill tabular-nums">
              {t('preview.zoom', { width: targetWidth, percent: zoomPercent })}
            </span>
          </div>

          <div ref={stageRef} className="studio-preview-stage">
            <div
              className={`studio-viewport-frame is-${viewport}`}
              style={{ width: `${outerWidth}px`, height: `${availableHeight}px` }}
            >
              <div
                className="studio-viewport-scaled"
                style={{
                  width: `${targetWidth}px`,
                  height: `${innerHeight}px`,
                  transform: scale < 1 ? `scale(${scale})` : undefined,
                }}
              >
                <iframe
                  ref={iframeRef}
                  src="/admin/preview"
                  title={t('preview.frame')}
                  className="studio-preview-iframe"
                  onLoad={() => {
                    setPreviewReady(true);
                    syncPreviewNow();
                  }}
                />
              </div>
            </div>
          </div>
        </section>

        {/* RIGHT COLUMN: INSPECTOR (HEADER / FOOTER / BLOCK) */}
        {selectedInstanceId === STUDIO_HEADER_ID ? (
          <HeaderInspectorPanel
            headerConfig={effectiveHeaderConfig}
            onChangeHeaderConfig={handleChangeHeaderConfig}
            onResetDefault={handleResetHeaderDefault}
          />
        ) : selectedInstanceId === STUDIO_FOOTER_ID ? (
          <FooterInspectorPanel
            footerConfig={effectiveFooterConfig}
            onChangeFooterConfig={handleChangeFooterConfig}
            onResetDefault={handleResetFooterDefault}
          />
        ) : (
          <BlockInspectorPanel
            block={selectedBlock}
            locations={catalog.locations}
            onUpdateBlock={handleUpdateBlock}
            onToggleEnabled={handleToggleBlockEnabled}
            onDuplicateBlock={handleDuplicateBlock}
            onDeleteBlock={handleDeleteBlock}
            onResetBlockDefault={handleResetBlockDefault}
          />
        )}
      </div>
    </div>
  );
}
