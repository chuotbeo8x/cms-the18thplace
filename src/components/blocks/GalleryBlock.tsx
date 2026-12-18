import { SectionHeading, StudioEmptyNote } from '@/components/SiteSection';
import { blockFrame, cardClass, coverImageClass, imageTagClass, mutedClass } from '@/components/site-ui';
import { cx } from '@/lib/cx';
import { sanitizeUrl } from '@/lib/format';
import { arrProp, strProp, type BlockRenderProps } from './types';

interface GalleryItem {
  id: string;
  imageUrl: string;
  caption?: string;
  tag?: string;
}

export function GalleryBlock({ block, theme, isStudioPreview }: BlockRenderProps) {
  const { props, variant } = block;
  const frame = blockFrame(block, theme);
  const title = strProp(props, 'title');
  const subtitle = strProp(props, 'subtitle');
  const items = arrProp<GalleryItem>(props, 'items')
    .map((item, idx) => ({
      id: item?.id || `gal_${idx}`,
      imageUrl: sanitizeUrl(item?.imageUrl),
      caption: typeof item?.caption === 'string' ? item.caption.trim() : '',
      tag: typeof item?.tag === 'string' ? item.tag.trim() : '',
    }))
    .filter((item) => Boolean(item.imageUrl));

  if (items.length === 0) {
    if (!isStudioPreview) return null;
    return (
      <section className={frame.section}>
        <div className={frame.container}>
          <SectionHeading title={title} />
          <StudioEmptyNote>Album ảnh đang trống — thêm ảnh ở bảng Thuộc tính bên phải.</StudioEmptyNote>
        </div>
      </section>
    );
  }

  const gridClass =
    variant === 'grid_3'
      ? 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3'
      : variant === 'masonry_strip'
        ? 'gap-5 sm:columns-2 lg:columns-3'
        : 'grid gap-5 md:grid-cols-3';

  return (
    <section className={frame.section}>
      <div className={frame.container}>
        <SectionHeading title={title} subtitle={subtitle} />

        <div className={gridClass}>
          {items.map((item, idx) => (
            <figure
              key={item.id}
              className={cx(
                cardClass,
                'group flex flex-col rounded-xl',
                variant === 'masonry_strip' && 'mb-5 break-inside-avoid',
                variant === 'bento' && idx === 0 && 'md:col-span-2 md:row-span-2',
              )}
            >
              <div
                className={cx(
                  'relative aspect-4/3 overflow-hidden bg-base-100 dark:bg-base-800',
                  variant === 'bento' && idx === 0 && 'md:aspect-auto md:min-h-100 md:flex-1',
                )}
              >
                <img
                  src={item.imageUrl}
                  alt={item.caption || title || `Ảnh ${idx + 1}`}
                  className={cx(coverImageClass, 'transition-transform duration-300 group-hover:scale-103')}
                />
                {item.tag && <span className={cx(imageTagClass, 'absolute top-3 left-3')}>{item.tag}</span>}
              </div>
              {item.caption && <figcaption className={cx('px-4 py-3 text-sm', mutedClass)}>{item.caption}</figcaption>}
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
