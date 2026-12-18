import Link from 'next/link';
import { StatusPage } from '@/components/SiteSection';
import { buttonClass } from '@/components/site-ui';

export default function NotFoundPage() {
  return (
    <StatusPage
      data-page-not-found="true"
      eyebrow="404"
      title="Trang bạn tìm không tồn tại"
      text="Đường dẫn có thể đã thay đổi hoặc phòng, bài viết hiện không còn mở công khai."
      actions={
        <>
          <Link href="/" className={buttonClass('primary')}>
            Về trang chủ
          </Link>
          <Link href="/phong" className={buttonClass('secondary')}>
            Xem danh sách phòng
          </Link>
        </>
      }
    />
  );
}
