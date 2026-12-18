import type React from 'react';
import Link from 'next/link';
import { cx } from '@/lib/cx';
import {
  eyebrowClass,
  linkClass,
  sectionHeadClass,
  sectionLeadClass,
  sectionTitleClass,
  studioNoteClass,
} from './site-ui';

/** Đầu một phần: dòng nhỏ phía trên, tiêu đề, câu dẫn và nút bên phải nếu có. */
export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  action,
  centered = false,
  as: Heading = 'h2',
  className,
}: {
  eyebrow?: React.ReactNode;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  centered?: boolean;
  as?: 'h1' | 'h2';
  className?: string;
}) {
  if (!eyebrow && !title && !subtitle && !action) return null;
  return (
    <div className={cx(sectionHeadClass, centered && 'flex-col items-center text-center', className)}>
      <div className={cx('min-w-0', centered && 'flex flex-col items-center')}>
        {eyebrow ? <p className={cx(eyebrowClass, 'mb-2')}>{eyebrow}</p> : null}
        {title ? <Heading className={sectionTitleClass}>{title}</Heading> : null}
        {subtitle ? <p className={sectionLeadClass}>{subtitle}</p> : null}
      </div>
      {action ? <div className="flex flex-none flex-wrap gap-3">{action}</div> : null}
    </div>
  );
}

/** Ghi chú chỉ hiện trong Studio khi khối chưa có gì để hiển thị. */
export function StudioEmptyNote({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cx(studioNoteClass, className)}>{children}</div>;
}

/**
 * Link đi đúng cách theo loại địa chỉ: trang ngoài (hoặc khi chọn mở tab mới) mở tab mới,
 * neo #, số điện thoại và trang trong web. Dùng chung cho khối, đầu trang, chân trang.
 */
export function SmartLink({
  link,
  openInNewTab = false,
  className,
  children,
  ...rest
}: {
  link: { href: string; isExternal: boolean; isHash: boolean; isTel?: boolean };
  openInNewTab?: boolean;
  className?: string;
  children: React.ReactNode;
} & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'className' | 'children'>) {
  if (!link.href) return null;
  if (link.isExternal || openInNewTab) {
    return (
      <a href={link.href} target="_blank" rel="noopener noreferrer" className={className} {...rest}>
        {children}
      </a>
    );
  }
  if (link.isHash || link.isTel) {
    return (
      <a href={link.href} className={className} {...rest}>
        {children}
      </a>
    );
  }
  return (
    <Link href={link.href} className={className} {...rest}>
      {children}
    </Link>
  );
}

/** Trang báo trạng thái (lỗi, không tìm thấy): căn giữa, tiêu đề, câu giải thích và các nút. */
export function StatusPage({
  eyebrow,
  title,
  text,
  actions,
  ...mainProps
}: {
  eyebrow: React.ReactNode;
  title: React.ReactNode;
  text: React.ReactNode;
  actions: React.ReactNode;
} & Omit<React.HTMLAttributes<HTMLElement>, 'title'>) {
  return (
    <main
      className="mx-auto flex min-h-[60dvh] max-w-xl flex-col items-center justify-center gap-3 px-5 py-16 text-center"
      {...mainProps}
    >
      <p className={eyebrowClass}>{eyebrow}</p>
      <h1 className={sectionTitleClass}>{title}</h1>
      <p className={cx(sectionLeadClass, 'mt-0')}>{text}</p>
      <div className="mt-3 flex flex-wrap justify-center gap-3">{actions}</div>
    </main>
  );
}

/** Dải báo đang xem trước, chỉ quản trị viên thấy. Có link về Studio và link xem bản đang chạy. */
export function PreviewBanner({
  message,
  studioLabel,
  liveLabel,
  liveHref = '/',
}: {
  message: React.ReactNode;
  studioLabel: string;
  liveLabel: string;
  liveHref?: string;
}) {
  return (
    <div
      className="flex flex-wrap items-center justify-between gap-3 bg-brand-950 px-5 py-2 text-sm text-brand-50"
      role="status"
    >
      <span>{message}</span>
      <div className="flex items-center gap-3">
        <Link href="/admin/giao-dien" className={cx(linkClass, 'font-semibold')}>
          {studioLabel}
        </Link>
        <Link href={liveHref} className={linkClass}>
          {liveLabel}
        </Link>
      </div>
    </div>
  );
}
