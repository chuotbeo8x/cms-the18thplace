import type React from 'react';
import Link from 'next/link';
import { cx } from '@/lib/cx';
import { formatCurrency, translateSpaceType } from '@/lib/format';
import type { MergedSpace } from '@/lib/types';
import {
  buttonClass,
  cardClass,
  cardTitleClass,
  chipClass,
  coverImageClass,
  imageTagClass,
  metaClass,
  mutedClass,
  priceClass,
  zoomOnHoverClass,
} from './site-ui';

function roomHref(space: MergedSpace) {
  return `/phong/${encodeURIComponent(space.slug)}`;
}

/** Dòng phụ của phòng: cơ sở, loại phòng, sức chứa. */
export function RoomMeta({ space }: { space: MergedSpace }) {
  return (
    <div className={cx('flex flex-wrap gap-x-3 gap-y-1', metaClass)}>
      <span>{space.locationName}</span>
      <span aria-hidden="true">•</span>
      <span>{translateSpaceType(space.type)}</span>
      <span aria-hidden="true">•</span>
      <span className="tabular-nums">Tối đa {space.capacity} khách</span>
    </div>
  );
}

/** Vài điểm nổi bật hoặc tiện ích của phòng. */
export function RoomChips({ space, limit }: { space: MergedSpace; limit: number }) {
  const items = (space.editorial?.highlights?.length ? space.editorial.highlights : space.amenities).slice(0, limit);
  if (items.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((item) => (
        <span key={item} className={chipClass}>
          {item}
        </span>
      ))}
    </div>
  );
}

/** Giá và nút đặt ở chân thẻ phòng. */
export function RoomPriceFooter({ space, ctaLabel }: { space: MergedSpace; ctaLabel: React.ReactNode }) {
  return (
    <div className="mt-auto flex items-end justify-between gap-3 border-t border-base-200 pt-3.5 dark:border-base-800">
      <div>
        <div className={priceClass}>
          {formatCurrency(space.nightlyRate, space.currency)}{' '}
          <span className={cx('text-xs font-normal', mutedClass)}>/ đêm</span>
        </div>
        <div className={cx('text-xs tabular-nums', mutedClass)}>
          Cuối tuần: {formatCurrency(space.weekendRate, space.currency)} · Chuẩn {space.includedGuests} khách
        </div>
      </div>
      <Link href={roomHref(space)} className={buttonClass('primary', 'sm', 'flex-none')}>
        {ctaLabel}
      </Link>
    </div>
  );
}

export function roomSummary(space: MergedSpace) {
  return space.editorial?.subtitle || space.description || 'Không gian nghỉ dưỡng mở đặt trực tiếp theo bảng giá LOM.';
}

interface RoomCardProps {
  space: MergedSpace;
}

export function RoomCard({ space }: RoomCardProps) {
  return (
    <article
      className={cx(
        cardClass,
        'group flex flex-col shadow-xs transition hover:-translate-y-0.5 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0',
      )}
    >
      <Link href={roomHref(space)} className="relative block aspect-3/2 overflow-hidden bg-base-100 dark:bg-base-800">
        <img src={space.primaryImageUrl} alt={space.displayName} className={cx(coverImageClass, zoomOnHoverClass)} />
        <span className={cx(imageTagClass, 'absolute top-3.5 left-3.5')}>
          {space.locationCode} · {space.code}
        </span>
      </Link>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <RoomMeta space={space} />
        <h3 className={cardTitleClass}>
          <Link href={roomHref(space)}>{space.displayName}</Link>
        </h3>
        <p className={cx('text-sm', mutedClass)}>{roomSummary(space)}</p>
        <RoomChips space={space} limit={3} />
        <RoomPriceFooter space={space} ctaLabel="Xem & Đặt phòng" />
      </div>
    </article>
  );
}
