'use client';

import { useEffect } from 'react';

interface GlobalErrorProps {
  error: Error & { digest?: string };
  retry?: () => void;
  reset?: () => void;
}

export default function GlobalError({ error, retry, reset }: GlobalErrorProps) {
  useEffect(() => {
    console.error('[cms] global error boundary:', error?.digest ?? error?.message ?? 'unknown');
  }, [error]);

  const handleRetry = retry ?? reset;

  return (
    <html lang="vi">
      <body
        style={{
          margin: 0,
          fontFamily: 'system-ui, -apple-system, sans-serif',
          background: '#fbfaf7',
          color: '#1c1f1d',
        }}
      >
        <main
          role="alert"
          style={{
            minHeight: '100vh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            padding: '2rem 1.25rem',
            gap: '0.85rem',
            maxWidth: '520px',
            marginInline: 'auto',
          }}
        >
          <h1 style={{ margin: 0, fontSize: '1.6rem' }}>Hệ thống đang gặp sự cố</h1>
          <p style={{ margin: 0, color: '#555c57', lineHeight: 1.6 }}>
            Rất tiếc đã xảy ra lỗi ngoài ý muốn. Vui lòng thử tải lại trang hoặc quay về trang chủ.
          </p>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
            {handleRetry ? (
              <button
                type="button"
                onClick={() => handleRetry()}
                style={{
                  padding: '0.65rem 1.25rem',
                  borderRadius: '8px',
                  border: 'none',
                  background: '#234232',
                  color: '#ffffff',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Thử lại
              </button>
            ) : null}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/"
              style={{
                padding: '0.65rem 1.25rem',
                borderRadius: '8px',
                border: '1px solid #d4d1c9',
                color: '#1c1f1d',
                textDecoration: 'none',
                fontWeight: 500,
              }}
            >
              Về trang chủ
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
