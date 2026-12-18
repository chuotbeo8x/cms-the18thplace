import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { RoomCard } from '@/components/RoomCard';
import { SafeMarkdown } from '@/components/SafeMarkdown';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { postMetaClass } from '@/components/ArticleCard';
import {
  cardClass,
  cardGridClass,
  cardTitleClass,
  containerClass,
  coverImageClass,
  dividerClass,
  linkClass,
  sectionLeadClass,
  sectionPadClass,
  sectionTitleClass,
} from '@/components/site-ui';
import { cx } from '@/lib/cx';
import { ThemeShell } from '@/components/ThemeShell';
import {
  resolveEffectiveFooterConfig,
  resolveEffectiveHeaderConfig,
} from '@/lib/chrome-config';
import { formatIsoDateVi } from '@/lib/format';
import { loadStorefrontData } from '@/lib/page-data';
import { buildPageMetadata } from '@/lib/page-metadata';
import { clipText } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { catalog, cmsState } = await loadStorefrontData();
  const post = catalog.posts.find((p) => p.slug === slug || p.id === slug);
  if (!post) {
    const t = await getTranslations('storefront.seo');
    return { title: t('postNotFound'), robots: { index: false, follow: false } };
  }
  return buildPageMetadata({
    site: cmsState.siteConfig,
    path: `/bai-viet/${post.slug}`,
    title: post.seoTitle.trim() || post.title,
    description: post.seoDescription.trim() || clipText(post.excerpt || post.bodyMarkdown),
    imageUrl: post.coverImageUrl,
    type: 'article',
    publishedTime: post.publishedAt,
  });
}

export default async function ArticleDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { catalog, cmsState, theme, lomUnavailable } =
    await loadStorefrontData();

  const post = catalog.posts.find((p) => p.slug === slug || p.id === slug);
  if (!post) {
    notFound();
  }

  const headerConfig = resolveEffectiveHeaderConfig(cmsState.siteConfig);
  const footerConfig = resolveEffectiveFooterConfig(cmsState.siteConfig);
  const attachedSpaces = catalog.spaces.filter((s) => post.attachedSpaceIds.includes(s.id));

  return (
    <ThemeShell theme={theme} sourceMode={catalog.sourceMode} lomUnavailable={lomUnavailable}>
      <SiteHeader
        siteConfig={cmsState.siteConfig}
        locations={catalog.locations}
        theme={theme}
        headerConfig={headerConfig}
        activePath="/bai-viet"
      />

      <main className={sectionPadClass(theme.density, 'lg')}>
        <div className={containerClass('narrow')}>
          <div className={cx(postMetaClass, 'mb-3')}>
            <Link href="/bai-viet" className={linkClass}>
              Tạp chí
            </Link>
            <span aria-hidden="true">/</span>
            <span>{post.category}</span>
            {post.publishedAt && (
              <>
                <span aria-hidden="true">•</span>
                <span>{formatIsoDateVi(post.publishedAt.slice(0, 10))}</span>
              </>
            )}
          </div>

          <h1 className={sectionTitleClass}>{post.title}</h1>
          {post.excerpt && <p className={cx(sectionLeadClass, 'mb-6')}>{post.excerpt}</p>}

          {post.coverImageUrl && (
            <div className={cx(cardClass, 'mb-8 aspect-video')}>
              <img src={post.coverImageUrl} alt={post.title} className={coverImageClass} />
            </div>
          )}

          <SafeMarkdown markdown={post.bodyMarkdown} />

          {attachedSpaces.length > 0 && (
            <section className={cx('mt-12 border-t pt-8', dividerClass)}>
              <h2 className={cx(cardTitleClass, 'mb-5 text-2xl')}>Phòng được nhắc đến trong bài</h2>
              <div className={cardGridClass(2)}>
                {attachedSpaces.map((space) => (
                  <RoomCard key={space.id} space={space} />
                ))}
              </div>
            </section>
          )}
        </div>
      </main>

      <SiteFooter
        siteConfig={cmsState.siteConfig}
        locations={catalog.locations}
        footerConfig={footerConfig}
        activePath="/bai-viet"
      />
    </ThemeShell>
  );
}
