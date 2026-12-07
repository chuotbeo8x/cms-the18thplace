'use client';

import { useEffect, useRef, useState } from 'react';
import {
  draggable,
  dropTargetForElements,
  monitorForElements,
} from '@atlaskit/pragmatic-drag-and-drop/element/adapter';
import { combine } from '@atlaskit/pragmatic-drag-and-drop/utils/combine';
import {
  attachClosestEdge,
  extractClosestEdge,
  type Edge,
} from '@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  GripVertical,
  History,
  Layers,
  Palette,
  PanelBottom,
  PanelTop,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  BLOCK_CATEGORY_LABELS,
  BLOCK_PALETTE_LIST,
  BLOCK_REGISTRY,
  type BlockCategory,
  type BlockRegistryEntry,
} from '@/lib/blocks/registry';
import { MAX_BLOCKS_PER_PAGE } from '@/lib/blocks/schema';
import type {
  BlockType,
  LocationThemeOverride,
  PageBlock,
  SavedThemePreset,
  SiteConfig,
  StudioSnapshot,
  ThemeId,
  ThemeOverrides,
} from '@/lib/types';
import { STUDIO_FOOTER_ID, STUDIO_HEADER_ID, type StudioScope } from './protocol';
import { SnapshotHistoryPanel } from './SnapshotHistoryPanel';
import { ThemeDesignPanel } from './ThemeDesignPanel';

export type LeftStudioTab = 'blocks' | 'theme' | 'history';

interface BlockOutlinePanelProps {
  activeTab: LeftStudioTab;
  onChangeTab: (tab: LeftStudioTab) => void;
  scope: StudioScope;
  scopeLocationName?: string;
  hasCustomLocationBlocks: boolean;
  onToggleCustomLocationBlocks: (enable: boolean) => void;
  headerLayoutLabel: string;
  footerLayoutLabel: string;
  hasCustomLocationHeader: boolean;
  hasCustomLocationFooter: boolean;
  blocks: PageBlock[];
  selectedInstanceId: string | null;
  onSelectBlock: (instanceId: string) => void;
  onInsertBlock: (type: BlockType, insertIndex?: number) => void;
  onReorderBlocks: (fromIndex: number, toIndex: number) => void;
  onMoveBlock: (instanceId: string, delta: -1 | 1) => void;
  onToggleBlockEnabled: (instanceId: string) => void;
  onDuplicateBlock: (instanceId: string) => void;
  onDeleteBlock: (instanceId: string) => void;
  // ThemeDesignPanel props
  siteConfig: SiteConfig;
  locationThemes: Record<string, LocationThemeOverride>;
  savedThemes: SavedThemePreset[];
  savingPresets: boolean;
  onChangeGlobalTheme: (themeId: ThemeId, customTheme: ThemeOverrides) => void;
  onChangeLocationTheme: (
    locationCode: string,
    override: LocationThemeOverride | null,
  ) => void;
  onSavePresets: (nextPresets: SavedThemePreset[]) => Promise<void>;
  // SnapshotHistoryPanel props
  snapshots: StudioSnapshot[];
  busy: boolean;
  onRestoreSnapshot: (snapshotId: string, mode: 'draft' | 'publish') => Promise<void>;
  onNotice: (notice: { tone: 'ok' | 'err'; text: string }) => void;
}

const CATEGORY_ORDER: BlockCategory[] = ['lom', 'content', 'media', 'conversion', 'layout'];

function computeReorderIndex(
  fromIndex: number,
  targetIndex: number,
  edge: Edge | null,
): number {
  if (edge === null) return targetIndex;
  let destination = edge === 'top' ? targetIndex : targetIndex + 1;
  if (fromIndex < destination) {
    destination -= 1;
  }
  return destination;
}

function blockSnippet(block: PageBlock): string {
  const title = typeof block.props.title === 'string' ? block.props.title.trim() : '';
  if (title) return title;
  const badge = typeof block.props.badge === 'string' ? block.props.badge.trim() : '';
  if (badge) return badge;
  const meta = BLOCK_REGISTRY[block.type];
  const variant = meta?.variants.find((v) => v.id === block.variant);
  return variant?.label ?? block.variant;
}

function PaletteBlockTile({
  entry,
  disabled,
  onClickInsert,
}: {
  entry: BlockRegistryEntry;
  disabled: boolean;
  onClickInsert: () => void;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || disabled) return;
    return draggable({
      element: el,
      getInitialData: () => ({
        kind: 'palette-block',
        blockType: entry.type,
      }),
      onDragStart: () => setDragging(true),
      onDrop: () => setDragging(false),
    });
  }, [entry.type, disabled]);

  return (
    <div
      ref={ref}
      className={`studio-palette-tile${dragging ? ' is-dragging' : ''}${disabled ? ' is-disabled' : ''}`}
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled}
      onClick={() => {
        if (!disabled) onClickInsert();
      }}
      onKeyDown={(e) => {
        if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onClickInsert();
        }
      }}
      title={disabled ? 'Khối này đã có trên trang (chỉ cho phép 1 khối)' : `Bấm hoặc kéo "${entry.label}" vào danh sách khối`}
    >
      <div className="studio-palette-tile-head">
        <span className="studio-palette-tile-title">{entry.label}</span>
        {entry.isLomBound && <span className="studio-lom-badge">LOM</span>}
      </div>
      <div className="studio-palette-tile-desc">{entry.description}</div>
    </div>
  );
}

function OutlineBlockRow({
  block,
  index,
  total,
  isSelected,
  onSelect,
  onMove,
  onToggleEnabled,
  onDuplicate,
  onDelete,
}: {
  block: PageBlock;
  index: number;
  total: number;
  isSelected: boolean;
  onSelect: () => void;
  onMove: (delta: -1 | 1) => void;
  onToggleEnabled: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const rowRef = useRef<HTMLDivElement | null>(null);
  const handleRef = useRef<HTMLButtonElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [closestEdge, setClosestEdge] = useState<Edge | null>(null);

  const meta = BLOCK_REGISTRY[block.type];

  useEffect(() => {
    const el = rowRef.current;
    const handle = handleRef.current;
    if (!el) return;

    return combine(
      draggable({
        element: el,
        dragHandle: handle ?? undefined,
        getInitialData: () => ({
          kind: 'outline-block',
          instanceId: block.instanceId,
          index,
        }),
        onDragStart: () => setDragging(true),
        onDrop: () => setDragging(false),
      }),
      dropTargetForElements({
        element: el,
        canDrop: ({ source }) => {
          if (source.data.kind === 'outline-block') {
            return source.data.instanceId !== block.instanceId;
          }
          return source.data.kind === 'palette-block';
        },
        getData: ({ input, element }) =>
          attachClosestEdge(
            {
              kind: 'outline-target',
              instanceId: block.instanceId,
              index,
            },
            {
              element,
              input,
              allowedEdges: ['top', 'bottom'],
            },
          ),
        onDragEnter: ({ self }) => setClosestEdge(extractClosestEdge(self.data)),
        onDrag: ({ self }) => setClosestEdge(extractClosestEdge(self.data)),
        onDragLeave: () => setClosestEdge(null),
        onDrop: () => setClosestEdge(null),
      }),
    );
  }, [block.instanceId, index]);

  return (
    <div
      ref={rowRef}
      className={`studio-outline-row${isSelected ? ' is-selected' : ''}${!block.enabled ? ' is-disabled' : ''}${dragging ? ' is-dragging' : ''}`}
      onClick={onSelect}
    >
      {closestEdge === 'top' && <div className="studio-drop-indicator is-top" aria-hidden="true" />}

      <button
        ref={handleRef}
        type="button"
        className="studio-drag-handle"
        aria-label={`Kéo thả sắp xếp khối ${meta?.label ?? block.type}`}
        onClick={(e) => e.stopPropagation()}
      >
        <GripVertical size={14} aria-hidden="true" />
      </button>

      <div className="studio-outline-info">
        <div className="studio-outline-name-row">
          <span className="studio-outline-name">{meta?.label ?? block.type}</span>
          {meta?.isLomBound && <span className="studio-lom-badge">LOM</span>}
          {!block.enabled && <span className="studio-hidden-tag">Ẩn</span>}
        </div>
        <div className="studio-outline-snippet">{blockSnippet(block)}</div>
      </div>

      <div className="studio-outline-actions" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="studio-icon-btn"
          title={block.enabled ? 'Ẩn khối' : 'Hiện khối'}
          aria-label={block.enabled ? `Ẩn khối ${meta?.label}` : `Hiện khối ${meta?.label}`}
          onClick={onToggleEnabled}
        >
          {block.enabled ? <Eye size={13} /> : <EyeOff size={13} />}
        </button>
        <button
          type="button"
          className="studio-icon-btn"
          title="Di chuyển lên"
          aria-label={`Đưa khối ${meta?.label} lên`}
          disabled={index === 0}
          onClick={() => onMove(-1)}
        >
          <ArrowUp size={13} />
        </button>
        <button
          type="button"
          className="studio-icon-btn"
          title="Di chuyển xuống"
          aria-label={`Đưa khối ${meta?.label} xuống`}
          disabled={index === total - 1}
          onClick={() => onMove(1)}
        >
          <ArrowDown size={13} />
        </button>
        {meta?.allowMultiple !== false && (
          <button
            type="button"
            className="studio-icon-btn"
            title="Nhân bản khối"
            aria-label={`Nhân bản khối ${meta?.label}`}
            onClick={onDuplicate}
          >
            <Copy size={13} />
          </button>
        )}
        <button
          type="button"
          className="studio-icon-btn is-danger"
          title="Xóa khối"
          aria-label={`Xóa khối ${meta?.label}`}
          onClick={onDelete}
        >
          <Trash2 size={13} />
        </button>
      </div>

      {closestEdge === 'bottom' && (
        <div className="studio-drop-indicator is-bottom" aria-hidden="true" />
      )}
    </div>
  );
}

function EmptyOutlineDropZone() {
  const ref = useRef<HTMLDivElement | null>(null);
  const [over, setOver] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    return dropTargetForElements({
      element: el,
      canDrop: ({ source }) => source.data.kind === 'palette-block',
      getData: () => ({ kind: 'outline-empty-target' }),
      onDragEnter: () => setOver(true),
      onDragLeave: () => setOver(false),
      onDrop: () => setOver(false),
    });
  }, []);

  return (
    <div ref={ref} className={`studio-empty-dropzone${over ? ' is-drag-over' : ''}`}>
      {over
        ? 'Thả khối vào đây để thêm làm khối đầu tiên'
        : 'Chưa có khối nào. Bấm "+ Thêm khối" hoặc kéo thả khối từ Thư viện vào đây.'}
    </div>
  );
}

export function BlockOutlinePanel({
  activeTab,
  onChangeTab,
  scope,
  scopeLocationName,
  hasCustomLocationBlocks,
  onToggleCustomLocationBlocks,
  headerLayoutLabel,
  footerLayoutLabel,
  hasCustomLocationHeader,
  hasCustomLocationFooter,
  blocks,
  selectedInstanceId,
  onSelectBlock,
  onInsertBlock,
  onReorderBlocks,
  onMoveBlock,
  onToggleBlockEnabled,
  onDuplicateBlock,
  onDeleteBlock,
  siteConfig,
  locationThemes,
  savedThemes,
  savingPresets,
  onChangeGlobalTheme,
  onChangeLocationTheme,
  onSavePresets,
  snapshots,
  busy,
  onRestoreSnapshot,
  onNotice,
}: BlockOutlinePanelProps) {
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteCategory, setPaletteCategory] = useState<BlockCategory | 'all'>('all');

  useEffect(() => {
    if (activeTab !== 'blocks') return;
    return monitorForElements({
      onDrop: ({ source, location }) => {
        const target = location.current.dropTargets[0];
        if (!target) return;
        const targetData = target.data;

        if (
          targetData.kind === 'outline-empty-target' &&
          source.data.kind === 'palette-block' &&
          typeof source.data.blockType === 'string'
        ) {
          onInsertBlock(source.data.blockType as BlockType, 0);
          return;
        }

        if (targetData.kind !== 'outline-target' || typeof targetData.index !== 'number') {
          return;
        }
        const edge = extractClosestEdge(targetData);

        if (source.data.kind === 'outline-block' && typeof source.data.index === 'number') {
          const fromIndex = source.data.index;
          const toIndex = computeReorderIndex(fromIndex, targetData.index, edge);
          if (fromIndex !== toIndex) {
            onReorderBlocks(fromIndex, toIndex);
          }
          return;
        }

        if (source.data.kind === 'palette-block' && typeof source.data.blockType === 'string') {
          const insertIndex = edge === 'top' ? targetData.index : targetData.index + 1;
          onInsertBlock(source.data.blockType as BlockType, insertIndex);
        }
      },
    });
  }, [activeTab, onReorderBlocks, onInsertBlock]);

  const existingTypes = new Set(blocks.map((b) => b.type));
  const atMaxBlocks = blocks.length >= MAX_BLOCKS_PER_PAGE;

  function handlePaletteClickInsert(type: BlockType) {
    const selectedIdx = selectedInstanceId
      ? blocks.findIndex((b) => b.instanceId === selectedInstanceId)
      : -1;
    const insertIndex = selectedIdx >= 0 ? selectedIdx + 1 : blocks.length;
    onInsertBlock(type, insertIndex);
  }

  return (
    <aside className="studio-col studio-col-left" aria-label="Bảng điều khiển khối & giao diện">
      <div className="studio-subtabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'blocks'}
          className={`studio-subtab${activeTab === 'blocks' ? ' is-active' : ''}`}
          onClick={() => onChangeTab('blocks')}
        >
          <Layers size={14} aria-hidden="true" />
          <span>Khối trang</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'theme'}
          className={`studio-subtab${activeTab === 'theme' ? ' is-active' : ''}`}
          onClick={() => onChangeTab('theme')}
        >
          <Palette size={14} aria-hidden="true" />
          <span>Custom Theme</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'history'}
          className={`studio-subtab${activeTab === 'history' ? ' is-active' : ''}`}
          onClick={() => onChangeTab('history')}
        >
          <History size={14} aria-hidden="true" />
          <span>Lịch sử ({snapshots.length})</span>
        </button>
      </div>

      <div className="studio-col-scroll">
        {activeTab === 'blocks' && (
          <div className="studio-stack">
            {scope !== 'home' && (
              <div className="studio-scope-banner">
                <div>
                  <strong>Bố cục cơ sở {scope}</strong>
                  <div style={{ fontSize: '0.75rem', color: '#4b5563' }}>
                    {hasCustomLocationBlocks
                      ? 'Đang dùng bố cục khối tùy chỉnh riêng.'
                      : 'Đang dùng bố cục mặc định tự sinh cho cơ sở.'}
                  </div>
                </div>
                <button
                  type="button"
                  className="studio-btn-xs"
                  onClick={() => onToggleCustomLocationBlocks(!hasCustomLocationBlocks)}
                >
                  {hasCustomLocationBlocks ? 'Về mặc định cơ sở' : 'Tùy biến bố cục riêng'}
                </button>
              </div>
            )}

            <div className="studio-outline-head">
              <span className="studio-outline-count tabular-nums">
                {blocks.length} / {MAX_BLOCKS_PER_PAGE} khối
              </span>
              <button
                type="button"
                className={`studio-btn-sm${paletteOpen ? '' : ' is-primary'}`}
                onClick={() => setPaletteOpen((v) => !v)}
                disabled={atMaxBlocks && !paletteOpen}
              >
                {paletteOpen ? (
                  <>
                    <X size={13} aria-hidden="true" />
                    <span>Đóng thư viện</span>
                  </>
                ) : (
                  <>
                    <Plus size={13} aria-hidden="true" />
                    <span>Thêm khối</span>
                  </>
                )}
              </button>
            </div>

            {paletteOpen && (
              <div className="studio-palette-drawer">
                <div className="studio-palette-hint">
                  Bấm để chèn ngay sau khối đang chọn, hoặc <strong>kéo thả trực tiếp</strong> vào vị trí giữa 2 khối bên dưới.
                </div>

                <div className="studio-palette-cats">
                  <button
                    type="button"
                    className={`studio-cat-pill${paletteCategory === 'all' ? ' is-active' : ''}`}
                    onClick={() => setPaletteCategory('all')}
                  >
                    Tất cả (16)
                  </button>
                  {CATEGORY_ORDER.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className={`studio-cat-pill${paletteCategory === cat ? ' is-active' : ''}`}
                      onClick={() => setPaletteCategory(cat)}
                    >
                      {BLOCK_CATEGORY_LABELS[cat]}
                    </button>
                  ))}
                </div>

                <div className="studio-palette-groups">
                  {(paletteCategory === 'all' ? CATEGORY_ORDER : [paletteCategory]).map((cat) => {
                    const entries = BLOCK_PALETTE_LIST.filter((e) => e.category === cat);
                    return (
                      <div key={cat} className="studio-palette-group">
                        <div className="studio-palette-group-label">
                          {BLOCK_CATEGORY_LABELS[cat]}
                        </div>
                        <div className="studio-palette-grid">
                          {entries.map((entry) => {
                            const blockedBySingleton =
                              !entry.allowMultiple && existingTypes.has(entry.type);
                            return (
                              <PaletteBlockTile
                                key={entry.type}
                                entry={entry}
                                disabled={atMaxBlocks || blockedBySingleton}
                                onClickInsert={() => handlePaletteClickInsert(entry.type)}
                              />
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Pinned Header Card */}
            <button
              type="button"
              className={`studio-chrome-outline-card${selectedInstanceId === STUDIO_HEADER_ID ? ' is-selected' : ''}`}
              onClick={() => onSelectBlock(STUDIO_HEADER_ID)}
            >
              <span className="studio-chrome-outline-icon" aria-hidden="true">
                <PanelTop size={14} />
              </span>
              <span className="studio-outline-info" style={{ textAlign: 'left' }}>
                <span className="studio-outline-name-row">
                  <span className="studio-outline-name">Đầu trang (Header)</span>
                  <span className="studio-chrome-pin-tag">Cố định</span>
                  {scope !== 'home' && hasCustomLocationHeader && (
                    <span className="studio-lom-badge">Riêng</span>
                  )}
                </span>
                <span className="studio-outline-snippet" style={{ display: 'block' }}>
                  {headerLayoutLabel}
                </span>
              </span>
            </button>

            <div className="studio-outline-list" role="list" aria-label="Danh sách khối trên trang">
              {blocks.map((block, idx) => (
                <OutlineBlockRow
                  key={block.instanceId}
                  block={block}
                  index={idx}
                  total={blocks.length}
                  isSelected={selectedInstanceId === block.instanceId}
                  onSelect={() => onSelectBlock(block.instanceId)}
                  onMove={(delta) => onMoveBlock(block.instanceId, delta)}
                  onToggleEnabled={() => onToggleBlockEnabled(block.instanceId)}
                  onDuplicate={() => onDuplicateBlock(block.instanceId)}
                  onDelete={() => onDeleteBlock(block.instanceId)}
                />
              ))}
              {blocks.length === 0 && <EmptyOutlineDropZone />}
            </div>

            {/* Pinned Footer Card */}
            <button
              type="button"
              className={`studio-chrome-outline-card${selectedInstanceId === STUDIO_FOOTER_ID ? ' is-selected' : ''}`}
              onClick={() => onSelectBlock(STUDIO_FOOTER_ID)}
            >
              <span className="studio-chrome-outline-icon" aria-hidden="true">
                <PanelBottom size={14} />
              </span>
              <span className="studio-outline-info" style={{ textAlign: 'left' }}>
                <span className="studio-outline-name-row">
                  <span className="studio-outline-name">Chân trang (Footer)</span>
                  <span className="studio-chrome-pin-tag">Cố định</span>
                  {scope !== 'home' && hasCustomLocationFooter && (
                    <span className="studio-lom-badge">Riêng</span>
                  )}
                </span>
                <span className="studio-outline-snippet" style={{ display: 'block' }}>
                  {footerLayoutLabel}
                </span>
              </span>
            </button>
          </div>
        )}

        {activeTab === 'theme' && (
          <ThemeDesignPanel
            siteConfig={siteConfig}
            locationThemes={locationThemes}
            scope={scope}
            scopeLocationName={scopeLocationName}
            savedThemes={savedThemes}
            savingPresets={savingPresets}
            onChangeGlobalTheme={onChangeGlobalTheme}
            onChangeLocationTheme={onChangeLocationTheme}
            onSavePresets={onSavePresets}
            onNotice={onNotice}
          />
        )}

        {activeTab === 'history' && (
          <SnapshotHistoryPanel
            snapshots={snapshots}
            busy={busy}
            onRestoreSnapshot={onRestoreSnapshot}
          />
        )}
      </div>
    </aside>
  );
}
