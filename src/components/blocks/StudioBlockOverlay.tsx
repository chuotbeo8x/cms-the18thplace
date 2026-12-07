'use client';

import type React from 'react';
import { ArrowDown, ArrowUp, Copy, EyeOff, Trash2 } from 'lucide-react';
import { STUDIO_HEADER_ID } from '@/components/admin/studio/protocol';
import type { StudioPreviewControls } from './types';

interface StudioBlockOverlayProps {
  instanceId: string;
  blockLabel: string;
  variantLabel: string;
  enabled: boolean;
  isFirst: boolean;
  isLast: boolean;
  allowDuplicate: boolean;
  hasOverlayHeader?: boolean;
  controls: StudioPreviewControls;
  children: React.ReactNode;
}

export function StudioBlockOverlay({
  instanceId,
  blockLabel,
  variantLabel,
  enabled,
  isFirst,
  isLast,
  allowDuplicate,
  hasOverlayHeader = false,
  controls,
  children,
}: StudioBlockOverlayProps) {
  const isSelected = controls.selectedInstanceId === instanceId;

  function handleSurfaceClickCapture(e: React.MouseEvent<HTMLDivElement>) {
    const target = e.target as HTMLElement | null;
    // Allow studio toolbar buttons to execute normally
    if (target?.closest('[data-studio-toolbar="true"]')) {
      return;
    }
    // Never steal clicks intended for the overlay Header slot inside HeroBlock
    if (target?.closest(`[data-block-instance="${STUDIO_HEADER_ID}"]`)) {
      return;
    }
    // Block external or internal anchor navigation while editing inside live preview
    if (target?.closest('a')) {
      e.preventDefault();
    }
    // Prevent form submissions inside preview iframe from navigating
    if (target?.closest('button[type="submit"]')) {
      e.preventDefault();
    }
    controls.onSelectBlock?.(instanceId);
  }

  return (
    <div
      data-block-instance={instanceId}
      className={`studio-preview-block${hasOverlayHeader ? ' has-overlay-header' : ''}${isSelected ? ' is-selected' : ''}${!enabled ? ' is-hidden-block' : ''}`}
      onClickCapture={handleSurfaceClickCapture}
    >
      <div className="studio-preview-chrome" data-studio-toolbar="true">
        <button
          type="button"
          className="studio-preview-label"
          onClick={(e) => {
            e.stopPropagation();
            controls.onSelectBlock?.(instanceId);
          }}
        >
          <span className="studio-preview-label-title">{blockLabel}</span>
          {variantLabel && <span className="studio-preview-label-variant">· {variantLabel}</span>}
          {!enabled && (
            <span className="studio-preview-hidden-pill">
              <EyeOff size={11} aria-hidden="true" />
              <span>Đang ẩn</span>
            </span>
          )}
        </button>

        <div className="studio-preview-actions">
          <button
            type="button"
            className="studio-preview-action-btn"
            title="Di chuyển lên"
            aria-label={`Di chuyển khối ${blockLabel} lên`}
            disabled={isFirst}
            onClick={(e) => {
              e.stopPropagation();
              controls.onMoveBlock?.(instanceId, -1);
            }}
          >
            <ArrowUp size={13} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="studio-preview-action-btn"
            title="Di chuyển xuống"
            aria-label={`Di chuyển khối ${blockLabel} xuống`}
            disabled={isLast}
            onClick={(e) => {
              e.stopPropagation();
              controls.onMoveBlock?.(instanceId, 1);
            }}
          >
            <ArrowDown size={13} aria-hidden="true" />
          </button>
          {allowDuplicate && (
            <button
              type="button"
              className="studio-preview-action-btn"
              title="Nhân bản khối"
              aria-label={`Nhân bản khối ${blockLabel}`}
              onClick={(e) => {
                e.stopPropagation();
                controls.onDuplicateBlock?.(instanceId);
              }}
            >
              <Copy size={13} aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            className="studio-preview-action-btn is-danger"
            title="Xóa khối"
            aria-label={`Xóa khối ${blockLabel}`}
            onClick={(e) => {
              e.stopPropagation();
              controls.onDeleteBlock?.(instanceId);
            }}
          >
            <Trash2 size={13} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="studio-preview-body">{children}</div>
    </div>
  );
}
