'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { StatusPage } from '@/components/SiteSection';
import { buttonClass } from '@/components/site-ui';

interface RouteErrorProps {
  error: Error & { digest?: string };
  retry?: () => void;
  reset?: () => void;
}

export default function RouteError({ error, retry, reset }: RouteErrorProps) {
  useEffect(() => {
    console.error('[cms] route error boundary:', error?.digest ?? error?.message ?? 'unknown');
  }, [error]);

  const handleRetry = retry ?? reset;

  return (
    <StatusPage
      role="alert"
      eyebrow="Sự cố tạm thời"
      title="Không thể tải trang lúc này"
      text="Hệ thống vừa gặp trục trặc khi xử lý yêu cầu. Bạn có thể thử tải lại hoặc quay về trang chủ."
      actions={
        <>
          {handleRetry ? (
            <button type="button" className={buttonClass('primary')} onClick={() => handleRetry()}>
              Thử lại
            </button>
          ) : null}
          <Link href="/" className={buttonClass('secondary')}>
            Về trang chủ
          </Link>
        </>
      }
    />
  );
}
