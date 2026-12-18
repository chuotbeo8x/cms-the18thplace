import type { ComponentProps, ReactNode } from 'react';
import { cx } from './cx';
import { cardClass, hintClass } from './styles';

/** Thẻ nền trắng bo góc chứa một nhóm nội dung. */
export function Panel({ className, ...rest }: ComponentProps<'section'>) {
  return <section className={cx(cardClass, 'flex flex-col gap-4 p-4 sm:p-6', className)} {...rest} />;
}

/** Đầu mỗi trang: tiêu đề, một câu mô tả, nút chính bên phải. */
export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight text-stone-900">{title}</h1>
        {description ? <p className="mt-1 max-w-prose text-sm text-stone-600">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

/** Tiêu đề nhỏ cho một nhóm ô trong biểu mẫu. */
export function FormSection({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0 [fieldset+&]:border-t [fieldset+&]:border-stone-200 [fieldset+&]:pt-6">
      <legend className="p-0 text-lg font-semibold text-stone-900">{title}</legend>
      {description ? <p className={cx(hintClass, 'mt-1 text-sm')}>{description}</p> : null}
      <div className="mt-4 flex flex-col gap-4">{children}</div>
    </fieldset>
  );
}

/** Lưới 2 cột trên màn hình rộng, 1 cột trên điện thoại. */
export function FormGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2">{children}</div>;
}

export type CalloutTone = 'info' | 'warning';

const CALLOUT_TONES: Record<CalloutTone, string> = {
  info: 'border-sky-200 bg-sky-50 text-sky-900',
  warning: 'border-amber-300 bg-amber-50 text-amber-900',
};

/** Khung báo ngay trong biểu mẫu, kèm một nút sửa nếu có. Không tự ẩn như thông báo nhanh. */
export function Callout({
  tone = 'info',
  title,
  children,
  action,
}: {
  tone?: CalloutTone;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className={cx('flex flex-col gap-1 rounded-lg border p-3 text-sm', CALLOUT_TONES[tone])} role={tone === 'warning' ? 'alert' : 'status'}>
      <p className="font-semibold">{title}</p>
      {children ? <div className="text-current/90">{children}</div> : null}
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  );
}
