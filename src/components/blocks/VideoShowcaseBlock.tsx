import { ArrowRight, Play } from 'lucide-react';
import { SectionHeading, SmartLink } from '@/components/SiteSection';
import { blockFrame, buttonClass } from '@/components/site-ui';
import { sanitizeVideoEmbedUrl } from '@/lib/blocks/schema';
import { sanitizeUrl } from '@/lib/format';
import { resolveBlockLink, strProp, type BlockRenderProps } from './types';

export function VideoShowcaseBlock({ block, theme, siteConfig, isStudioPreview }: BlockRenderProps) {
  const { props, variant } = block;
  const frame = blockFrame(block, theme);
  const eyebrow = strProp(props, 'eyebrow');
  const title = strProp(props, 'title', 'Thước phim không gian');
  const description = strProp(props, 'description');
  const safeVideoUrl = sanitizeVideoEmbedUrl(props.videoUrl);
  const posterUrl =
    sanitizeUrl(strProp(props, 'posterUrl')) || siteConfig.heroImageUrl || '/images/hero-courtyard.jpg';
  const ctaLabel = strProp(props, 'ctaLabel');
  const ctaLink = resolveBlockLink(props.ctaHref);

  const ctaButton =
    ctaLabel && ctaLink.href ? (
      <SmartLink link={ctaLink} className={buttonClass('primary')}>
        <span>{ctaLabel}</span>
        <ArrowRight size={15} aria-hidden="true" />
      </SmartLink>
    ) : null;

  const mediaFrame = (
    <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-base-200 bg-stone-950 shadow-sm dark:border-base-800">
      {safeVideoUrl ? (
        <iframe
          src={safeVideoUrl}
          title={title || 'Video giới thiệu'}
          className="absolute inset-0 size-full border-0"
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      ) : (
        <div className="relative size-full">
          <img src={posterUrl} alt={title} className="size-full object-cover opacity-70" />
          {isStudioPreview && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-white">
              <span
                className="inline-flex size-14 items-center justify-center rounded-full bg-brand-800 text-brand-50 shadow-lg"
                aria-hidden="true"
              >
                <Play size={22} fill="currentColor" />
              </span>
              <span className="rounded-full bg-stone-900/60 px-3.5 py-1.5 text-sm">
                Dán đường dẫn YouTube hoặc Vimeo trong Studio để phát video nhúng
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );

  if (variant === 'split_story') {
    return (
      <section className={frame.section}>
        <div className={frame.container}>
          <div className="grid items-center gap-8 md:grid-cols-[0.9fr_1.25fr]">
            <div className="min-w-0">
              <SectionHeading eyebrow={eyebrow} title={title} subtitle={description} className="mb-0" />
              {ctaButton && <div className="mt-5">{ctaButton}</div>}
            </div>
            {mediaFrame}
          </div>
        </div>
      </section>
    );
  }

  // Mặc định: khung rộng
  return (
    <section className={frame.section}>
      <div className={frame.container}>
        <SectionHeading eyebrow={eyebrow} title={title} subtitle={description} className="mb-6" />
        {mediaFrame}
        {ctaButton && <div className="mt-6">{ctaButton}</div>}
      </div>
    </section>
  );
}
