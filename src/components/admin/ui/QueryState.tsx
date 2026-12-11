'use client';

import type { ReactNode } from 'react';
import { CircleAlert, RotateCw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from './Button';

/** Khung xám theo hình nội dung khi đang tải, thay cho vòng quay cả trang. */
export function Skeleton({ lines = 3, height }: { lines?: number; height?: number }) {
  const t = useTranslations('admin.ui');
  return (
    <div className="aui-skeleton" role="status" aria-label={t('loading')}>
      {Array.from({ length: lines }, (_, index) => (
        <span key={index} className="aui-skeleton__line" style={height ? { height } : undefined} />
      ))}
    </div>
  );
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="aui-state">
      <p className="aui-state__title">{title}</p>
      {description ? <p className="aui-state__text">{description}</p> : null}
      {action}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const t = useTranslations('admin.ui');
  return (
    <div className="aui-state aui-state--error" role="alert">
      <CircleAlert size={24} aria-hidden="true" />
      <p className="aui-state__title">{message}</p>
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
