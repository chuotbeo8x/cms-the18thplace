'use client';

import { useTranslations } from 'next-intl';
import { AdminApiError } from '@/lib/admin-api';
import type adminVi from '@/locales/vi/admin.json';

type AdminErrorKey = keyof (typeof adminVi)['errors'];

/**
 * Đổi lỗi bất kỳ thành câu dễ hiểu từ file ngôn ngữ (admin.errors.<mã>).
 * Mã chưa có câu riêng thì dùng câu chung, không hiện chữ kỹ thuật.
 */
export function useAdminErrorMessage() {
  const t = useTranslations('admin.errors');
  return (error: unknown): string => {
    const code = error instanceof AdminApiError ? error.code : 'unknown';
    // Mã lỗi đến từ máy chủ nên chỉ biết lúc chạy; t.has đã kiểm tra trước khi dịch.
    const key = code as AdminErrorKey;
    return t.has(key) ? t(key) : t('generic');
  };
}
