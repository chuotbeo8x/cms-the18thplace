import Link from 'next/link';
import { SafeMarkdown } from '@/components/SafeMarkdown';
import { blockFrame, coverImageClass, mutedClass, sectionTitleClass } from '@/components/site-ui';
import { cx } from '@/lib/cx';
import { formatWeekendDays, sanitizeUrl } from '@/lib/format';
import { boolProp, rawStrProp, strProp, type BlockRenderProps } from './types';

export function StoryBlock({
  block,
  theme,
  catalog,
  siteConfig,
  locationScope,
  isFirstOfType = true,
}: BlockRenderProps) {
  const { props, variant } = block;
  const frame = blockFrame(block, theme, 'lg');

  const title = strProp(props, 'title', siteConfig.storyTitle || 'Câu chuyện thương hiệu');
  const markdown = rawStrProp(props, 'markdown').trim() || siteConfig.storyMarkdown;
  const showLocations = boolProp(props, 'showLocations', true);
  const photo =
    sanitizeUrl(strProp(props, 'imageUrl')) ||
    locationScope?.coverImageUrl ||
    catalog.locations[1]?.coverImageUrl ||
    catalog.spaces[1]?.primaryImageUrl ||
    catalog.locations[0]?.coverImageUrl ||
    siteConfig.heroImageUrl ||
    '/images/room-garden.jpg';

  const locationsBlock =
    showLocations && catalog.locations.length > 0 ? (
      <div className="mt-7 flex flex-col gap-3.5 text-left">
        {catalog.locations.map((loc) => (
          <Link
            key={loc.id}
            href={`/co-so/${encodeURIComponent(loc.code.toLowerCase())}`}
            className="flex items-start gap-3 transition-opacity hover:opacity-80"
          >
            <span className="min-w-14 flex-none rounded bg-brand-800 px-2.5 py-1 text-center text-xs font-semibold text-brand-50 dark:bg-brand-300 dark:text-brand-950">
              {loc.code}
            </span>
            <div className={cx('text-sm leading-snug tabular-nums', mutedClass)}>
              <div className="font-semibold text-base-900 dark:text-base-50">{loc.name}</div>
              <div>
                Nhận phòng {loc.defaultCheckInTime} – Trả phòng {loc.defaultCheckOutTime} · Cuối tuần:{' '}
                {formatWeekendDays(loc.weekendDays)}
              </div>
            </div>
          </Link>
        ))}
      </div>
    ) : null;

  const heading = <h2 className={sectionTitleClass}>{title}</h2>;
  const body = <SafeMarkdown markdown={markdown} className={cx('mt-5', mutedClass)} />;
  const sectionId = isFirstOfType ? 'co-so' : undefined;

  if (variant === 'centered_editorial') {
    return (
      <section id={sectionId} className={frame.section}>
        <div className={frame.container}>
          <div className="mx-auto max-w-3xl text-center">
            {heading}
            <div className="mx-auto max-w-prose text-left">{body}</div>
            <div className="mt-8 aspect-video overflow-hidden rounded-2xl border border-base-200 dark:border-base-800">
              <img src={photo} alt={title} className={coverImageClass} />
            </div>
            {locationsBlock && <div className="mt-6">{locationsBlock}</div>}
          </div>
        </div>
      </section>
    );
  }

  const isPhotoLeft = variant === 'photo_left';

  return (
    <section id={sectionId} className={frame.section}>
      <div className={frame.container}>
        <div
          className={cx(
            'grid items-center gap-10 lg:gap-18',
            isPhotoLeft ? 'lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)]' : 'lg:grid-cols-[minmax(0,30rem)_minmax(0,1fr)]',
          )}
        >
          <div className="min-w-0">
            {heading}
            {body}
            {locationsBlock}
          </div>

          <div
            className={cx(
              'h-80 w-full overflow-hidden rounded-2xl bg-base-100 sm:h-[30rem] dark:bg-base-900',
              isPhotoLeft && 'lg:order-first',
            )}
            id={isFirstOfType ? 'storyParallaxFrame' : undefined}
          >
            <img
              src={photo}
              alt={title}
              className="h-[calc(100%+2.5rem)] w-full object-cover will-change-transform motion-reduce:transform-none!"
              id={isFirstOfType ? 'storyParallaxImg' : undefined}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
