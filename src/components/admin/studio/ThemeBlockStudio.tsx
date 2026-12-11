'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ExternalLink,
  Maximize2,
  Minimize2,
  Monitor,
  Redo2,
  RotateCcw,
  Save,
  Smartphone,
  Tablet,
  Undo2,
  UploadCloud,
} from 'lucide-react';
import { BLOCK_REGISTRY, createBlockInstance } from '@/lib/blocks/registry';
import {
  blocksToLegacySections,
  buildDefaultHomeBlocks,
  MAX_BLOCKS_PER_PAGE,
  sanitizePageBlocks,
} from '@/lib/blocks/schema';
import {
  FOOTER_LAYOUT_OPTIONS,
  HEADER_LAYOUT_OPTIONS,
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
  onNotice: (notice: { tone: 'ok' | 'err'; text: string } | null) => void;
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
  onNotice,
}: ThemeBlockStudioProps) {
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
        onNotice({
          tone: 'err',
          text: `Mỗi trang chỉ hỗ trợ tối đa ${MAX_BLOCKS_PER_PAGE} khối để giữ tốc độ tải nhanh.`,
        });
        return;
      }

      if (!meta.allowMultiple) {
        const existing = activeBlocks.find((b) => b.type === type);
        if (existing) {
          setSelectedInstanceId(existing.instanceId);
          onNotice({
            tone: 'err',
            text: `Khối "${meta.label}" đã tồn tại trên trang này. Đã chọn sẵn khối hiện có.`,
          });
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
    [activeBlocks, doc.siteConfig, onNotice, setActiveBlocks],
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
        onNotice({ tone: 'err', text: `Khối "${meta.label}" không hỗ trợ nhân bản nhiều lần.` });
        return;
      }
      if (activeBlocks.length >= MAX_BLOCKS_PER_PAGE) {
        onNotice({ tone: 'err', text: `Đã đạt tối đa ${MAX_BLOCKS_PER_PAGE} khối trên trang.` });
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
    [activeBlocks, onNotice, setActiveBlocks],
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

  async function handleSaveDraft() {
    setBusy(true);
    onNotice(null);
    try {
      const res = await fetch('/api/admin/theme', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'draft',
          siteConfig: {
            ...doc.siteConfig,
            headerConfig: doc.siteConfig.headerConfig ?? null,
            footerConfig: doc.siteConfig.footerConfig ?? null,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        onNotice({ tone: 'err', text: json.message || 'Không lưu được bản nháp.' });
      } else {
        setHasServerDraft(true);
        setHistory((prev) => ({ ...prev, isDirty: false }));
        onWorkspaceUpdated({ draft: json.draft as StudioDraftPayload });
        onNotice({
          tone: 'ok',
          text: 'Đã lưu bản nháp Studio. Website công khai chưa thay đổi cho tới khi bạn bấm Xuất bản.',
        });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDiscardDraft() {
    setBusy(true);
    onNotice(null);
    try {
      const res = await fetch('/api/admin/theme', { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok) {
        onNotice({ tone: 'err', text: json.message || 'Không hủy được bản nháp.' });
      } else {
        const cleanDoc = buildInitialDoc(publishedSiteConfig, null);
        setHistory({
          past: [],
          present: cleanDoc,
          future: [],
          isDirty: false,
        });
        setHasServerDraft(false);
        setSelectedInstanceId(cleanDoc.siteConfig.blocks?.[0]?.instanceId ?? null);
        onWorkspaceUpdated({ draft: null });
        onNotice({ tone: 'ok', text: 'Đã hủy bản nháp và khôi phục về cấu hình đang xuất bản.' });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handlePublish() {
    setBusy(true);
    onNotice(null);
    try {
      const res = await fetch('/api/admin/theme', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'publish',
          siteConfig: {
            ...doc.siteConfig,
            headerConfig: doc.siteConfig.headerConfig ?? null,
            footerConfig: doc.siteConfig.footerConfig ?? null,
          },
          snapshotLabel: snapshotLabel.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        onNotice({ tone: 'err', text: json.message || 'Không xuất bản được giao diện.' });
      } else {
        const nextSnapshots = json.snapshot
          ? [json.snapshot as StudioSnapshot, ...snapshots].slice(0, 10)
          : snapshots;
        setHasServerDraft(false);
        setHistory((prev) => ({ ...prev, isDirty: false }));
        setPublishBarOpen(false);
        setSnapshotLabel('');
        setSnapshots(nextSnapshots);
        onWorkspaceUpdated({
          siteConfig: json.siteConfig as SiteConfig,
          draft: null,
          snapshots: nextSnapshots,
        });
        onNotice({ tone: 'ok', text: 'Đã xuất bản giao diện & bố cục mới lên website công khai!' });
        await onStateChanged();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleRestoreSnapshot(snapshotId: string, mode: 'draft' | 'publish') {
    setBusy(true);
    onNotice(null);
    try {
      const res = await fetch('/api/admin/theme/snapshots', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ snapshotId, mode }),
      });
      const json = await res.json();
      if (!res.ok) {
        onNotice({ tone: 'err', text: json.message || 'Không khôi phục được bản lưu.' });
        return;
      }

      const restoredDoc: StudioDoc = {
        siteConfig: ensureHomeBlocks(json.siteConfig as SiteConfig),
      };
      setHistory((prev) => ({
        past: [...prev.past.slice(-(MAX_UNDO_STEPS - 1)), prev.present],
        present: restoredDoc,
        future: [],
        isDirty: false,
      }));

      if (mode === 'publish') {
        const nextSnapshots = json.snapshot
          ? [json.snapshot as StudioSnapshot, ...snapshots].slice(0, 10)
          : snapshots;
        setHasServerDraft(false);
        setSnapshots(nextSnapshots);
        onWorkspaceUpdated({
          siteConfig: json.siteConfig as SiteConfig,
          draft: null,
          snapshots: nextSnapshots,
        });
        onNotice({ tone: 'ok', text: 'Đã khôi phục và xuất bản ngay ra website!' });
        await onStateChanged();
      } else {
        setHasServerDraft(true);
        onWorkspaceUpdated({ draft: json.draft as StudioDraftPayload });
        onNotice({
          tone: 'ok',
          text: 'Đã khôi phục bản lưu vào bản nháp Studio. Kiểm tra xong hãy bấm Xuất bản.',
        });
      }
    } finally {
      setBusy(false);
    }
  }

  const draftPreviewHref = '/?preview=draft';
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
      {/* TOP TOOLBAR */}
      <div className="studio-toolbar">
        <div className="studio-toolbar-left">
          {hasServerDraft && (
            <span className="studio-status-pill is-draft">Đang có bản nháp</span>
          )}
          {isDirty && (
            <span className="studio-status-pill is-dirty">Chưa lưu thay đổi</span>
          )}
        </div>

        <div className="studio-toolbar-center">
          <div className="studio-segmented" role="group" aria-label="Khung thiết bị xem trước">
            <button
              type="button"
              className={`studio-seg-btn${viewport === 'desktop' ? ' is-active' : ''}`}
              onClick={() => setViewport('desktop')}
              title="Máy tính (1280px)"
              aria-label="Xem trước máy tính 1280px"
            >
              <Monitor size={14} aria-hidden="true" />
              <span>1280</span>
            </button>
            <button
              type="button"
              className={`studio-seg-btn${viewport === 'tablet' ? ' is-active' : ''}`}
              onClick={() => setViewport('tablet')}
              title="Máy tính bảng (768px)"
              aria-label="Xem trước máy tính bảng 768px"
            >
              <Tablet size={14} aria-hidden="true" />
              <span>768</span>
            </button>
            <button
              type="button"
              className={`studio-seg-btn${viewport === 'mobile' ? ' is-active' : ''}`}
              onClick={() => setViewport('mobile')}
              title="Di động (390px)"
              aria-label="Xem trước di động 390px"
            >
              <Smartphone size={14} aria-hidden="true" />
              <span>390</span>
            </button>
          </div>

          <div className="studio-segmented" role="group" aria-label="Hoàn tác / Làm lại">
            <button
              type="button"
              className="studio-seg-btn"
              disabled={history.past.length === 0}
              onClick={handleUndo}
              title="Hoàn tác (Ctrl/Cmd+Z)"
              aria-label="Hoàn tác"
            >
              <Undo2 size={14} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="studio-seg-btn"
              disabled={history.future.length === 0}
              onClick={handleRedo}
              title="Làm lại (Ctrl/Cmd+Shift+Z)"
              aria-label="Làm lại"
            >
              <Redo2 size={14} aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            className="studio-btn-sm"
            onClick={() => setIsFullscreen((v) => !v)}
            title={isFullscreen ? 'Thu gọn khỏi toàn màn hình' : 'Mở toàn màn hình Studio'}
          >
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>

        <div className="studio-toolbar-right">
          {hasServerDraft && (
            <>
              <a
                href={draftPreviewHref}
                target="_blank"
                rel="noopener noreferrer"
                className="studio-btn-sm"
                title="Mở bản nháp trong tab mới"
              >
                <ExternalLink size={13} aria-hidden="true" />
                <span>Xem nháp</span>
              </a>
              <button
                type="button"
                className="studio-btn-sm is-danger-outline"
                disabled={busy}
                onClick={() => void handleDiscardDraft()}
              >
                <RotateCcw size={13} aria-hidden="true" />
                <span>Hủy nháp</span>
              </button>
            </>
          )}

          <button
            type="button"
            className="studio-btn-sm"
            disabled={busy}
            onClick={() => void handleSaveDraft()}
          >
            <Save size={13} aria-hidden="true" />
            <span>{busy ? 'Đang xử lý...' : 'Lưu nháp'}</span>
          </button>

          <button
            type="button"
            className="studio-btn-sm is-primary"
            disabled={busy}
            onClick={() => setPublishBarOpen((v) => !v)}
          >
            <UploadCloud size={13} aria-hidden="true" />
            <span>Xuất bản ra website</span>
          </button>
        </div>
      </div>

      {publishBarOpen && (
        <div className="studio-publish-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap', flex: 1 }}>
            <strong style={{ fontSize: '0.84rem' }}>Xác nhận xuất bản ra website công khai:</strong>
            <input
              type="text"
              className="studio-input-sm"
              style={{ maxWidth: '320px' }}
              placeholder="Nhãn bản lưu (tùy chọn, vd: Giao diện mùa hè 2026)"
              value={snapshotLabel}
              onChange={(e) => setSnapshotLabel(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              type="button"
              className="studio-btn-sm"
              disabled={busy}
              onClick={() => setPublishBarOpen(false)}
            >
              Hủy
            </button>
            <button
              type="button"
              className="studio-btn-sm is-primary"
              disabled={busy}
              onClick={() => void handlePublish()}
            >
              <UploadCloud size={13} aria-hidden="true" />
              <span>{busy ? 'Đang xuất bản...' : 'Xuất bản ngay'}</span>
            </button>
          </div>
        </div>
      )}

      {/* 3-COLUMN WORKSPACE */}
      <div className="studio-workspace">
        {/* LEFT COLUMN */}
        <BlockOutlinePanel
          activeTab={leftTab}
          onChangeTab={setLeftTab}
          headerLayoutLabel={
            HEADER_LAYOUT_OPTIONS.find((o) => o.id === effectiveHeaderConfig.layout)?.label ??
            effectiveHeaderConfig.layout
          }
          footerLayoutLabel={
            FOOTER_LAYOUT_OPTIONS.find((o) => o.id === effectiveFooterConfig.layout)?.label ??
            effectiveFooterConfig.layout
          }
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
        <section className="studio-col studio-col-center" aria-label="Khung xem trước trực tiếp">
          <div className="studio-preview-bar">
            <span className="studio-preview-url">{previewRouteLabel}</span>
            <span className="studio-preview-zoom-pill tabular-nums">
              {targetWidth}px · {zoomPercent}%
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
                  title="Xem trước trực tiếp giao diện website"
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
            onNotice={onNotice}
          />
        ) : selectedInstanceId === STUDIO_FOOTER_ID ? (
          <FooterInspectorPanel
            footerConfig={effectiveFooterConfig}
            onChangeFooterConfig={handleChangeFooterConfig}
            onResetDefault={handleResetFooterDefault}
            onNotice={onNotice}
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
            onNotice={onNotice}
          />
        )}
      </div>
    </div>
  );
}
