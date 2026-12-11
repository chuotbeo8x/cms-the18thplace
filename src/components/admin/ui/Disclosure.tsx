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
    <details className="aui-disclosure" open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="aui-disclosure__summary">
        <span className="aui-disclosure__title">{title}</span>
        {description ? <span className="aui-disclosure__text">{description}</span> : null}
      </summary>
      {open ? <div className="aui-disclosure__body">{children}</div> : null}
    </details>
  );
}
