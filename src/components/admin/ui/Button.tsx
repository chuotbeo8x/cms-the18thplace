'use client';

import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cx } from './cx';
import { focusRing } from './styles';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonLookProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  /** Chỉ hiện biểu tượng; chữ vẫn đọc được bằng trình đọc màn hình. */
  iconOnly?: boolean;
}

const BASE =
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border font-semibold whitespace-nowrap no-underline transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-55 aria-disabled:cursor-not-allowed aria-disabled:opacity-55 ' +
  focusRing;

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'border-transparent bg-emerald-800 text-white hover:bg-emerald-900',
  secondary: 'border-stone-300 bg-white text-stone-900 shadow-xs hover:bg-stone-50',
  ghost: 'border-transparent bg-transparent text-stone-700 hover:bg-stone-100 hover:text-stone-900',
  danger: 'border-transparent bg-red-700 text-white hover:bg-red-800',
};

const SIZES: Record<ButtonSize, { text: string; icon: string }> = {
  sm: { text: 'h-8 px-3 text-sm', icon: 'size-8' },
  md: { text: 'h-10 px-4 text-sm', icon: 'size-10' },
  lg: { text: 'h-12 px-6 text-base', icon: 'size-12' },
};

/** Lớp của nút; dùng chung cho Button, ButtonLink và chỗ nào cần thẻ khác trông như nút. */
export function buttonClass({ variant = 'secondary', size = 'md', iconOnly }: ButtonLookProps, extra?: string) {
  return cx(BASE, VARIANTS[variant], iconOnly ? SIZES[size].icon : SIZES[size].text, extra);
}

function ButtonContent({ icon, iconOnly, children }: ButtonLookProps & { children?: ReactNode }) {
  return (
    <>
      {icon}
      {iconOnly ? <span className="sr-only">{children}</span> : children}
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
      <ButtonContent icon={loading ? <Loader2 className="animate-spin" size={16} aria-hidden="true" /> : icon} iconOnly={iconOnly}>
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
