'use client';

import Link from 'next/link';
import { useEffect } from 'react';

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
    <main className="error-boundary-page" role="alert">
      <span className="hero-eyebrow">Sự cố tạm thời</span>
      <h1 className="section-title" style={{ margin: 0 }}>
        Không thể tải trang lúc này
      </h1>
      <p className="section-subtitle" style={{ margin: 0 }}>
        Hệ thống vừa gặp trục trặc khi xử lý yêu cầu. Bạn có thể thử tải lại hoặc quay về trang chủ.
      </p>
      <div className="error-boundary-actions">
        {handleRetry ? (
          <button type="button" className="btn btn-primary" onClick={() => handleRetry()}>
            Thử lại
          </button>
        ) : null}
        <Link href="/" className="btn btn-secondary">
          Về trang chủ
        </Link>
      </div>
    </main>
  );
}
