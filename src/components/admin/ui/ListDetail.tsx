'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cx } from './cx';
import { focusRing } from './styles';

export interface ListDetailItem {
  id: string;
  title: string;
  meta?: ReactNode;
  badge?: ReactNode;
  /** Chữ dùng để tìm; mặc định là title. */
  searchText?: string;
}

export interface ListDetailProps {
  items: ListDetailItem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  listLabel: string;
  listActions?: ReactNode;
  emptyList?: ReactNode;
  children: ReactNode;
}

/** Mẫu trang danh sách bên trái (có ô tìm) và chi tiết bên phải. Dùng cho Phòng và Bài viết. */
export function ListDetail({ items, selectedId, onSelect, listLabel, listActions, emptyList, children }: ListDetailProps) {
  const t = useTranslations('admin.ui');
  const [query, setQuery] = useState('');
  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('vi');
    if (!needle) return items;
    return items.filter((item) => (item.searchText ?? item.title).toLocaleLowerCase('vi').includes(needle));
  }, [items, query]);

  return (
    <div className="grid min-h-0 gap-4 lg:grid-cols-[minmax(16rem,20rem)_minmax(0,1fr)]">
      <nav className="flex min-w-0 flex-col gap-3 self-start rounded-xl border border-stone-200 bg-white p-3 shadow-xs lg:sticky lg:top-4" aria-label={listLabel}>
        {listActions ? <div className="flex flex-wrap gap-2">{listActions}</div> : null}
        {items.length > 0 ? (
          <label className="flex h-10 items-center gap-2 rounded-lg border border-stone-300 bg-white px-3 text-stone-500 focus-within:border-emerald-600 focus-within:ring-3 focus-within:ring-emerald-600/30">
            <Search size={16} aria-hidden="true" />
            <span className="sr-only">{t('search')}</span>
            <input
              className="min-w-0 flex-1 bg-transparent text-base text-stone-900 outline-none placeholder:text-stone-400 sm:text-sm"
              type="search"
              value={query}
              placeholder={t('search')}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
        ) : null}
        {items.length === 0 ? emptyList : null}
        {items.length > 0 && filtered.length === 0 ? <p className="px-1 text-sm text-stone-500">{t('noMatch')}</p> : null}
        <ul className="-mx-1 flex max-h-[60vh] flex-col gap-0.5 overflow-y-auto px-1 lg:max-h-[calc(100dvh-14rem)]">
          {filtered.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className={cx(
                  'flex w-full flex-col gap-0.5 rounded-lg px-3 py-2 text-left transition-colors ' + focusRing,
                  selectedId === item.id ? 'bg-emerald-50 text-emerald-950' : 'text-stone-900 hover:bg-stone-100',
                )}
                aria-current={selectedId === item.id ? 'true' : undefined}
                onClick={() => onSelect(item.id)}
              >
                <span className="flex min-w-0 items-center justify-between gap-2">
                  <span className="truncate text-sm font-medium">{item.title}</span>
                  {item.badge}
                </span>
                {item.meta ? <span className="truncate text-xs text-stone-500">{item.meta}</span> : null}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
