import Link from 'next/link';

export default function NotFoundPage() {
  return (
    <main className="error-boundary-page" data-page-not-found="true">
      <span className="hero-eyebrow">404</span>
      <h1 className="section-title" style={{ margin: 0 }}>
        Trang bạn tìm không tồn tại
      </h1>
      <p className="section-subtitle" style={{ margin: 0 }}>
        Đường dẫn có thể đã thay đổi hoặc phòng, bài viết hiện không còn mở công khai.
      </p>
      <div className="error-boundary-actions">
        <Link href="/" className="btn btn-primary">
          Về trang chủ
        </Link>
        <Link href="/phong" className="btn btn-secondary">
          Xem danh sách phòng
        </Link>
      </div>
    </main>
  );
}
