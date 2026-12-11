import { notFound } from 'next/navigation';
import { UiKitShowcase } from '@/components/admin/kit/UiKitShowcase';

export const dynamic = 'force-dynamic';

/** Trang mẫu bày mọi thành phần admin để kiểm tra bằng mắt. Không có trên bản chạy thật. */
function isUiKitEnabled(): boolean {
  return process.env.NODE_ENV !== 'production' || process.env.VERCEL_ENV === 'preview';
}

export default function UiKitPage() {
  if (!isUiKitEnabled()) notFound();
  return <UiKitShowcase />;
}
