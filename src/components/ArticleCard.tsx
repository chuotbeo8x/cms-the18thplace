import Link from 'next/link';
import { cx } from '@/lib/cx';
import type { CmsPost } from '@/lib/types';
import { cardClass, coverImageClass, mutedClass, zoomOnHoverClass } from './site-ui';

/** Dòng nhỏ dưới bài viết: chủ đề, cơ sở. */
export const postMetaClass = cx('flex flex-wrap items-center gap-1.5 text-xs', mutedClass);

/** Nhấc thẻ lên một chút khi rê chuột. */
export const liftOnHoverClass =
  'transition hover:-translate-y-0.5 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0';

export function postHref(slug: string) {
  return `/bai-viet/${encodeURIComponent(slug)}`;
}

/** Thẻ bài viết dùng chung cho khối Bài viết ở trang chủ và trang danh sách bài viết. */
export function ArticleCard({
  post,
  fallbackMeta,
  headingAs: Heading = 'h3',
}: {
  post: CmsPost;
  /** Hiện khi bài không gắn cơ sở (thường là tên thương hiệu). */
  fallbackMeta?: string;
  headingAs?: 'h2' | 'h3';
}) {
  const place = post.locationCode ? `Cơ sở ${post.locationCode}` : fallbackMeta;
  return (
    <Link href={postHref(post.slug)} className={cx(cardClass, 'group flex flex-col', liftOnHoverClass)}>
      {post.coverImageUrl && (
        <div className="h-58 w-full overflow-hidden bg-base-100 dark:bg-base-800">
          <img src={post.coverImageUrl} alt={post.title} className={cx(coverImageClass, zoomOnHoverClass)} />
        </div>
      )}
      <div className="flex flex-1 flex-col justify-between gap-4 p-6">
        <div>
          <Heading className="font-heading text-2xl leading-snug text-base-900 dark:text-base-50">{post.title}</Heading>
          {post.excerpt && <p className={cx('mt-2.5 line-clamp-2 text-sm', mutedClass)}>{post.excerpt}</p>}
        </div>
        <div className={postMetaClass}>
          <span>{post.category}</span>
          {place && (
            <>
              <span aria-hidden="true">&bull;</span>
              <span>{place}</span>
            </>
          )}
        </div>
      </div>
    </Link>
  );
}
