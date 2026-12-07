import { Quote, Star } from 'lucide-react';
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
    <div className="blk-stars" aria-label={`Đánh giá ${safeRating} trên 5 sao`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          size={14}
          aria-hidden="true"
          className={i < safeRating ? 'blk-star is-filled' : 'blk-star'}
          fill={i < safeRating ? 'currentColor' : 'none'}
        />
      ))}
    </div>
  );
}

export function TestimonialsBlock({ block, isStudioPreview }: BlockRenderProps) {
  const { props, variant } = block;
  const title = strProp(props, 'title');
  const subtitle = strProp(props, 'subtitle');
  const items = arrProp<TestimonialItem>(props, 'items').filter(
    (item) => item && typeof item.quote === 'string' && item.quote.trim().length > 0,
  );

  if (items.length === 0) {
    if (!isStudioPreview) return null;
    return (
      <section className="section-block">
        <div className="container">
          {title && <h2 className="editorial-section-heading">{title}</h2>}
          <div className="blk-empty-studio-note" style={{ marginTop: '0.75rem' }}>
            Chưa có đánh giá khách hàng nào — thêm đánh giá ở bảng Thuộc tính bên phải.
          </div>
        </div>
      </section>
    );
  }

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

        {variant === 'spotlight_quote' ? (
          <div className="blk-testimonials-spotlight-wrap">
            {(() => {
              const lead = items[0];
              const rest = items.slice(1);
              return (
                <>
                  <figure className="blk-testimonial-spotlight">
                    <Quote size={32} aria-hidden="true" className="blk-quote-mark" />
                    <RatingStars rating={lead.rating ?? 5} />
                    <blockquote className="blk-testimonial-spotlight-quote">
                      “{lead.quote}”
                    </blockquote>
                    <figcaption className="blk-testimonial-author-row">
                      <div>
                        <strong className="blk-testimonial-author">{lead.author || 'Khách lưu trú'}</strong>
                        {lead.roleOrStay && (
                          <div className="blk-testimonial-role">{lead.roleOrStay}</div>
                        )}
                      </div>
                      {lead.locationCode && (
                        <span className="editorial-promo-tag">{lead.locationCode}</span>
                      )}
                    </figcaption>
                  </figure>

                  {rest.length > 0 && (
                    <div className="blk-testimonials-grid">
                      {rest.map((item, idx) => (
                        <figure key={item.id || `rev_${idx}`} className="blk-testimonial-card">
                          <RatingStars rating={item.rating ?? 5} />
                          <blockquote className="blk-testimonial-quote">“{item.quote}”</blockquote>
                          <figcaption className="blk-testimonial-author-row">
                            <div>
                              <strong className="blk-testimonial-author">
                                {item.author || 'Khách lưu trú'}
                              </strong>
                              {item.roleOrStay && (
                                <div className="blk-testimonial-role">{item.roleOrStay}</div>
                              )}
                            </div>
                            {item.locationCode && (
                              <span className="editorial-promo-tag">{item.locationCode}</span>
                            )}
                          </figcaption>
                        </figure>
                      ))}
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        ) : (
          <div className="blk-testimonials-grid">
            {items.map((item, idx) => (
              <figure key={item.id || `rev_${idx}`} className="blk-testimonial-card">
                <div className="blk-testimonial-top">
                  <RatingStars rating={item.rating ?? 5} />
                  {item.locationCode && (
                    <span className="editorial-promo-tag">{item.locationCode}</span>
                  )}
                </div>
                <blockquote className="blk-testimonial-quote">“{item.quote}”</blockquote>
                <figcaption className="blk-testimonial-author-row">
                  <div>
                    <strong className="blk-testimonial-author">
                      {item.author || 'Khách lưu trú'}
                    </strong>
                    {item.roleOrStay && (
                      <div className="blk-testimonial-role">{item.roleOrStay}</div>
                    )}
                  </div>
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
