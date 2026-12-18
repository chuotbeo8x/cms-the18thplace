'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { MoreHorizontal } from 'lucide-react';
import { Button, type ButtonSize, type ButtonVariant } from './Button';
import { cx } from './cx';

const ITEM_CLASS =
  'flex min-h-9 w-full items-center gap-2 rounded-md px-3 text-left text-sm text-stone-800 no-underline outline-none hover:bg-stone-100 focus-visible:bg-stone-100 aria-disabled:cursor-not-allowed aria-disabled:opacity-50';

export interface MenuItem {
  key: string;
  label: string;
  icon?: ReactNode;
  /** Không bắt buộc với mục có href. */
  onSelect?: () => void;
  disabled?: boolean;
  /** Việc khó hoàn tác (xoá): chữ màu đỏ. */
  danger?: boolean;
  /** Đường link thay cho nút, mở ở thẻ mới. */
  href?: string;
}

export interface MenuProps {
  /** Chữ của nút mở menu; khi chỉ hiện biểu tượng thì chữ này vẫn đọc được bằng trình đọc màn hình. */
  label: string;
  items: MenuItem[];
  icon?: ReactNode;
  iconOnly?: boolean;
  size?: ButtonSize;
  variant?: ButtonVariant;
  /** Menu mở về phía nào so với nút. */
  align?: 'start' | 'end';
}

/** Nút "Thêm" mở danh sách việc phụ. Đóng khi bấm ra ngoài, bấm Esc hoặc chọn một mục; dùng được phím mũi tên. */
export function Menu({
  label,
  items,
  icon = <MoreHorizontal size={16} aria-hidden="true" />,
  iconOnly = false,
  size = 'md',
  variant = 'secondary',
  align = 'end',
}: MenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('pointerdown', onPointerDown);
    const first = listRef.current?.querySelector<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])');
    first?.focus();
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  function focusSibling(step: 1 | -1) {
    const nodes = Array.from(
      listRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])') ?? [],
    );
    if (nodes.length === 0) return;
    const index = nodes.indexOf(document.activeElement as HTMLElement);
    nodes[(index + step + nodes.length) % nodes.length]?.focus();
  }

  function close() {
    setOpen(false);
    rootRef.current?.querySelector<HTMLElement>('[data-menu-trigger]')?.focus();
  }

  return (
    <div
      ref={rootRef}
      className="relative inline-flex"
      onKeyDown={(event) => {
        if (!open) return;
        if (event.key === 'Escape') {
          event.preventDefault();
          close();
        } else if (event.key === 'ArrowDown') {
          event.preventDefault();
          focusSibling(1);
        } else if (event.key === 'ArrowUp') {
          event.preventDefault();
          focusSibling(-1);
        }
      }}
    >
      <Button
        data-menu-trigger=""
        size={size}
        variant={variant}
        icon={icon}
        iconOnly={iconOnly}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={(event) => {
          event.stopPropagation();
          setOpen((value) => !value);
        }}
      >
        {label}
      </Button>
      {open ? (
        <div
          ref={listRef}
          id={menuId}
          role="menu"
          aria-label={label}
          className={cx(
            'absolute top-full z-50 mt-1 flex w-max max-w-72 min-w-44 flex-col rounded-lg border border-stone-200 bg-white p-1 shadow-lg',
            align === 'start' ? 'left-0' : 'right-0',
          )}
        >
          {items.map((item) =>
            item.href && !item.disabled ? (
              <a
                key={item.key}
                role="menuitem"
                className={ITEM_CLASS}
                tabIndex={-1}
                href={item.href}
                target="_blank"
                rel="noreferrer"
                onClick={() => {
                  item.onSelect?.();
                  setOpen(false);
                }}
              >
                {item.icon}
                <span>{item.label}</span>
              </a>
            ) : (
              <button
                key={item.key}
                type="button"
                role="menuitem"
                className={cx(ITEM_CLASS, item.danger && 'text-red-700 hover:bg-red-50 focus-visible:bg-red-50')}
                aria-disabled={item.disabled || undefined}
                tabIndex={-1}
                onClick={(event) => {
                  event.stopPropagation();
                  if (item.disabled) return;
                  setOpen(false);
                  item.onSelect?.();
                }}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ),
          )}
        </div>
      ) : null}
    </div>
  );
}
