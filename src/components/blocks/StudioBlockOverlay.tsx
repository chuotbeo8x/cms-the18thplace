'use client';

import type React from 'react';
import { ArrowDown, ArrowUp, Copy, EyeOff, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { STUDIO_HEADER_ID } from '@/components/admin/studio/protocol';
import type { BlockType } from '@/lib/types';
import type { StudioPreviewControls } from './types';
import {
  studioOverlayActionClass,
  studioOverlayActionsClass,
  studioOverlayBarClass,
  studioOverlayClass,
  studioOverlayHiddenClass,
  studioOverlayLabelClass,
  studioOverlayVariantClass,
} from './studio-overlay';

interface StudioBlockOverlayProps {
  instanceId: string;
  blockType: BlockType;
  variant: string;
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
  blockType,
  variant,
  enabled,
  isFirst,
  isLast,
  allowDuplicate,
  hasOverlayHeader = false,
  controls,
  children,
}: StudioBlockOverlayProps) {
  const tBlocks = useTranslations('admin.blocks');
  const tAction = useTranslations('admin.studio.actions');
  const tOutline = useTranslations('admin.studio.outline');
  // Khoá ghép theo loại khối; mọi khoá đều có trong file ngôn ngữ (đã kiểm tra bằng test).
  const blockLabel = tBlocks(`types.${blockType}.name` as never) as string;
  const variantLabel = tBlocks(`types.${blockType}.variants.${variant}` as never) as string;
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
      className={studioOverlayClass({ selected: isSelected, hidden: !enabled })}
      onClickCapture={handleSurfaceClickCapture}
    >
      <div
        className={studioOverlayBarClass({ visible: isSelected || !enabled, position: hasOverlayHeader ? 'bottom' : 'top' })}
        data-studio-toolbar="true"
      >
        <button
          type="button"
          className={studioOverlayLabelClass}
          onClick={(e) => {
            e.stopPropagation();
            controls.onSelectBlock?.(instanceId);
          }}
        >
          <span>{blockLabel}</span>
          {variantLabel && <span className={studioOverlayVariantClass}>· {variantLabel}</span>}
          {!enabled && (
            <span className={studioOverlayHiddenClass}>
              <EyeOff size={11} aria-hidden="true" />
              <span>{tOutline('hidden')}</span>
            </span>
          )}
        </button>

        <div className={studioOverlayActionsClass}>
          <button
            type="button"
            className={studioOverlayActionClass()}
            title={tAction('moveUp')}
            aria-label={tAction('named', { action: tAction('moveUp'), name: blockLabel })}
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
            className={studioOverlayActionClass()}
            title={tAction('moveDown')}
            aria-label={tAction('named', { action: tAction('moveDown'), name: blockLabel })}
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
              className={studioOverlayActionClass()}
              title={tAction('duplicate')}
              aria-label={tAction('named', { action: tAction('duplicate'), name: blockLabel })}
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
            className={studioOverlayActionClass(true)}
            title={tAction('remove')}
            aria-label={tAction('named', { action: tAction('remove'), name: blockLabel })}
            onClick={(e) => {
              e.stopPropagation();
              controls.onDeleteBlock?.(instanceId);
            }}
          >
            <Trash2 size={13} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div data-overlay-body>{children}</div>
    </div>
  );
}
