'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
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
  PanelBottom,
  PanelTop,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Badge, Button, Menu, cx, focusRing } from '@/components/admin/ui';
import {
  BLOCK_CATEGORIES,
  BLOCK_PALETTE_LIST,
  BLOCK_REGISTRY,
  type BlockCategory,
  type BlockRegistryEntry,
} from '@/lib/blocks/registry';
import { MAX_BLOCKS_PER_PAGE } from '@/lib/blocks/schema';
import type {
  BlockType,
  PageBlock,
  SiteConfig,
  StudioSnapshot,
  ThemeSettings,
} from '@/lib/types';
import { STUDIO_FOOTER_ID, STUDIO_HEADER_ID } from './protocol';
import { SnapshotHistoryPanel } from './SnapshotHistoryPanel';
import { ThemeDesignPanel } from './ThemeDesignPanel';
import {
  StudioColumn,
  StudioDropIndicator,
  StudioTabs,
  studioGroupTitleClass,
  studioHintClass,
  studioRowClass,
  studioStackClass,
  type StudioTab,
} from './studio-ui';

export type LeftStudioTab = 'versions' | 'blocks' | 'theme' | 'history';

interface BlockOutlinePanelProps {
  activeTab: LeftStudioTab;
  onChangeTab: (tab: LeftStudioTab) => void;
  headerLayoutLabel: string;
  footerLayoutLabel: string;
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
  onChangeTheme: (theme: ThemeSettings) => void;
  // SnapshotHistoryPanel props
  snapshots: StudioSnapshot[];
  busy: boolean;
  onRestoreSnapshot: (snapshotId: string, mode: 'draft' | 'publish') => Promise<void>;
  /** Danh sách giao diện (thẻ đầu tiên). */
  versionsPanel: ReactNode;
}

/** Tên, mô tả, kiểu hiển thị của khối nằm trong admin.blocks; khoá ghép theo loại khối. */
function useBlockNames() {
  const t = useTranslations('admin.blocks');
  const text = (key: string) => t(key as never) as string;
  return {
    name: (type: BlockType) => text(`types.${type}.name`),
    description: (type: BlockType) => text(`types.${type}.description`),
    variant: (type: BlockType, variant: string) => text(`types.${type}.variants.${variant}`),
    category: (category: BlockCategory) => text(`categories.${category}`),
  };
}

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

/** Dòng phụ dưới tên khối: tiêu đề khối nếu có, không thì tên kiểu hiển thị. */
function blockSnippet(block: PageBlock, variantName: string): string {
  const title = typeof block.props.title === 'string' ? block.props.title.trim() : '';
  if (title) return title;
  const badge = typeof block.props.badge === 'string' ? block.props.badge.trim() : '';
  return badge || variantName;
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
  const t = useTranslations('admin.studio.outline');
  const tInspector = useTranslations('admin.studio.inspector');
  const names = useBlockNames();
  const ref = useRef<HTMLButtonElement | null>(null);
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
    <button
      ref={ref}
      type="button"
      className={cx(
        'flex min-w-0 flex-col items-start gap-1 rounded-lg border border-stone-200 bg-white p-2.5 text-left transition hover:border-emerald-700 hover:bg-emerald-50/50 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-stone-200 disabled:hover:bg-white',
        focusRing,
        dragging && 'opacity-50',
      )}
      disabled={disabled}
      onClick={onClickInsert}
    >
      <span className="flex min-w-0 items-center gap-1.5 w-full">
        <span className="truncate text-sm font-medium text-stone-900">{names.name(entry.type)}</span>
        {entry.isLomBound ? <Badge tone="primary">{tInspector('lomBadge')}</Badge> : null}
      </span>
      <span className="line-clamp-2 text-xs text-stone-500">{disabled ? t('tileUsed') : names.description(entry.type)}</span>
    </button>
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
  const t = useTranslations('admin.studio.outline');
  const tAction = useTranslations('admin.studio.actions');
  const names = useBlockNames();
  const rowRef = useRef<HTMLDivElement | null>(null);
  const handleRef = useRef<HTMLButtonElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [closestEdge, setClosestEdge] = useState<Edge | null>(null);

  const meta = BLOCK_REGISTRY[block.type];
  const name = names.name(block.type);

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
      role="listitem"
      className={studioRowClass(isSelected, cx('pr-1', !block.enabled && 'bg-stone-50', dragging && 'opacity-50'))}
    >
      {closestEdge === 'top' && <StudioDropIndicator edge="top" />}

      <button
        ref={handleRef}
        type="button"
        className={cx('flex h-12 w-7 flex-none cursor-grab items-center justify-center rounded-l-lg text-stone-400 hover:text-stone-700 active:cursor-grabbing', focusRing)}
        aria-label={t('drag', { name })}
        title={t('drag', { name })}
      >
        <GripVertical size={16} aria-hidden="true" />
      </button>

      <button
        type="button"
        className={cx('flex min-w-0 flex-1 flex-col gap-0.5 rounded-md py-2 text-left', focusRing, !block.enabled && 'opacity-60')}
        aria-pressed={isSelected}
        onClick={onSelect}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate text-sm font-medium text-stone-900">{name}</span>
          {!block.enabled ? <Badge>{t('hidden')}</Badge> : null}
        </span>
        <span className="block truncate text-xs text-stone-500">{blockSnippet(block, names.variant(block.type, block.variant))}</span>
      </button>

      <div className="flex flex-none items-center">
        <Button
          size="sm"
          variant="ghost"
          iconOnly
          icon={block.enabled ? <Eye size={16} aria-hidden="true" /> : <EyeOff size={16} aria-hidden="true" />}
          onClick={onToggleEnabled}
        >
          {block.enabled ? tAction('hide') : tAction('show')}
        </Button>
        <Menu
          label={tAction('more', { name })}
          iconOnly
          size="sm"
          variant="ghost"
          items={[
            {
              key: 'up',
              label: tAction('moveUp'),
              icon: <ArrowUp size={16} aria-hidden="true" />,
              disabled: index === 0,
              onSelect: () => onMove(-1),
            },
            {
              key: 'down',
              label: tAction('moveDown'),
              icon: <ArrowDown size={16} aria-hidden="true" />,
              disabled: index === total - 1,
              onSelect: () => onMove(1),
            },
            ...(meta.allowMultiple
              ? [{ key: 'copy', label: tAction('duplicate'), icon: <Copy size={16} aria-hidden="true" />, onSelect: onDuplicate }]
              : []),
            {
              key: 'delete',
              label: tAction('remove'),
              icon: <Trash2 size={16} aria-hidden="true" />,
              danger: true,
              onSelect: onDelete,
            },
          ]}
        />
      </div>

      {closestEdge === 'bottom' && <StudioDropIndicator edge="bottom" />}
    </div>
  );
}

function EmptyOutlineDropZone() {
  const t = useTranslations('admin.studio.outline');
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
    <div ref={ref} className={cx(
        'rounded-lg border-2 border-dashed p-6 text-center text-sm',
        over ? 'border-emerald-600 bg-emerald-50 text-emerald-900' : 'border-stone-300 text-stone-500',
      )}>
      {over ? t('emptyDrop') : t('empty')}
    </div>
  );
}

export function BlockOutlinePanel({
  activeTab,
  onChangeTab,
  headerLayoutLabel,
  footerLayoutLabel,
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
  onChangeTheme,
  snapshots,
  busy,
  onRestoreSnapshot,
  versionsPanel,
}: BlockOutlinePanelProps) {
  const t = useTranslations('admin.studio.outline');
  const names = useBlockNames();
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

  const tabs: StudioTab<LeftStudioTab>[] = [
    { key: 'versions', label: t('tabVersions') },
    { key: 'blocks', label: t('tabBlocks') },
    { key: 'theme', label: t('tabTheme') },
    { key: 'history', label: t('tabHistory') },
  ];

  return (
    <StudioColumn
      side="left"
      ariaLabel={t('aria')}
      tabs={<StudioTabs tabs={tabs} active={activeTab} onChange={onChangeTab} />}
    >
        {activeTab === 'versions' && versionsPanel}

        {activeTab === 'blocks' && (
          <div className={studioStackClass}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm text-stone-600 tabular-nums">
                {t('count', { count: blocks.length, max: MAX_BLOCKS_PER_PAGE })}
              </span>
              <Button
                size="sm"
                variant={paletteOpen ? 'secondary' : 'primary'}
                icon={paletteOpen ? <X size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
                aria-expanded={paletteOpen}
                onClick={() => setPaletteOpen((v) => !v)}
                disabled={atMaxBlocks && !paletteOpen}
              >
                {paletteOpen ? t('closeLibrary') : t('add')}
              </Button>
            </div>

            {paletteOpen && (
              <div className="flex flex-col gap-3 rounded-lg bg-stone-50 p-3 ring-1 ring-stone-200">
                <p className={studioHintClass}>{t('libraryHint')}</p>

                <div className="flex flex-wrap gap-1.5">
                  {(['all', ...BLOCK_CATEGORIES] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      aria-pressed={paletteCategory === cat}
                      className={cx(
                        'rounded-full px-2.5 py-1 text-xs font-medium ring-1 transition',
                        focusRing,
                        paletteCategory === cat
                          ? 'bg-emerald-800 text-white ring-emerald-800'
                          : 'bg-white text-stone-700 ring-stone-300 hover:ring-stone-400',
                      )}
                      onClick={() => setPaletteCategory(cat)}
                    >
                      {cat === 'all' ? t('all') : names.category(cat)}
                    </button>
                  ))}
                </div>

                <div className="flex flex-col gap-4">
                  {(paletteCategory === 'all' ? BLOCK_CATEGORIES : [paletteCategory]).map((cat) => {
                    const entries = BLOCK_PALETTE_LIST.filter((e) => e.category === cat);
                    return (
                      <div key={cat} className="flex flex-col gap-2">
                        <p className={studioGroupTitleClass}>{names.category(cat)}</p>
                        <div className="grid gap-2">
                          {entries.map((entry) => {
                            const blockedBySingleton = !entry.allowMultiple && existingTypes.has(entry.type);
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

            <ChromeCard
              icon={<PanelTop size={16} aria-hidden="true" />}
              title={t('header')}
              pinned={t('pinned')}
              detail={headerLayoutLabel}
              selected={selectedInstanceId === STUDIO_HEADER_ID}
              onSelect={() => onSelectBlock(STUDIO_HEADER_ID)}
            />

            <div className="flex flex-col gap-1.5" role="list" aria-label={t('listAria')}>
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

            <ChromeCard
              icon={<PanelBottom size={16} aria-hidden="true" />}
              title={t('footer')}
              pinned={t('pinned')}
              detail={footerLayoutLabel}
              selected={selectedInstanceId === STUDIO_FOOTER_ID}
              onSelect={() => onSelectBlock(STUDIO_FOOTER_ID)}
            />
          </div>
        )}

        {activeTab === 'theme' && (
          <ThemeDesignPanel theme={siteConfig.theme} onChange={onChangeTheme} />
        )}

        {activeTab === 'history' && (
          <SnapshotHistoryPanel
            snapshots={snapshots}
            busy={busy}
            onRestoreSnapshot={onRestoreSnapshot}
          />
        )}
    </StudioColumn>
  );
}

/** Thẻ Đầu trang / Chân trang: luôn có trên mọi trang, bấm để sửa. */
function ChromeCard({
  icon,
  title,
  pinned,
  detail,
  selected,
  onSelect,
}: {
  icon: React.ReactNode;
  title: string;
  pinned: string;
  detail: string;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={studioRowClass(selected, cx('w-full gap-2 border-dashed p-2 text-left', focusRing))}
      onClick={onSelect}
    >
      <span className="flex size-8 flex-none items-center justify-center rounded-md bg-stone-100 text-stone-600">{icon}</span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate text-sm font-medium text-stone-900">{title}</span>
          <Badge>{pinned}</Badge>
        </span>
        <span className="block truncate text-xs text-stone-500">{detail}</span>
      </span>
    </button>
  );
}
