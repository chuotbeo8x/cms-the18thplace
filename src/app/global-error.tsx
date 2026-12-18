'use client';

import { useEffect } from 'react';
// Trang lỗi gốc thay cả layout gốc nên tự nạp kiểu dáng.
import '@/styles/site.css';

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
      <body className="bg-stone-50 font-sans text-stone-900 antialiased">
        <main
          role="alert"
          className="mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center gap-3.5 px-5 py-8 text-center"
        >
          <h1 className="text-2xl font-semibold">Hệ thống đang gặp sự cố</h1>
          <p className="leading-relaxed text-stone-600">
            Rất tiếc đã xảy ra lỗi ngoài ý muốn. Vui lòng thử tải lại trang hoặc quay về trang chủ.
          </p>
          <div className="mt-2 flex flex-wrap justify-center gap-3">
            {handleRetry ? (
              <button
                type="button"
                onClick={() => handleRetry()}
                className="cursor-pointer rounded-lg bg-emerald-900 px-5 py-2.5 font-semibold text-white hover:bg-emerald-950"
              >
                Thử lại
              </button>
            ) : null}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/"
              className="rounded-lg border border-stone-300 px-5 py-2.5 font-medium text-stone-900 hover:bg-stone-100"
            >
              Về trang chủ
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
