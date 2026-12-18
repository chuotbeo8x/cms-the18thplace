'use client';

import type { ReactNode } from 'react';
import { cx, focusRing } from '@/components/admin/ui';
import { isThemeHue, tailwindColor } from '@/lib/themes';

// Khung và kiểu dáng dùng chung trong Theme Studio. Cột trái, cột phải và các thẻ bên trong
// đều lấy từ đây để mọi phần trông giống nhau và không tự viết lại.

/** Một cột bên trái hoặc bên phải: phần đầu (nếu có), các thẻ, rồi phần cuộn được. */
export function StudioColumn({
  side,
  ariaLabel,
  head,
  tabs,
  children,
}: {
  side: 'left' | 'right';
  ariaLabel: string;
  head?: ReactNode;
  tabs?: ReactNode;
  children: ReactNode;
}) {
  return (
    <aside
      className={cx(
        'flex min-w-0 flex-col border-stone-200 bg-white max-lg:border-t lg:min-h-0',
        side === 'left' ? 'lg:order-first lg:border-r' : 'lg:border-l',
      )}
      aria-label={ariaLabel}
    >
      {head}
      {tabs}
      <div className="min-w-0 overflow-x-hidden p-3 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">{children}</div>
    </aside>
  );
}

export interface StudioTab<T extends string> {
  key: T;
  label: string;
}

/** Hàng thẻ chuyển phần trong một cột. Các thẻ chia đều bề ngang, chữ dài thì xuống dòng. */
export function StudioTabs<T extends string>({
  tabs,
  active,
  onChange,
}: {
  tabs: StudioTab<T>[];
  active: T;
  onChange: (tab: T) => void;
}) {
  return (
    <div
      className="mx-3 mt-3 grid auto-cols-fr grid-flow-col gap-0.5 rounded-lg bg-stone-100 p-0.5"
      role="tablist"
    >
      {tabs.map((tab) => (
        <button
          key={tab.key}
          type="button"
          role="tab"
          aria-selected={active === tab.key}
          className={cx(
            'min-h-8 rounded-md px-1.5 py-1 text-xs leading-tight font-medium transition',
            focusRing,
            active === tab.key ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600 hover:text-stone-900',
          )}
          onClick={() => onChange(tab.key)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

/** Nhóm nút dính nhau (chọn khổ màn hình, hoàn tác/làm lại). */
export function StudioSegmented({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-0.5 rounded-lg bg-stone-100 p-0.5" role="group" aria-label={label}>
      {children}
    </div>
  );
}

/** Các phần xếp dọc trong một cột. */
export const studioStackClass = 'flex min-w-0 flex-col gap-3';

/** Một thẻ nhỏ trong cột (một phiên bản, một mục trong danh sách). */
export const studioCardClass = 'flex min-w-0 flex-col gap-2 rounded-lg border border-stone-200 bg-white p-3';

/** Tiêu đề nhỏ của một nhóm trong cột. */
export const studioGroupTitleClass = 'text-xs font-semibold tracking-wide text-stone-500 uppercase';

/** Câu gợi ý nhỏ trong cột. */
export const studioHintClass = 'text-xs text-stone-500';

/** Một dòng chọn được trong danh sách (khối, đầu trang, chân trang). */
export function studioRowClass(selected: boolean, extra?: string) {
  return cx(
    'group/row relative flex min-w-0 items-center gap-1 rounded-lg border bg-white transition-colors',
    selected ? 'border-emerald-700 bg-emerald-50/60 ring-1 ring-emerald-700' : 'border-stone-200 hover:border-stone-300',
    extra,
  );
}

/** Vạch xanh báo chỗ sẽ thả khối khi kéo. */
export function StudioDropIndicator({ edge }: { edge: 'top' | 'bottom' }) {
  return (
    <div
      className={cx(
        'pointer-events-none absolute inset-x-1 z-10 h-0.5 rounded-full bg-emerald-600',
        edge === 'top' ? '-top-1.5' : '-bottom-1.5',
      )}
      aria-hidden="true"
    />
  );
}

/** Chấm màu chính của một giao diện đã lưu. Màu cũ không còn trong bảng màu thì không hiện chấm. */
export function BrandDot({ color }: { color: unknown }) {
  if (!isThemeHue(color)) return null;
  return (
    <span
      className="size-3 flex-none rounded-full ring-1 ring-black/10"
      style={{ background: tailwindColor(color, 600) }}
      aria-hidden="true"
    />
  );
}
