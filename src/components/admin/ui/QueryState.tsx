'use client';

import type { ReactNode } from 'react';
import { CircleAlert, RotateCw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from './Button';

/** Khung xám theo hình nội dung khi đang tải, thay cho vòng quay cả trang. */
export function Skeleton({ lines = 3, height }: { lines?: number; height?: number }) {
  const t = useTranslations('admin.ui');
  return (
    <div className="flex flex-col gap-3" role="status" aria-label={t('loading')}>
      {Array.from({ length: lines }, (_, index) => (
        <span key={index} className="h-4 animate-pulse rounded bg-stone-200 last:w-2/3" style={height ? { height } : undefined} />
      ))}
    </div>
  );
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-stone-300 px-4 py-10 text-center">
      <p className="text-sm font-semibold text-stone-900">{title}</p>
      {description ? <p className="max-w-sm text-sm text-stone-500">{description}</p> : null}
      {action}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const t = useTranslations('admin.ui');
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-10 text-center text-red-800" role="alert">
      <CircleAlert size={24} aria-hidden="true" />
      <p className="text-sm font-semibold text-stone-900">{message}</p>
      {onRetry ? (
        <Button icon={<RotateCw size={16} aria-hidden="true" />} onClick={onRetry}>
          {t('retry')}
        </Button>
      ) : null}
    </div>
  );
}

export interface QueryStateProps {
  loading: boolean;
  error?: string | null;
  empty?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  onRetry?: () => void;
  skeletonLines?: number;
  children: ReactNode;
}

/** Một chỗ lo cả bốn trạng thái: đang tải, lỗi, trống, có dữ liệu. */
export function QueryState({
  loading,
  error,
  empty,
  emptyTitle,
  emptyDescription,
  emptyAction,
  onRetry,
  skeletonLines,
  children,
}: QueryStateProps) {
  if (loading) return <Skeleton lines={skeletonLines} />;
  if (error) return <ErrorState message={error} onRetry={onRetry} />;
  if (empty && emptyTitle) return <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />;
  return <>{children}</>;
}
