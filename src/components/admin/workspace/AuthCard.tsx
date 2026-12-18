import type { ReactNode } from 'react';
import { Lock } from 'lucide-react';
import { Panel } from '@/components/admin/ui';

/** Khung giữa màn hình cho trang đăng nhập và trang báo cần đăng nhập. */
export function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-stone-50 p-4 font-sans text-base text-stone-900">
      <Panel className="w-full max-w-sm">
        <h1 className="flex items-center gap-2 text-xl font-semibold">
          <Lock size={20} aria-hidden="true" />
          {title}
        </h1>
        {children}
      </Panel>
    </div>
  );
}

/** Câu giới thiệu ngắn dưới tiêu đề khung đăng nhập. */
export function AuthIntro({ children }: { children: ReactNode }) {
  return <p className="text-sm text-stone-600">{children}</p>;
}
