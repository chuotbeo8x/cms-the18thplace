import { Quote, Star } from 'lucide-react';
import { SectionHeading, StudioEmptyNote } from '@/components/SiteSection';
import { blockFrame, codeTagClass, mutedClass, surfaceClass } from '@/components/site-ui';
import { cx } from '@/lib/cx';
import { arrProp, strProp, type BlockRenderProps } from './types';

interface TestimonialItem {
  id: string;
  quote: string;
  author?: string;
  roleOrStay?: string;
  locationCode?: string;
  rating?: number;
}

function RatingStars({ rating }: { rating: number }) {
  const safeRating = Math.min(5, Math.max(1, Math.round(rating || 5)));
  return (
    <div className="inline-flex gap-0.5" aria-label={`Đánh giá ${safeRating} trên 5 sao`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          size={14}
          aria-hidden="true"
          className={i < safeRating ? 'text-accent-600 dark:text-accent-400' : 'text-base-300 dark:text-base-700'}
          fill={i < safeRating ? 'currentColor' : 'none'}
        />
      ))}
    </div>
  );
}

function AuthorRow({ item, showCode }: { item: TestimonialItem; showCode: boolean }) {
  return (
    <figcaption className="flex items-center justify-between gap-3 border-t border-base-200 pt-3 dark:border-base-800">
      <div>
        <strong className="text-sm text-base-900 dark:text-base-50">{item.author || 'Khách lưu trú'}</strong>
        {item.roleOrStay && <div className={cx('text-xs', mutedClass)}>{item.roleOrStay}</div>}
      </div>
      {showCode && item.locationCode && <span className={codeTagClass}>{item.locationCode}</span>}
    </figcaption>
  );
}

const cardFigureClass = cx(surfaceClass, 'flex flex-col gap-3.5 rounded-xl p-6 shadow-xs');
const quoteClass = 'flex-1 text-[0.94rem] leading-relaxed text-base-900 dark:text-base-100';
const gridClass = 'grid gap-5 md:grid-cols-3';

export function TestimonialsBlock({ block, theme, isStudioPreview }: BlockRenderProps) {
  const { props, variant } = block;
  const frame = blockFrame(block, theme);
  const title = strProp(props, 'title');
  const subtitle = strProp(props, 'subtitle');
  const items = arrProp<TestimonialItem>(props, 'items').filter(
    (item) => item && typeof item.quote === 'string' && item.quote.trim().length > 0,
  );

  if (items.length === 0) {
    if (!isStudioPreview) return null;
    return (
      <section className={frame.section}>
        <div className={frame.container}>
          <SectionHeading title={title} className="mb-3" />
          <StudioEmptyNote>Chưa có đánh giá khách hàng nào — thêm đánh giá ở bảng Thuộc tính bên phải.</StudioEmptyNote>
        </div>
      </section>
    );
  }

  if (variant === 'spotlight_quote') {
    const [lead, ...rest] = items;
    return (
      <section className={frame.section}>
        <div className={frame.container}>
          <SectionHeading title={title} subtitle={subtitle} />
          <div className="flex flex-col gap-6">
            <figure className="flex flex-col gap-4 rounded-2xl border border-base-200 bg-base-100 p-7 sm:p-12 dark:border-base-800 dark:bg-base-900">
              <Quote size={32} aria-hidden="true" className="text-accent-600 opacity-70 dark:text-accent-400" />
              <RatingStars rating={lead.rating ?? 5} />
              <blockquote className="font-heading text-xl leading-normal text-base-900 sm:text-2xl dark:text-base-50">
                “{lead.quote}”
              </blockquote>
              <AuthorRow item={lead} showCode />
            </figure>

            {rest.length > 0 && (
              <div className={gridClass}>
                {rest.map((item, idx) => (
                  <figure key={item.id || `rev_${idx}`} className={cardFigureClass}>
                    <RatingStars rating={item.rating ?? 5} />
                    <blockquote className={quoteClass}>“{item.quote}”</blockquote>
                    <AuthorRow item={item} showCode />
                  </figure>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className={frame.section}>
      <div className={frame.container}>
        <SectionHeading title={title} subtitle={subtitle} />
        <div className={gridClass}>
          {items.map((item, idx) => (
            <figure key={item.id || `rev_${idx}`} className={cardFigureClass}>
              <div className="flex items-center justify-between gap-2">
                <RatingStars rating={item.rating ?? 5} />
                {item.locationCode && <span className={codeTagClass}>{item.locationCode}</span>}
              </div>
              <blockquote className={quoteClass}>“{item.quote}”</blockquote>
              <AuthorRow item={item} showCode={false} />
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
