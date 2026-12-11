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
import { ArrowDown, ArrowUp, GripVertical, Plus, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button, moveItem } from '@/components/admin/ui';
import { MAX_NESTED_ITEMS } from '@/lib/blocks/schema';

interface SortableNestedListProps<T extends { id: string }> {
  listKey: string;
  /** Nhãn của cả danh sách, ví dụ "Các câu hỏi". */
  label?: string;
  /** Số mục tối đa; mặc định theo giới hạn chung của khối. */
  max?: number;
  items: T[];
  addLabel: string;
  onAdd: () => void;
  onReorder: (nextItems: T[]) => void;
  onDelete: (index: number) => void;
  renderFields: (item: T, index: number) => React.ReactNode;
}

function SortableItemCard<T extends { id: string }>({
  listKey,
  item,
  index,
  total,
  onMove,
  onDelete,
  children,
}: {
  listKey: string;
  item: T;
  index: number;
  total: number;
  onMove: (delta: -1 | 1) => void;
  onDelete: () => void;
  children: React.ReactNode;
}) {
  const t = useTranslations('admin.blocks.list');
  const position = index + 1;
  const cardRef = useRef<HTMLDivElement | null>(null);
  const handleRef = useRef<HTMLButtonElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [edge, setEdge] = useState<Edge | null>(null);

  useEffect(() => {
    const el = cardRef.current;
    const handle = handleRef.current;
    if (!el) return;

    return combine(
      draggable({
        element: el,
        dragHandle: handle ?? undefined,
        getInitialData: () => ({
          kind: 'nested-item',
          listKey,
          itemId: item.id,
          index,
        }),
        onDragStart: () => setDragging(true),
        onDrop: () => setDragging(false),
      }),
      dropTargetForElements({
        element: el,
        canDrop: ({ source }) =>
          source.data.kind === 'nested-item' && source.data.listKey === listKey,
        getData: ({ input, element }) =>
          attachClosestEdge(
            {
              kind: 'nested-target',
              listKey,
              itemId: item.id,
              index,
            },
            {
              element,
              input,
              allowedEdges: ['top', 'bottom'],
            },
          ),
        onDragEnter: ({ self }) => setEdge(extractClosestEdge(self.data)),
        onDrag: ({ self }) => setEdge(extractClosestEdge(self.data)),
        onDragLeave: () => setEdge(null),
        onDrop: () => setEdge(null),
      }),
    );
  }, [listKey, item.id, index]);

  return (
    <div
      ref={cardRef}
      className={`studio-nested-item${dragging ? ' is-dragging' : ''}`}
    >
      {edge === 'top' && <div className="studio-drop-indicator is-top" aria-hidden="true" />}

      <div className="studio-nested-item-head">
        <div className="studio-nested-item-title">
          <button
            ref={handleRef}
            type="button"
            className="studio-drag-handle"
            aria-label={t('drag', { position })}
            title={t('drag', { position })}
          >
            <GripVertical size={16} aria-hidden="true" />
          </button>
          <span className="studio-nested-idx">{t('item', { position })}</span>
        </div>

        <div className="studio-nested-item-actions">
          <Button
            size="sm"
            variant="ghost"
            iconOnly
            icon={<ArrowUp size={16} aria-hidden="true" />}
            disabled={index === 0}
            onClick={() => onMove(-1)}
          >
            {t('moveUp', { position })}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            iconOnly
            icon={<ArrowDown size={16} aria-hidden="true" />}
            disabled={index === total - 1}
            onClick={() => onMove(1)}
          >
            {t('moveDown', { position })}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            iconOnly
            icon={<Trash2 size={16} aria-hidden="true" />}
            onClick={onDelete}
          >
            {t('remove', { position })}
          </Button>
        </div>
      </div>

      <div className="studio-nested-item-body">{children}</div>

      {edge === 'bottom' && <div className="studio-drop-indicator is-bottom" aria-hidden="true" />}
    </div>
  );
}

export function SortableNestedList<T extends { id: string }>({
  listKey,
  label,
  max = MAX_NESTED_ITEMS,
  items,
  addLabel,
  onAdd,
  onReorder,
  onDelete,
  renderFields,
}: SortableNestedListProps<T>) {
  const t = useTranslations('admin.blocks.list');
  const full = items.length >= max;
  useEffect(() => {
    return monitorForElements({
      onDrop: ({ source, location }) => {
        if (source.data.kind !== 'nested-item' || source.data.listKey !== listKey) return;
        const target = location.current.dropTargets[0];
        if (!target || target.data.kind !== 'nested-target' || target.data.listKey !== listKey) {
          return;
        }
        const fromIndex = source.data.index;
        const targetIndex = target.data.index;
        if (typeof fromIndex !== 'number' || typeof targetIndex !== 'number') return;

        const edge = extractClosestEdge(target.data);
        let destination = edge === 'top' ? targetIndex : targetIndex + 1;
        if (fromIndex < destination) destination -= 1;
        if (destination === fromIndex || destination < 0 || destination >= items.length) return;

        const copy = [...items];
        const [moved] = copy.splice(fromIndex, 1);
        copy.splice(destination, 0, moved);
        onReorder(copy);
      },
    });
  }, [listKey, items, onReorder]);

  function moveBy(index: number, delta: -1 | 1) {
    const next = moveItem(items, index, index + delta);
    if (next !== items) onReorder(next);
  }

  return (
    <div className="studio-nested-list">
      <div className="studio-nested-list-head">
        <span className="aui-field__label">
          {label ? `${label} · ` : ''}
          {t('count', { count: items.length, max })}
        </span>
      </div>

      {items.length === 0 ? <p className="studio-nested-empty">{t('empty')}</p> : null}

      {items.map((item, idx) => (
        <SortableItemCard
          key={item.id}
          listKey={listKey}
          item={item}
          index={idx}
          total={items.length}
          onMove={(delta) => moveBy(idx, delta)}
          onDelete={() => onDelete(idx)}
        >
          {renderFields(item, idx)}
        </SortableItemCard>
      ))}

      <Button size="sm" icon={<Plus size={16} aria-hidden="true" />} disabled={full} onClick={onAdd}>
        {addLabel}
      </Button>
      {full ? <p className="studio-nested-empty">{t('full', { max })}</p> : null}
    </div>
  );
}
