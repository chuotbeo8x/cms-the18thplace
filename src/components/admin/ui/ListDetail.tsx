'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cx } from './cx';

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
    <div className="aui-listdetail">
      <nav className="aui-listdetail__list" aria-label={listLabel}>
        {listActions ? <div className="aui-listdetail__actions">{listActions}</div> : null}
        {items.length > 0 ? (
          <label className="aui-search">
            <Search size={16} aria-hidden="true" />
            <span className="aui-sr-only">{t('search')}</span>
            <input
              className="aui-search__input"
              type="search"
              value={query}
              placeholder={t('search')}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
        ) : null}
        {items.length === 0 ? emptyList : null}
        {items.length > 0 && filtered.length === 0 ? <p className="aui-listdetail__none">{t('noMatch')}</p> : null}
        <ul className="aui-listdetail__items">
          {filtered.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className={cx('aui-listitem', selectedId === item.id && 'is-active')}
                aria-current={selectedId === item.id ? 'true' : undefined}
                onClick={() => onSelect(item.id)}
              >
                <span className="aui-listitem__top">
                  <span className="aui-listitem__title">{item.title}</span>
                  {item.badge}
                </span>
                {item.meta ? <span className="aui-listitem__meta">{item.meta}</span> : null}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <div className="aui-listdetail__detail">{children}</div>
    </div>
  );
}
