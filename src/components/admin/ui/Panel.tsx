import type { ComponentProps, ReactNode } from 'react';
import { cx } from './cx';

/** Thẻ nền trắng bo góc chứa một nhóm nội dung. */
export function Panel({ className, ...rest }: ComponentProps<'section'>) {
  return <section className={cx('aui-panel', className)} {...rest} />;
}

/** Đầu mỗi trang: tiêu đề, một câu mô tả, nút chính bên phải. */
export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="aui-page-header">
      <div>
        <h1 className="aui-page-header__title">{title}</h1>
        {description ? <p className="aui-page-header__text">{description}</p> : null}
      </div>
      {actions ? <div className="aui-page-header__actions">{actions}</div> : null}
    </header>
  );
}

/** Tiêu đề nhỏ cho một nhóm ô trong biểu mẫu. */
export function FormSection({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <fieldset className="aui-form-section">
      <legend className="aui-form-section__title">{title}</legend>
      {description ? <p className="aui-form-section__text">{description}</p> : null}
      <div className="aui-form-section__body">{children}</div>
    </fieldset>
  );
}

/** Lưới 2 cột trên màn hình rộng, 1 cột trên điện thoại. */
export function FormGrid({ children }: { children: ReactNode }) {
  return <div className="aui-form-grid">{children}</div>;
}

export type CalloutTone = 'info' | 'warning';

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
    <div className={cx('aui-callout', `aui-callout--${tone}`)} role={tone === 'warning' ? 'alert' : 'status'}>
      <p className="aui-callout__title">{title}</p>
      {children ? <div className="aui-callout__body">{children}</div> : null}
      {action ? <div className="aui-callout__action">{action}</div> : null}
    </div>
  );
}
