import type { ReactNode } from 'react';
import { cx } from './cx';

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'primary';

/** Nhãn trạng thái nhỏ. Luôn có chữ, không chỉ dựa vào màu. */
export function Badge({ tone = 'neutral', children }: { tone?: BadgeTone; children: ReactNode }) {
  return <span className={cx('aui-badge', `aui-badge--${tone}`)}>{children}</span>;
}
