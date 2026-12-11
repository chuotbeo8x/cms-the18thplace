'use client';

import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cx } from './cx';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonLookProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  /** Chỉ hiện biểu tượng; chữ vẫn đọc được bằng trình đọc màn hình. */
  iconOnly?: boolean;
}

function buttonClass({ variant = 'secondary', size = 'md', iconOnly }: ButtonLookProps, extra?: string) {
  return cx('aui-btn', `aui-btn--${variant}`, `aui-btn--${size}`, iconOnly && 'aui-btn--icon', extra);
}

function ButtonContent({ icon, iconOnly, children }: ButtonLookProps & { children?: ReactNode }) {
  return (
    <>
      {icon}
      {iconOnly ? <span className="aui-sr-only">{children}</span> : children}
    </>
  );
}

export interface ButtonProps extends ButtonLookProps, Omit<ComponentProps<'button'>, 'children'> {
  children?: ReactNode;
  /** Đang xử lý: hiện vòng quay, chặn bấm lần hai. */
  loading?: boolean;
}

export function Button({ variant, size, icon, iconOnly, loading, className, children, disabled, type, ...rest }: ButtonProps) {
  const t = useTranslations('admin.ui');
  return (
    <button
      type={type ?? 'button'}
      className={buttonClass({ variant, size, iconOnly }, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      title={iconOnly && typeof children === 'string' ? children : undefined}
      {...rest}
    >
      <ButtonContent icon={loading ? <Loader2 className="aui-spin" size={16} aria-hidden="true" /> : icon} iconOnly={iconOnly}>
        {loading && !iconOnly ? <span>{t('working')}</span> : children}
      </ButtonContent>
    </button>
  );
}

export interface ButtonLinkProps extends ButtonLookProps, Omit<ComponentProps<typeof Link>, 'children'> {
  children?: ReactNode;
}

export function ButtonLink({ variant, size, icon, iconOnly, className, children, ...rest }: ButtonLinkProps) {
  return (
    <Link className={buttonClass({ variant, size, iconOnly }, className)} {...rest}>
      <ButtonContent icon={icon} iconOnly={iconOnly}>
        {children}
      </ButtonContent>
    </Link>
  );
}
