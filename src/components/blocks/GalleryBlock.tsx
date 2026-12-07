import { sanitizeUrl } from '@/lib/format';
import { arrProp, strProp, type BlockRenderProps } from './types';

interface GalleryItem {
  id: string;
  imageUrl: string;
  caption?: string;
  tag?: string;
}

export function GalleryBlock({ block, isStudioPreview }: BlockRenderProps) {
  const { props, variant } = block;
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
      <section className="section-block">
        <div className="container">
          {title && <h2 className="editorial-section-heading">{title}</h2>}
          <div className="blk-empty-studio-note" style={{ marginTop: '0.75rem' }}>
            Album ảnh đang trống — thêm ảnh ở bảng Thuộc tính bên phải.
          </div>
        </div>
      </section>
    );
  }

  const gridClass =
    variant === 'grid_3'
      ? 'blk-gallery-grid3'
      : variant === 'masonry_strip'
        ? 'blk-gallery-masonry'
        : 'blk-gallery-bento';

  return (
    <section className="section-block">
      <div className="container">
        {(title || subtitle) && (
          <div className="section-header">
            <div>
              {title && <h2 className="editorial-section-heading">{title}</h2>}
              {subtitle && <p className="section-subtitle">{subtitle}</p>}
            </div>
          </div>
        )}

        <div className={gridClass}>
          {items.map((item, idx) => (
            <figure
              key={item.id}
              className={`blk-gallery-card${variant === 'bento' && idx === 0 ? ' is-bento-lead' : ''}`}
            >
              <div className="blk-gallery-photo">
                <img src={item.imageUrl} alt={item.caption || title || `Ảnh ${idx + 1}`} />
                {item.tag && <span className="blk-gallery-tag">{item.tag}</span>}
              </div>
              {item.caption && <figcaption className="blk-gallery-caption">{item.caption}</figcaption>}
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
