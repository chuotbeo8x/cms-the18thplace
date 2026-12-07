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
import { MAX_NESTED_ITEMS } from '@/lib/blocks/schema';

interface SortableNestedListProps<T extends { id: string }> {
  listKey: string;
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
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
          <button
            ref={handleRef}
            type="button"
            className="studio-drag-handle"
            aria-label={`Kéo thả mục #${index + 1}`}
          >
            <GripVertical size={13} aria-hidden="true" />
          </button>
          <span className="studio-nested-idx">Mục #{index + 1}</span>
        </div>

        <div style={{ display: 'flex', gap: '0.2rem' }}>
          <button
            type="button"
            className="studio-icon-btn"
            disabled={index === 0}
            aria-label="Di chuyển lên"
            onClick={() => onMove(-1)}
          >
            <ArrowUp size={12} />
          </button>
          <button
            type="button"
            className="studio-icon-btn"
            disabled={index === total - 1}
            aria-label="Di chuyển xuống"
            onClick={() => onMove(1)}
          >
            <ArrowDown size={12} />
          </button>
          <button
            type="button"
            className="studio-icon-btn is-danger"
            aria-label="Xóa mục"
            onClick={onDelete}
          >
            <Trash2 size={12} />
          </button>
        </div>
      </div>

      <div className="studio-nested-item-body">{children}</div>

      {edge === 'bottom' && <div className="studio-drop-indicator is-bottom" aria-hidden="true" />}
    </div>
  );
}

export function SortableNestedList<T extends { id: string }>({
  listKey,
  items,
  addLabel,
  onAdd,
  onReorder,
  onDelete,
  renderFields,
}: SortableNestedListProps<T>) {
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

  function moveItem(index: number, delta: -1 | 1) {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= items.length) return;
    const copy = [...items];
    const [moved] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, moved);
    onReorder(copy);
  }

  return (
    <div className="studio-stack" style={{ gap: '0.6rem' }}>
      <div className="studio-group-head">
        <span className="studio-label">
          Danh sách mục ({items.length}/{MAX_NESTED_ITEMS})
        </span>
        <button
          type="button"
          className="studio-btn-xs is-primary"
          disabled={items.length >= MAX_NESTED_ITEMS}
          onClick={onAdd}
        >
          <Plus size={12} aria-hidden="true" />
          <span>{addLabel}</span>
        </button>
      </div>

      {items.map((item, idx) => (
        <SortableItemCard
          key={item.id}
          listKey={listKey}
          item={item}
          index={idx}
          total={items.length}
          onMove={(delta) => moveItem(idx, delta)}
          onDelete={() => onDelete(idx)}
        >
          {renderFields(item, idx)}
        </SortableItemCard>
      ))}
    </div>
  );
}
