import { ArrowRight } from 'lucide-react';
import { SmartLink } from '@/components/SiteSection';
import {
  blockFrame,
  buttonClass,
  containerClass,
  displayTitleClass,
  eyebrowClass,
  metaClass,
  mutedClass,
  surfaceClass,
} from '@/components/site-ui';
import { cx } from '@/lib/cx';
import { formatWeekendDays, sanitizeUrl } from '@/lib/format';
import { numProp, resolveBlockLink, strProp, type BlockRenderProps } from './types';

/** Lớp phủ tối trên ảnh nền, đậm nhạt theo tuỳ chọn của khối. */
function scrimGradient(overlayOpacity: number) {
  const share = overlayOpacity / 100;
  const stop = (value: number) => `color-mix(in oklab, var(--color-stone-950) ${Math.round(value * 100)}%, transparent)`;
  const top = Math.max(0.18, share * 0.72);
  const mid = Math.max(0.08, share * 0.35);
  const bottom = Math.min(0.88, Math.max(0.35, share * 1.25));
  return `linear-gradient(to bottom, ${stop(top)} 0%, ${stop(mid)} 42%, ${stop(bottom)} 100%)`;
}

export function HeroBlock({ block, theme, catalog, siteConfig, locationScope, overlayHeader }: BlockRenderProps) {
  const { props, variant } = block;

  const badge = strProp(
    props,
    'badge',
    locationScope ? `Cơ sở ${locationScope.code} · ${locationScope.type}` : siteConfig.heroBadge,
  );
  const title = strProp(props, 'title', locationScope ? locationScope.name : siteConfig.heroTitle || siteConfig.brandName);
  const subtitle = strProp(props, 'subtitle', locationScope ? locationScope.description : siteConfig.heroSubtitle);
  const imageUrl =
    sanitizeUrl(strProp(props, 'imageUrl')) ||
    locationScope?.coverImageUrl ||
    siteConfig.heroImageUrl ||
    '/images/hero-courtyard.jpg';

  const primaryText = strProp(props, 'primaryCtaText');
  const primaryLink = resolveBlockLink(props.primaryCtaHref);

  const rawSecondaryText = strProp(props, 'secondaryCtaText');
  const secondaryLink = resolveBlockLink(props.secondaryCtaHref);
  const secondaryText =
    rawSecondaryText ||
    (secondaryLink.href && catalog.spaces.length > 0 ? `Xem ${catalog.spaces.length} phòng đang mở` : '');

  const overlayOpacity = Math.min(85, Math.max(0, numProp(props, 'overlayOpacity', 52)));
  const isCentered = props.align === 'center';

  const actions = (primaryClass: string, secondaryClass: string) =>
    (primaryText && primaryLink.href) || (secondaryText && secondaryLink.href) ? (
      <div className={cx('mt-2 flex flex-wrap items-center gap-3', isCentered && 'justify-center')}>
        {primaryText && primaryLink.href && (
          <SmartLink link={primaryLink} className={cx(primaryClass, 'group')}>
            <span>{primaryText}</span>
            <ArrowRight
              size={15}
              aria-hidden="true"
              className="transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
            />
          </SmartLink>
        )}
        {secondaryText && secondaryLink.href && (
          <SmartLink link={secondaryLink} className={secondaryClass}>
            {secondaryText}
          </SmartLink>
        )}
      </div>
    ) : null;

  const titleSizeClass = 'font-heading text-4xl leading-tight tracking-tight text-balance sm:text-5xl';

  if (variant === 'split_editorial') {
    const frame = blockFrame(block, theme, 'sm');
    return (
      <section className={frame.section} aria-label={title}>
        <div className={frame.container}>
          <div className={cx(surfaceClass, 'grid overflow-hidden rounded-2xl shadow-sm lg:min-h-[30rem] lg:grid-cols-[1.05fr_1fr]')}>
            <div className={cx('flex flex-col justify-center gap-4 p-8 lg:p-13', isCentered && 'items-center text-center')}>
              {badge && <span className={eyebrowClass}>{badge}</span>}
              <h1 className={cx(titleSizeClass, 'text-base-900 dark:text-base-50')}>{title}</h1>
              {subtitle && <p className={cx('max-w-prose text-lg', mutedClass)}>{subtitle}</p>}

              {locationScope && (
                <div className={cx('flex flex-col gap-1 pt-1 text-xs', mutedClass)}>
                  <div>
                    Địa chỉ: {locationScope.address} · Giờ nhận/trả: {locationScope.defaultCheckInTime} /{' '}
                    {locationScope.defaultCheckOutTime}
                  </div>
                  <div>
                    Áp dụng giá cuối tuần: <strong>{formatWeekendDays(locationScope.weekendDays)}</strong>
                  </div>
                </div>
              )}

              {actions(buttonClass('primary'), buttonClass('secondary'))}
            </div>

            <div className="relative min-h-72 bg-base-100 dark:bg-base-800">
              <img src={imageUrl} alt={title} className="absolute inset-0 size-full object-cover" />
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (variant === 'minimal_compact') {
    const frame = blockFrame(block, theme, 'lg');
    return (
      <section className={cx(frame.section, 'border-b border-base-200 dark:border-base-800')} aria-label={title}>
        <div className={frame.container}>
          <div className={cx('flex max-w-3xl flex-col gap-3.5', isCentered && 'mx-auto items-center text-center')}>
            {badge && <span className={eyebrowClass}>{badge}</span>}
            <h1 className={cx(titleSizeClass, 'text-base-900 dark:text-base-50')}>{title}</h1>
            {subtitle && <p className={cx('max-w-prose text-lg', mutedClass)}>{subtitle}</p>}

            {locationScope && (
              <div className={cx('flex flex-wrap gap-2', metaClass)}>
                <span>{locationScope.address}</span>
                <span aria-hidden="true">&bull;</span>
                <span>
                  Nhận/trả {locationScope.defaultCheckInTime} – {locationScope.defaultCheckOutTime}
                </span>
              </div>
            )}

            {actions(buttonClass('primary'), buttonClass('secondary'))}
          </div>
        </div>
      </section>
    );
  }

  // Mặc định: ảnh tràn toàn khung
  return (
    <section
      className="relative isolate flex min-h-[37.5rem] w-full flex-col overflow-hidden bg-stone-900 md:min-h-[46rem]"
      aria-label={`Giới thiệu ${title}`}
    >
      <img src={imageUrl} alt={title} className="absolute inset-0 -z-10 size-full object-cover" />
      <div
        className="pointer-events-none absolute inset-0 -z-10"
        aria-hidden="true"
        style={{ backgroundImage: scrimGradient(overlayOpacity) }}
      />

      {overlayHeader}

      <div
        className={cx(
          containerClass(block.style?.containerWidth),
          'flex flex-1 items-end pt-16 pb-18 md:pb-25',
          isCentered && 'justify-center text-center',
        )}
      >
        <div className={cx('max-w-3xl text-stone-50', isCentered && 'mx-auto flex flex-col items-center')}>
          {badge && (
            <span className="mb-3.5 inline-block rounded-full border border-white/30 bg-white/15 px-3 py-1 text-xs font-medium tracking-wide backdrop-blur-sm">
              {badge}
            </span>
          )}
          <h1 className={cx(displayTitleClass, 'text-stone-50')}>{title}</h1>
          {subtitle && <p className="mt-4 max-w-prose leading-relaxed text-stone-50/90">{subtitle}</p>}

          <div className="mt-4">{actions(buttonClass('photo'), buttonClass('photoGhost'))}</div>
        </div>
      </div>
    </section>
  );
}
