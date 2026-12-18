import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { ArticleCard, liftOnHoverClass, postHref, postMetaClass } from '@/components/ArticleCard';
import { SectionHeading, StudioEmptyNote } from '@/components/SiteSection';
import {
  blockFrame,
  brandTextClass,
  buttonClass,
  cardClass,
  coverImageClass,
  mutedClass,
  surfaceClass,
  zoomOnHoverClass,
} from '@/components/site-ui';
import { cx } from '@/lib/cx';
import { numProp, strProp, type BlockRenderProps } from './types';


export function ArticlesBlock({
  block,
  theme,
  catalog,
  siteConfig,
  locationScope,
  isFirstOfType = true,
  isStudioPreview,
}: BlockRenderProps) {
  const { props, variant } = block;
  const frame = blockFrame(block, theme);

  const title = strProp(props, 'title', 'Tạp chí điểm đến & trải nghiệm');
  const subtitle = strProp(props, 'subtitle');
  const filterCode = (strProp(props, 'locationCode') || locationScope?.code || '').toUpperCase();
  const maxItems = Math.min(12, Math.max(1, numProp(props, 'maxItems', 3)));
  const sectionId = isFirstOfType ? 'tap-chi' : undefined;

  // Chỉ hiện bài đã xuất bản, cả trên web và trong Studio.
  const publishedPosts = catalog.posts.filter((post) => {
    if (post.status !== 'published') return false;
    if (!filterCode) return true;
    return !post.locationCode || post.locationCode.toUpperCase() === filterCode;
  });

  const visiblePosts = publishedPosts.slice(0, maxItems);

  if (visiblePosts.length === 0) {
    if (!isStudioPreview) return null;
    return (
      <section id={sectionId} className={frame.section}>
        <div className={frame.container}>
          <SectionHeading title={title} className="mb-4" />
          <StudioEmptyNote>
            Chưa có bài viết đã xuất bản phù hợp{filterCode ? ` cho cơ sở ${filterCode}` : ''}. Hãy xuất bản bài viết trong
            mục Bài viết để hiển thị tại đây.
          </StudioEmptyNote>
        </div>
      </section>
    );
  }

  const [lead, ...rest] = visiblePosts;

  return (
    <section id={sectionId} className={frame.section}>
      <div className={frame.container}>
        <SectionHeading
          title={title}
          subtitle={subtitle}
          action={
            <Link href="/bai-viet" className={buttonClass('secondary')}>
              Tất cả bài viết ({publishedPosts.length})
            </Link>
          }
        />

        {variant === 'featured_plus_list' ? (
          <div className="grid items-start gap-7 lg:grid-cols-[1.25fr_1fr]">
            <Link href={postHref(lead.slug)} className={cx(cardClass, 'group flex flex-col shadow-xs')}>
              {lead.coverImageUrl && (
                <div className="aspect-16/10 overflow-hidden bg-base-100 dark:bg-base-800">
                  <img src={lead.coverImageUrl} alt={lead.title} className={cx(coverImageClass, zoomOnHoverClass)} />
                </div>
              )}
              <div className="flex flex-col gap-3 p-6">
                <div className={postMetaClass}>
                  <span>{lead.category}</span>
                  <span aria-hidden="true">&bull;</span>
                  <span>{lead.locationCode ? `Cơ sở ${lead.locationCode}` : siteConfig.brandName}</span>
                </div>
                <h3 className="font-heading text-2xl leading-tight text-base-900 sm:text-3xl dark:text-base-50">
                  {lead.title}
                </h3>
                {lead.excerpt && <p className={cx('text-sm', mutedClass)}>{lead.excerpt}</p>}
                <span className={cx('mt-1 inline-flex items-center gap-1.5 text-sm font-semibold', brandTextClass)}>
                  <span>Đọc bài viết</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </span>
              </div>
            </Link>

            {rest.length > 0 && (
              <div className="flex flex-col gap-4">
                {rest.map((post) => (
                  <Link
                    key={post.id}
                    href={postHref(post.slug)}
                    className={cx(surfaceClass, 'grid grid-cols-[7rem_minmax(0,1fr)] gap-4 rounded-xl p-3.5', liftOnHoverClass)}
                  >
                    {post.coverImageUrl && (
                      <div className="aspect-4/3 overflow-hidden rounded-md bg-base-100 dark:bg-base-800">
                        <img src={post.coverImageUrl} alt={post.title} className={coverImageClass} />
                      </div>
                    )}
                    <div className={cx('flex min-w-0 flex-col gap-1.5', !post.coverImageUrl && 'col-span-2')}>
                      <div className={postMetaClass}>
                        <span>{post.category}</span>
                        {post.locationCode && (
                          <>
                            <span aria-hidden="true">&bull;</span>
                            <span>Cơ sở {post.locationCode}</span>
                          </>
                        )}
                      </div>
                      <h3 className="font-heading text-lg leading-snug font-medium text-base-900 dark:text-base-50">
                        {post.title}
                      </h3>
                      {post.excerpt && <p className={cx('line-clamp-2 text-sm', mutedClass)}>{post.excerpt}</p>}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
            {visiblePosts.map((post) => (
              <ArticleCard key={post.id} post={post} fallbackMeta={siteConfig.brandName} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
