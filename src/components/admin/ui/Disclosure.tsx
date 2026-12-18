'use client';

import { useState, type ReactNode } from 'react';

/** Phần gập lại, đóng sẵn: dùng cho các lựa chọn nâng cao ít khi cần. */
export function Disclosure({
  title,
  description,
  defaultOpen = false,
  children,
}: {
  title: string;
  description?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  // Giữ trạng thái mở trong React để lần vẽ lại không tự đóng phần người dùng đang mở.
  const [open, setOpen] = useState(defaultOpen);
  return (
    <details className="group rounded-lg border border-stone-200 bg-white" open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="flex cursor-pointer list-none flex-col gap-0.5 rounded-lg px-3 py-2.5 hover:bg-stone-50 [&::-webkit-details-marker]:hidden">
        <span className="flex items-center justify-between gap-2 text-sm font-semibold text-stone-900 after:text-stone-400 after:content-['+'] group-open:after:content-['−']">{title}</span>
        {description ? <span className="text-xs text-stone-500">{description}</span> : null}
      </summary>
      {open ? <div className="flex flex-col gap-4 border-t border-stone-200 p-3">{children}</div> : null}
    </details>
  );
}
