'use client';

import type { ReactNode } from 'react';

export interface InspectorTab<T extends string> {
  key: T;
  label: string;
}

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
    <aside className="studio-col studio-col-right" aria-label={ariaLabel}>
      <div className="studio-inspector-head">
        <div className="studio-inspector-heading">
          <div className="studio-inspector-title-row">
            <h2 className="studio-inspector-title">{title}</h2>
            {badge}
          </div>
          {description ? <p className="studio-inspector-sub">{description}</p> : null}
        </div>
        {actions ? <div className="studio-inspector-quick">{actions}</div> : null}
      </div>

      {tabs && tabs.length > 1 ? (
        <div className="studio-subtabs" role="tablist">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.key}
              className={`studio-subtab${activeTab === tab.key ? ' is-active' : ''}`}
              onClick={() => onTabChange?.(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      ) : null}

      <div className="studio-col-scroll">
        <div className="studio-stack">{children}</div>
      </div>
    </aside>
  );
}
