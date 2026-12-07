import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { RoomCard } from '@/components/RoomCard';
import { SafeMarkdown } from '@/components/SafeMarkdown';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { ThemeShell } from '@/components/ThemeShell';
import {
  resolveEffectiveFooterConfig,
  resolveEffectiveHeaderConfig,
} from '@/lib/chrome-config';
import { formatIsoDateVi } from '@/lib/format';
import { loadStorefrontData } from '@/lib/page-data';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { catalog } = await loadStorefrontData();
  const post = catalog.posts.find((p) => p.slug === slug || p.id === slug);
  if (!post) return { title: 'Không tìm thấy bài viết' };
  return {
    title: post.seoTitle || post.title,
    description: post.seoDescription || post.excerpt,
  };
}

export default async function ArticleDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ theme?: string }>;
}) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const { catalog, cmsState, theme, previewThemeId, lomUnavailable } =
    await loadStorefrontData({ themePreview: sp.theme });

  const post = catalog.posts.find((p) => p.slug === slug || p.id === slug);
  if (!post) {
    notFound();
  }

  const headerConfig = resolveEffectiveHeaderConfig(cmsState.siteConfig);
  const footerConfig = resolveEffectiveFooterConfig(cmsState.siteConfig, theme);
  const attachedSpaces = catalog.spaces.filter((s) => post.attachedSpaceIds.includes(s.id));
  const themeSuffix = previewThemeId ? `?theme=${encodeURIComponent(previewThemeId)}` : '';

  return (
    <ThemeShell theme={theme} sourceMode={catalog.sourceMode} lomUnavailable={lomUnavailable}>
      <SiteHeader
        siteConfig={cmsState.siteConfig}
        locations={catalog.locations}
        theme={theme}
        headerConfig={headerConfig}
        activePath="/bai-viet"
        previewThemeId={previewThemeId}
        basePathForPreview={`/bai-viet/${encodeURIComponent(post.slug)}`}
      />

      <main className="section-block">
        <div className="container" style={{ maxWidth: '920px' }}>
          <div className="card-meta" style={{ marginBottom: '0.75rem' }}>
            <Link href={`/bai-viet${themeSuffix}`}>Tạp chí</Link>
            <span>/</span>
            <span>{post.category}</span>
            {post.publishedAt && (
              <>
                <span>•</span>
                <span>{formatIsoDateVi(post.publishedAt.slice(0, 10))}</span>
              </>
            )}
          </div>

          <h1 className="section-title" style={{ marginBottom: '0.75rem' }}>
            {post.title}
          </h1>
          {post.excerpt && (
            <p className="section-subtitle" style={{ marginBottom: '1.5rem' }}>
              {post.excerpt}
            </p>
          )}

          {post.coverImageUrl && (
            <div
              style={{
                borderRadius: 'var(--theme-radius-lg)',
                overflow: 'hidden',
                border: '1px solid var(--theme-border)',
                marginBottom: '2rem',
                aspectRatio: '16 / 9',
              }}
            >
              <img
                src={post.coverImageUrl}
                alt={post.title}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </div>
          )}

          <SafeMarkdown markdown={post.bodyMarkdown} />

          {attachedSpaces.length > 0 && (
            <section style={{ marginTop: '3rem', paddingTop: '2rem', borderTop: '1px solid var(--theme-border)' }}>
              <h2 className="section-title" style={{ fontSize: '1.45rem', marginBottom: '1.25rem' }}>
                Phòng thực tế từ LOM được nhắc đến trong bài
              </h2>
              <div className="cards-grid is-rooms">
                {attachedSpaces.map((space) => (
                  <RoomCard key={space.id} space={space} themeQuery={previewThemeId} />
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
        footerStyle={theme.footerStyle}
        theme={theme}
        previewThemeId={previewThemeId}
      />
    </ThemeShell>
  );
}
