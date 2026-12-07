import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { numProp, strProp, type BlockRenderProps } from './types';

export function ArticlesBlock({
  block,
  catalog,
  siteConfig,
  locationScope,
  previewThemeId,
  isFirstOfType = true,
  isStudioPreview,
}: BlockRenderProps) {
  const { props, variant } = block;
  const themeSuffix = previewThemeId ? `?theme=${encodeURIComponent(previewThemeId)}` : '';

  const title = strProp(props, 'title', 'Tạp chí điểm đến & trải nghiệm');
  const subtitle = strProp(props, 'subtitle');
  const filterCode = (strProp(props, 'locationCode') || locationScope?.code || '').toUpperCase();
  const maxItems = Math.min(12, Math.max(1, numProp(props, 'maxItems', 3)));

  // Always show only published posts on storefront & preview
  const publishedPosts = catalog.posts.filter((post) => {
    if (post.status !== 'published') return false;
    if (!filterCode) return true;
    return !post.locationCode || post.locationCode.toUpperCase() === filterCode;
  });

  const visiblePosts = publishedPosts.slice(0, maxItems);

  if (visiblePosts.length === 0) {
    if (!isStudioPreview) return null;
    return (
      <section id={isFirstOfType ? 'tap-chi' : undefined} className="editorial-journal-section">
        <div className="container">
          <h2 className="editorial-section-heading">{title}</h2>
          <div className="blk-empty-studio-note" style={{ marginTop: '1rem' }}>
            Chưa có bài viết đã xuất bản phù hợp{filterCode ? ` cho cơ sở ${filterCode}` : ''}. Hãy xuất bản bài viết tại Tab 2 để hiển thị tại đây.
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id={isFirstOfType ? 'tap-chi' : undefined} className="editorial-journal-section">
      <div className="container">
        <div className="section-header">
          <div>
            <h2 className="editorial-section-heading">{title}</h2>
            {subtitle && <p className="section-subtitle">{subtitle}</p>}
          </div>
          <Link href={`/bai-viet${themeSuffix}`} className="btn btn-secondary">
            Tất cả bài viết ({publishedPosts.length})
          </Link>
        </div>

        {variant === 'featured_plus_list' && visiblePosts.length > 0 ? (
          <div className="blk-articles-featured-layout">
            {(() => {
              const lead = visiblePosts[0];
              const rest = visiblePosts.slice(1);
              return (
                <>
                  <Link
                    href={`/bai-viet/${encodeURIComponent(lead.slug)}${themeSuffix}`}
                    className="blk-article-lead-card"
                  >
                    {lead.coverImageUrl && (
                      <div className="blk-article-lead-photo">
                        <img src={lead.coverImageUrl} alt={lead.title} className="editorial-journal-img" />
                      </div>
                    )}
                    <div className="blk-article-lead-body">
                      <div className="editorial-journal-meta">
                        <span>{lead.category}</span>
                        <span aria-hidden="true">&bull;</span>
                        <span>
                          {lead.locationCode ? `Cơ sở ${lead.locationCode}` : siteConfig.brandName}
                        </span>
                      </div>
                      <h3 className="blk-article-lead-title">{lead.title}</h3>
                      {lead.excerpt && <p className="blk-article-lead-excerpt">{lead.excerpt}</p>}
                      <span className="blk-article-read-more">
                        <span>Đọc bài viết</span>
                        <ArrowRight size={14} aria-hidden="true" />
                      </span>
                    </div>
                  </Link>

                  {rest.length > 0 && (
                    <div className="blk-article-side-list">
                      {rest.map((post) => (
                        <Link
                          key={post.id}
                          href={`/bai-viet/${encodeURIComponent(post.slug)}${themeSuffix}`}
                          className="blk-article-side-item"
                        >
                          {post.coverImageUrl && (
                            <div className="blk-article-side-thumb">
                              <img src={post.coverImageUrl} alt={post.title} />
                            </div>
                          )}
                          <div className="blk-article-side-copy">
                            <div className="editorial-journal-meta">
                              <span>{post.category}</span>
                              {post.locationCode && (
                                <>
                                  <span aria-hidden="true">&bull;</span>
                                  <span>Cơ sở {post.locationCode}</span>
                                </>
                              )}
                            </div>
                            <h3 className="blk-article-side-title">{post.title}</h3>
                            {post.excerpt && (
                              <p className="editorial-journal-excerpt">{post.excerpt}</p>
                            )}
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        ) : (
          <div className="editorial-journal-grid">
            {visiblePosts.map((post) => (
              <Link
                key={post.id}
                href={`/bai-viet/${encodeURIComponent(post.slug)}${themeSuffix}`}
                className="editorial-journal-card"
              >
                {post.coverImageUrl && (
                  <div className="editorial-journal-photo-wrap">
                    <img
                      src={post.coverImageUrl}
                      alt={post.title}
                      className="editorial-journal-img"
                    />
                  </div>
                )}
                <div className="editorial-journal-body">
                  <div>
                    <h3 className="editorial-journal-title">{post.title}</h3>
                    {post.excerpt && <p className="editorial-journal-excerpt">{post.excerpt}</p>}
                  </div>
                  <div className="editorial-journal-meta">
                    <span>{post.category}</span>
                    <span aria-hidden="true">&bull;</span>
                    <span>
                      {post.locationCode ? `Cơ sở ${post.locationCode}` : siteConfig.brandName}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
