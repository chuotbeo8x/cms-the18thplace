'use client';

import type { ReactNode } from 'react';
import { StudioColumn, StudioTabs, studioStackClass, type StudioTab } from './studio-ui';

export type InspectorTab<T extends string> = StudioTab<T>;

/**
 * Khung chung của cột phải trong Studio (sửa khối, đầu trang, chân trang):
 * tên và một câu mô tả, vài nút nhanh, các thẻ, rồi phần nội dung cuộn được.
 */
export function InspectorShell<T extends string>({
  ariaLabel,
  title,
  description,
  badge,
  actions,
  tabs,
  activeTab,
  onTabChange,
  children,
}: {
  ariaLabel: string;
  title: string;
  description?: string;
  badge?: ReactNode;
  actions?: ReactNode;
  tabs?: InspectorTab<T>[];
  activeTab?: T;
  onTabChange?: (tab: T) => void;
  children: ReactNode;
}) {
  return (
    <StudioColumn
      side="right"
      ariaLabel={ariaLabel}
      head={
        <div className="flex flex-col gap-2 border-b border-stone-200 p-3">
          <div className="min-w-0">
            <div className="flex min-w-0 items-center gap-2">
              <h2 className="truncate text-base font-semibold text-stone-900">{title}</h2>
              {badge}
            </div>
            {description ? <p className="mt-0.5 text-xs text-stone-500">{description}</p> : null}
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-1">{actions}</div> : null}
        </div>
      }
      tabs={
        tabs && tabs.length > 1 && activeTab && onTabChange ? (
          <StudioTabs tabs={tabs} active={activeTab} onChange={onTabChange} />
        ) : null
      }
    >
      <div className={studioStackClass}>{children}</div>
    </StudioColumn>
  );
}
