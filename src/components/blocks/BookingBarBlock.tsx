import { AvailabilitySearchWidget } from '@/components/AvailabilitySearchWidget';
import { bookingTimezone, todayIsoInTz } from '@/lib/format';
import { strProp, type BlockRenderProps } from './types';

export function BookingBarBlock({
  block,
  catalog,
  locationScope,
  prevVisibleBlock,
  isFirstOfType = true,
  isStudioPreview,
}: BlockRenderProps) {
  const { props, variant } = block;
  const title = strProp(props, 'title', 'Tìm phòng trống & nhận báo giá chuẩn');
  const subtitle = strProp(props, 'subtitle');
  const defaultLocationCode = strProp(props, 'defaultLocationCode') || locationScope?.code || '';

  const overlapsHero =
    variant === 'floating' &&
    prevVisibleBlock?.type === 'hero' &&
    prevVisibleBlock.variant === 'full_bleed';

  const isFloatingBar = variant === 'floating' || variant === 'compact';

  if (catalog.locations.length === 0) {
    if (!isStudioPreview) return null;
    return (
      <section
        id={isFirstOfType ? 'tim-phong' : undefined}
        className="section-block"
        aria-label="Thanh tìm phòng LOM"
      >
        <div className="container">
          <div className="blk-empty-studio-note">
            Thanh tìm phòng LOM sẽ tự hiển thị khi có cơ sở đang mở bán trên hệ thống LOM.
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      id={isFirstOfType ? 'tim-phong' : undefined}
      className={
        overlapsHero
          ? 'editorial-booking-section'
          : variant === 'compact'
            ? 'blk-booking-compact-section'
            : 'section-block'
      }
      aria-label="Tìm phòng trống và báo giá trực tiếp"
    >
      <div className="container">
        {variant === 'card' && (
          <div className="section-header">
            <div>
              <h2 className="editorial-section-heading">{title}</h2>
              {subtitle && <p className="section-subtitle">{subtitle}</p>}
            </div>
          </div>
        )}
        <AvailabilitySearchWidget
          locations={catalog.locations}
          spaces={catalog.spaces}
          floating={isFloatingBar}
          compact={variant === 'compact'}
          defaultLocationCode={defaultLocationCode}
          todayIso={todayIsoInTz(bookingTimezone(catalog.locations, defaultLocationCode))}
        />
      </div>
    </section>
  );
}
