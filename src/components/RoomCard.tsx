import Link from 'next/link';
import { formatCurrency, translateSpaceType } from '@/lib/format';
import type { MergedSpace } from '@/lib/types';

interface RoomCardProps {
  space: MergedSpace;
  themeQuery?: string | null;
}

export function RoomCard({ space, themeQuery }: RoomCardProps) {
  const suffix = themeQuery ? `?theme=${encodeURIComponent(themeQuery)}` : '';
  const summaryText =
    space.editorial?.subtitle || space.description || 'Không gian nghỉ dưỡng mở đặt trực tiếp theo bảng giá LOM.';

  return (
    <article className="editorial-card">
      <Link href={`/phong/${encodeURIComponent(space.slug)}${suffix}`} className="card-media">
        <img src={space.primaryImageUrl} alt={space.displayName} />
        <span className="card-tag">
          {space.locationCode} · {space.code}
        </span>
      </Link>

      <div className="card-body">
        <div className="card-meta">
          <span>{space.locationName}</span>
          <span>•</span>
          <span>{translateSpaceType(space.type)}</span>
          <span>•</span>
          <span className="tabular-nums">Tối đa {space.capacity} khách</span>
        </div>

        <h3 className="card-title">
          <Link href={`/phong/${encodeURIComponent(space.slug)}${suffix}`}>{space.displayName}</Link>
        </h3>

        <p className="card-excerpt">{summaryText}</p>

        <div className="chip-list">
          {(space.editorial?.highlights?.length ? space.editorial.highlights : space.amenities)
            .slice(0, 3)
            .map((item) => (
              <span key={item} className="chip">
                {item}
              </span>
            ))}
        </div>

        <div className="card-footer-price">
          <div>
            <div className="price-figure tabular-nums">
              {formatCurrency(space.nightlyRate, space.currency)}{' '}
              <span className="price-sub" style={{ fontWeight: 400 }}>/ đêm</span>
            </div>
            <div className="price-sub tabular-nums">
              Cuối tuần: {formatCurrency(space.weekendRate, space.currency)} · Chuẩn {space.includedGuests} khách
            </div>
          </div>

          <Link
            href={`/phong/${encodeURIComponent(space.slug)}${suffix}`}
            className="btn btn-primary"
          >
            Xem & Đặt phòng
          </Link>
        </div>
      </div>
    </article>
  );
}
