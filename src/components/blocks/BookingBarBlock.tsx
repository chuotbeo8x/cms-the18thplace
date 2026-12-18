import { blockFrame, sectionHeadClass, sectionLeadClass, sectionTitleClass, studioNoteClass } from '@/components/site-ui';
import { AvailabilitySearchWidget } from '@/components/AvailabilitySearchWidget';
import { bookingTimezone, todayIsoInTz } from '@/lib/format';
import { strProp, type BlockRenderProps } from './types';

export function BookingBarBlock({
  block,
  catalog,
  theme,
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

  const frame = blockFrame(block, theme);
  const compactFrame = blockFrame(block, theme, 'sm');
  const isFloatingBar = variant === 'floating' || variant === 'compact';

  if (catalog.locations.length === 0) {
    if (!isStudioPreview) return null;
    return (
      <section
        id={isFirstOfType ? 'tim-phong' : undefined}
        className={frame.section}
        aria-label="Thanh tìm phòng LOM"
      >
        <div className={frame.container}>
          <div className={studioNoteClass}>
            Thanh tìm phòng LOM sẽ tự hiển thị khi có cơ sở đang mở bán trên hệ thống LOM.
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      id={isFirstOfType ? 'tim-phong' : undefined}
      className={overlapsHero ? 'relative z-10 -mt-7 sm:-mt-12' : variant === 'compact' ? compactFrame.section : frame.section}
      aria-label="Tìm phòng trống và báo giá trực tiếp"
    >
      <div className={frame.container}>
        {variant === 'card' && (
          <div className={sectionHeadClass}>
            <div>
              <h2 className={sectionTitleClass}>{title}</h2>
              {subtitle && <p className={sectionLeadClass}>{subtitle}</p>}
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
