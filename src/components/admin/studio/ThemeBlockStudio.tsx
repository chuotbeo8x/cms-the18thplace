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
  ButtonLink,
  ConfirmDialog,
  Field,
  Menu,
  Select,
  TextInput,
  cx,
  useAdminErrorMessage,
  useToast,
} from '@/components/admin/ui';
import { adminFetch, adminSend } from '@/lib/admin-api';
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
import {
  applyDesignToSite,
  buildThemePackage,
  designFromSite,
  themePackageFileName,
} from '@/lib/theme-versions';
import type {
  BlockType,
  BuiltinThemePackage,
  MergedCatalogResult,
  PageBlock,
  SiteConfig,
  SiteFooterConfig,
  SiteHeaderConfig,
  StudioDraftPayload,
  StudioSnapshot,
  ThemeSettings,
  ThemeVersion,
} from '@/lib/types';
import { BlockInspectorPanel } from './BlockInspectorPanel';
import { BlockOutlinePanel, type LeftStudioTab } from './BlockOutlinePanel';
import { FooterInspectorPanel } from './FooterInspectorPanel';
import { HeaderInspectorPanel } from './HeaderInspectorPanel';
import {
  ThemeVersionsPanel,
  versionPreviewHref,
  type CreateVersionRequest,
} from './ThemeVersionsPanel';
import {
  isStudioPreviewMessage,
  STUDIO_FOOTER_ID,
  STUDIO_HEADER_ID,
} from './protocol';
import { StudioSegmented } from './studio-ui';
import { useUnsavedChanges } from '../workspace/AdminWorkspace';

export interface StudioWorkspacePatch {
  siteConfig?: SiteConfig;
  draft?: StudioDraftPayload | null;
  snapshots?: StudioSnapshot[];
  themeVersions?: ThemeVersion[];
  activeThemeVersionId?: string;
}

interface ThemeBlockStudioProps {
  catalog: MergedCatalogResult;
  publishedSiteConfig: SiteConfig;
  initialDraft: StudioDraftPayload | null;
  initialSnapshots: StudioSnapshot[];
  initialVersions: ThemeVersion[];
  initialActiveVersionId: string;
  themePackages: BuiltinThemePackage[];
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

/** Phần đệm quanh khung xem trước (12px mỗi bên). */
const STAGE_PADDING_PX = 24;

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

interface VersionsResponse {
  versions: ThemeVersion[];
  activeId: string;
}

/** Việc chờ người dùng xác nhận bỏ thay đổi chưa lưu: mở giao diện khác, dùng nó, hoặc xoá nó. */
interface PendingLeave {
  id: string;
  then: 'edit' | 'activate' | 'delete';
}

function downloadJson(fileName: string, data: unknown) {
  const blob = new Blob([`${JSON.stringify(data, null, 2)}\n`], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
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
  const merged = draft ? applyDesignToSite(publishedSite, designFromSite(draft.siteConfig)) : publishedSite;
  return { siteConfig: ensureHomeBlocks(merged) };
}

export function ThemeBlockStudio({
  catalog,
  publishedSiteConfig,
  initialDraft,
  initialSnapshots,
  initialVersions,
  initialActiveVersionId,
  themePackages,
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
  useUnsavedChanges('theme', isDirty);

  const [hasServerDraft, setHasServerDraft] = useState(Boolean(initialDraft));
  const [snapshots, setSnapshots] = useState<StudioSnapshot[]>(initialSnapshots);

  const [versions, setVersions] = useState<ThemeVersion[]>(initialVersions);
  const [activeVersionId, setActiveVersionId] = useState(initialActiveVersionId);
  const [editingVersionId, setEditingVersionId] = useState(initialActiveVersionId);
  const [pendingLeave, setPendingLeave] = useState<PendingLeave | null>(null);
  const [pendingActivate, setPendingActivate] = useState<string | null>(null);
  const isEditingActive = editingVersionId === activeVersionId;
  const editingVersion = versions.find((v) => v.id === editingVersionId);
  // Bản nháp trên máy chủ của giao diện đang dùng, để mở lại khi quay về sửa giao diện đó.
  const serverDraftRef = useRef<StudioDraftPayload | null>(initialDraft);
  const syncPreviewNowRef = useRef<() => void>(() => {});
  const versionOpRef = useRef(false);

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
      if (document.querySelector('dialog[open]')) return;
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
    syncPreviewNowRef.current = syncPreviewNow;
  }, [syncPreviewNow]);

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
        syncPreviewNowRef.current();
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
      serverDraftRef.current = json.draft ?? null;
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
      serverDraftRef.current = null;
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
      const nextVersions = json.siteConfig
        ? versions.map((v) =>
            v.id === activeVersionId
              ? {
                  ...v,
                  design: designFromSite(json.siteConfig!),
                  updatedAt: json.siteConfig!.updatedAt,
                }
              : v,
          )
        : versions;
      setHasServerDraft(false);
      serverDraftRef.current = null;
      setHistory((prev) => ({ ...prev, isDirty: false }));
      setPublishBarOpen(false);
      setSnapshotLabel('');
      setSnapshots(nextSnapshots);
      setVersions(nextVersions);
      onWorkspaceUpdated({
        siteConfig: json.siteConfig,
        draft: null,
        snapshots: nextSnapshots,
        themeVersions: nextVersions,
      });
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
      // Khôi phục luôn áp vào giao diện đang dùng, nên quay về sửa giao diện đó.
      const keepUndo = isEditingActive;
      setHistory((prev) => ({
        past: keepUndo ? [...prev.past.slice(-(MAX_UNDO_STEPS - 1)), prev.present] : [],
        present: restoredDoc,
        future: [],
        isDirty: false,
      }));

      if (mode === 'publish') {
        const nextSnapshots = withNewSnapshot(json.snapshot);
        setHasServerDraft(false);
        serverDraftRef.current = null;
        setSnapshots(nextSnapshots);
        // Khôi phục một lần đổi giao diện có thể đổi giao diện đang dùng.
        const list = await adminFetch<VersionsResponse>('/api/admin/theme/versions');
        setVersions(list.versions);
        setActiveVersionId(list.activeId);
        setEditingVersionId(list.activeId);
        onWorkspaceUpdated({
          siteConfig: json.siteConfig,
          draft: null,
          snapshots: nextSnapshots,
          themeVersions: list.versions,
          activeThemeVersionId: list.activeId,
        });
        toast.success(t('notice.restoredPublished'));
        await onStateChanged();
      } else {
        setHasServerDraft(true);
        serverDraftRef.current = json.draft ?? null;
        setEditingVersionId(activeVersionId);
        onWorkspaceUpdated({ draft: json.draft ?? null });
        toast.success(t('notice.restoredDraft'));
      }
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function applyVersionList(list: VersionsResponse) {
    setVersions(list.versions);
    setActiveVersionId(list.activeId);
    onWorkspaceUpdated({ themeVersions: list.versions, activeThemeVersionId: list.activeId });
  }

  /** Mở một giao diện để sửa: giao diện đang dùng mở bản nháp (nếu có), giao diện khác mở bản đã lưu. */
  function openVersion(id: string, list: ThemeVersion[] = versions, liveSite: SiteConfig = publishedSiteConfig, activeId = activeVersionId) {
    const target = list.find((v) => v.id === id);
    if (!target) return;
    const nextDoc: StudioDoc =
      id === activeId
        ? buildInitialDoc(liveSite, serverDraftRef.current)
        : { siteConfig: ensureHomeBlocks(applyDesignToSite(liveSite, target.design)) };
    setHistory({ past: [], present: nextDoc, future: [], isDirty: false });
    setEditingVersionId(id);
    setSelectedInstanceId(nextDoc.siteConfig.blocks?.[0]?.instanceId ?? null);
    setPublishBarOpen(false);
  }

  function handleEditVersion(id: string) {
    if (id === editingVersionId) return;
    if (isDirty) {
      setPendingLeave({ id, then: 'edit' });
      return;
    }
    openVersion(id);
  }

  function handleConfirmLeave() {
    if (!pendingLeave) return;
    const { id, then } = pendingLeave;
    setPendingLeave(null);
    if (then === 'delete') {
      void handleDeleteVersion(id, true);
      return;
    }
    openVersion(id);
    if (then === 'activate') setPendingActivate(id);
  }

  async function saveEditingVersion(): Promise<ThemeVersion | null> {
    const res = await adminSend<VersionsResponse & { version?: ThemeVersion }>(
      `/api/admin/theme/versions/${encodeURIComponent(editingVersionId)}`,
      'PATCH',
      { design: designFromSite(doc.siteConfig) },
    );
    applyVersionList(res);
    setHistory((prev) => ({ ...prev, isDirty: false }));
    return res.versions.find((v) => v.id === editingVersionId) ?? null;
  }

  async function handleSaveVersion() {
    setBusy(true);
    try {
      const saved = await saveEditingVersion();
      toast.success(t('versions.saved', { name: saved?.name ?? editingVersion?.name ?? '' }));
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function handleRequestActivate(id: string) {
    // Đang sửa dở giao diện khác thì hỏi bỏ thay đổi trước khi đổi.
    if (isDirty && id !== editingVersionId) {
      setPendingLeave({ id, then: 'activate' });
      return;
    }
    setPendingActivate(id);
  }

  async function handleActivate() {
    const id = pendingActivate;
    if (!id) return;
    setBusy(true);
    try {
      if (isDirty && id === editingVersionId && !isEditingActive) {
        await saveEditingVersion();
      }
      const res = await adminSend<VersionsResponse & { siteConfig: SiteConfig; snapshot?: StudioSnapshot }>(
        `/api/admin/theme/versions/${encodeURIComponent(id)}`,
        'POST',
      );
      const nextSnapshots = withNewSnapshot(res.snapshot);
      setSnapshots(nextSnapshots);
      setHasServerDraft(false);
      serverDraftRef.current = null;
      setVersions(res.versions);
      setActiveVersionId(res.activeId);
      onWorkspaceUpdated({
        siteConfig: res.siteConfig,
        draft: null,
        snapshots: nextSnapshots,
        themeVersions: res.versions,
        activeThemeVersionId: res.activeId,
      });
      openVersion(res.activeId, res.versions, res.siteConfig, res.activeId);
      setPendingActivate(null);
      const name = res.versions.find((v) => v.id === res.activeId)?.name ?? '';
      toast.success(t('versions.activated', { name }));
      await onStateChanged();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleRenameVersion(id: string, name: string): Promise<boolean> {
    setBusy(true);
    try {
      const res = await adminSend<VersionsResponse>(`/api/admin/theme/versions/${encodeURIComponent(id)}`, 'PATCH', {
        name,
      });
      applyVersionList(res);
      const renamed = res.versions.find((v) => v.id === id)?.name ?? name;
      toast.success(t('versions.renamed', { name: renamed }));
      return true;
    } catch (err) {
      toast.error(errorMessage(err));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function createVersion(body: Record<string, unknown>): Promise<ThemeVersion | null> {
    const res = await adminSend<VersionsResponse & { version: ThemeVersion }>('/api/admin/theme/versions', 'POST', body);
    applyVersionList(res);
    return res.version;
  }

  async function handleDuplicateVersion(id: string) {
    const source = versions.find((v) => v.id === id);
    if (!source) return;
    setBusy(true);
    try {
      const created = await createVersion({
        source: 'version',
        sourceId: id,
        name: t('versions.copyName', { name: source.name }),
      });
      if (created) toast.success(t('versions.duplicated', { name: created.name }));
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateVersion(request: CreateVersionRequest): Promise<boolean> {
    setBusy(true);
    try {
      const created = await createVersion({ ...request });
      if (!created) return false;
      toast.success(t('versions.create.created', { name: created.name }));
      return true;
    } catch (err) {
      toast.error(errorMessage(err));
      return false;
    } finally {
      setBusy(false);
    }
  }

  function handleExportVersion(id: string) {
    const version = versions.find((v) => v.id === id);
    if (!version) return;
    // Giao diện đang sửa dở thì xuất đúng thứ đang thấy trên màn hình.
    const source: ThemeVersion =
      id === editingVersionId ? { ...version, design: designFromSite(doc.siteConfig) } : version;
    const pkg = buildThemePackage(source, { createdAt: new Date().toISOString() });
    const fileName = themePackageFileName(version.name);
    downloadJson(fileName, pkg);
    toast.success(t('versions.exported', { file: fileName }));
  }

  async function handleDeleteVersion(id: string, skipDirtyCheck = false) {
    if (versionOpRef.current) return;
    if (!skipDirtyCheck && id === editingVersionId && isDirty) {
      setPendingLeave({ id, then: 'delete' });
      return;
    }
    versionOpRef.current = true;
    setBusy(true);
    try {
      const res = await adminSend<VersionsResponse & { deleted: ThemeVersion }>(
        `/api/admin/theme/versions/${encodeURIComponent(id)}`,
        'DELETE',
      );
      applyVersionList(res);
      if (id === editingVersionId) openVersion(res.activeId, res.versions);
      const deleted = res.deleted;
      toast.success(t('versions.deleted', { name: deleted.name }), {
        label: t('versions.undo'),
        onAction: () => void handleUndoDelete(deleted),
      });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      versionOpRef.current = false;
      setBusy(false);
    }
  }

  async function handleUndoDelete(deleted: ThemeVersion) {
    if (versionOpRef.current) return;
    versionOpRef.current = true;
    setBusy(true);
    try {
      await createVersion({ source: 'undo', version: deleted });
      toast.success(t('versions.undone', { name: deleted.name }));
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      versionOpRef.current = false;
      setBusy(false);
    }
  }

  const activateTarget = versions.find((v) => v.id === pendingActivate);
  const leaveSource = editingVersion?.name ?? '';
  const versionOptions = versions.map((v) => ({
    value: v.id,
    label: v.id === activeVersionId ? t('versions.pickerActive', { name: v.name }) : v.name,
  }));

  const previewRouteLabel = '/';

  // True-viewport scale computation
  const targetWidth = VIEWPORT_WIDTH_PX[viewport];
  // Khung xem trước lấp đầy vùng giữa, trừ phần đệm 12px mỗi bên của vùng đó.
  const availableWidth = Math.max(240, stageBox.width - STAGE_PADDING_PX);
  const availableHeight = Math.max(240, stageBox.height - STAGE_PADDING_PX);
  const scale = availableWidth < targetWidth ? Math.max(0.25, availableWidth / targetWidth) : 1;
  const zoomPercent = Math.round(scale * 100);
  const outerWidth = Math.round(targetWidth * scale);
  const innerHeight = Math.round(availableHeight / scale);

  return (
    <div
      className={cx(
        'flex min-w-0 flex-col bg-stone-100',
        isFullscreen ? 'fixed inset-0 z-50 max-lg:overflow-y-auto' : 'lg:min-h-0 lg:flex-1',
      )}
    >
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-white px-3 py-2"
        role="toolbar" aria-label={t('toolbar.aria')}>
        <div className="flex flex-wrap items-center gap-2">
          <StudioSegmented label={t('toolbar.viewport')}>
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
          </StudioSegmented>
          <StudioSegmented>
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
          </StudioSegmented>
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

        <div className="flex flex-wrap items-center gap-2">
          {versions.length > 1 && (
            <Select
              className="w-auto max-w-56 min-h-8 py-1 sm:text-sm"
              aria-label={t('versions.picker')}
              options={versionOptions}
              value={editingVersionId}
              disabled={busy}
              onChange={(e) => handleEditVersion(e.target.value)}
            />
          )}
          <div className="flex items-center" aria-live="polite">
            {isDirty ? (
              <Badge tone="warning">{t('toolbar.unsaved')}</Badge>
            ) : !isEditingActive ? (
              <Badge>{t('versions.notLive')}</Badge>
            ) : hasServerDraft ? (
              <Badge tone="primary">{t('toolbar.hasDraft')}</Badge>
            ) : null}
          </div>
          {isEditingActive ? (
            <>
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
            </>
          ) : (
            <>
              <ButtonLink
                size="sm"
                variant="ghost"
                href={versionPreviewHref(editingVersionId)}
                target="_blank"
                rel="noopener"
                prefetch={false}
                icon={<ExternalLink size={16} aria-hidden="true" />}
              >
                {t('versions.preview')}
              </ButtonLink>
              <Button
                size="sm"
                icon={<Save size={16} aria-hidden="true" />}
                loading={busy && !pendingActivate}
                disabled={busy}
                onClick={() => void handleSaveVersion()}
              >
                {tCommon('actions.save')}
              </Button>
              <Button
                size="sm"
                variant="primary"
                icon={<UploadCloud size={16} aria-hidden="true" />}
                disabled={busy}
                onClick={() => handleRequestActivate(editingVersionId)}
              >
                {t('versions.use')}
              </Button>
            </>
          )}
        </div>
      </div>

      {publishBarOpen && (
        <div
          className="flex flex-wrap items-end gap-3 border-b border-emerald-200 bg-emerald-50 px-3 py-3"
          role="region" aria-label={t('toolbar.publishTitle')}>
          <div className="min-w-48 flex-1 text-sm text-stone-700">
            <strong>{t('toolbar.publishTitle')}</strong>
            <p>{t('toolbar.publishText')}</p>
          </div>
          <Field label={t('toolbar.publishName')} optional className="w-full sm:w-64">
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
          <div className="flex gap-2">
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

      <ConfirmDialog
        open={pendingLeave !== null}
        title={t('versions.leaveTitle')}
        description={t('versions.leaveText', { name: leaveSource })}
        confirmLabel={t('versions.leaveConfirm')}
        tone="danger"
        onConfirm={handleConfirmLeave}
        onCancel={() => setPendingLeave(null)}
      />

      <ConfirmDialog
        open={pendingActivate !== null}
        title={t('versions.activateTitle', { name: activateTarget?.name ?? '' })}
        description={
          <>
            {t('versions.activateText')}
            {hasServerDraft && pendingActivate !== activeVersionId ? ` ${t('versions.activateDraft')}` : ''}
            {isDirty && pendingActivate === editingVersionId ? ` ${t('versions.activateUnsaved')}` : ''}
          </>
        }
        confirmLabel={t('versions.use')}
        busy={busy}
        onConfirm={() => void handleActivate()}
        onCancel={() => setPendingActivate(null)}
      />

      {/* 3-COLUMN WORKSPACE */}
      <div className="grid min-w-0 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(15rem,18rem)_minmax(0,1fr)_minmax(17rem,21rem)] lg:grid-rows-[minmax(0,1fr)] xl:grid-cols-[minmax(16rem,20rem)_minmax(0,1fr)_minmax(19rem,24rem)]">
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
          versionsPanel={
            <ThemeVersionsPanel
              versions={versions}
              activeId={activeVersionId}
              editingId={editingVersionId}
              packages={themePackages}
              siteConfig={publishedSiteConfig}
              busy={busy}
              onEdit={handleEditVersion}
              onActivate={handleRequestActivate}
              onRename={handleRenameVersion}
              onDuplicate={(id) => void handleDuplicateVersion(id)}
              onExport={handleExportVersion}
              onDelete={(id) => void handleDeleteVersion(id)}
              onCreate={handleCreateVersion}
            />
          }
        />

        {/* CENTER COLUMN: TRUE-VIEWPORT SCALED LIVE PREVIEW IFRAME */}
        <section className="flex min-w-0 flex-col lg:min-h-0" aria-label={t('preview.aria')}>
          <div className="flex items-center justify-between gap-2 border-b border-stone-200 bg-white px-3 py-1.5 text-xs text-stone-500">
            <span className="truncate font-mono">{previewRouteLabel}</span>
            <span className="flex-none rounded-full bg-stone-100 px-2 py-0.5 tabular-nums">
              {t('preview.zoom', { width: targetWidth, percent: zoomPercent })}
            </span>
          </div>

          <div
            ref={stageRef}
            className="flex h-[70svh] min-w-0 justify-center overflow-hidden p-3 lg:h-auto lg:min-h-0 lg:flex-1"
          >
            <div
              className="flex-none overflow-hidden rounded-lg bg-white shadow-sm ring-1 ring-stone-300"
              style={{ width: `${outerWidth}px`, height: `${availableHeight}px` }}
            >
              <div
                className="origin-top-left"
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
                  className="block size-full border-0 bg-white"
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
