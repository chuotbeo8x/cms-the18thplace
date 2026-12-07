import Link from 'next/link';
import { ArrowRight, Play } from 'lucide-react';
import { sanitizeVideoEmbedUrl } from '@/lib/blocks/schema';
import { sanitizeUrl } from '@/lib/format';
import { resolveBlockLink, strProp, type BlockRenderProps } from './types';

export function VideoShowcaseBlock({
  block,
  siteConfig,
  previewThemeId,
  isStudioPreview,
}: BlockRenderProps) {
  const { props, variant } = block;
  const eyebrow = strProp(props, 'eyebrow');
  const title = strProp(props, 'title', 'Thước phim không gian');
  const description = strProp(props, 'description');
  const safeVideoUrl = sanitizeVideoEmbedUrl(props.videoUrl);
  const posterUrl =
    sanitizeUrl(strProp(props, 'posterUrl')) ||
    siteConfig.heroImageUrl ||
    '/images/hero-courtyard.jpg';
  const ctaLabel = strProp(props, 'ctaLabel');
  const ctaLink = resolveBlockLink(props.ctaHref, previewThemeId);

  const ctaButton =
    ctaLabel && ctaLink.href ? (
      ctaLink.isExternal ? (
        <a href={ctaLink.href} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
          <span>{ctaLabel}</span>
          <ArrowRight size={15} aria-hidden="true" />
        </a>
      ) : ctaLink.isHash ? (
        <a href={ctaLink.href} className="btn btn-primary">
          <span>{ctaLabel}</span>
          <ArrowRight size={15} aria-hidden="true" />
        </a>
      ) : (
        <Link href={ctaLink.href} className="btn btn-primary">
          <span>{ctaLabel}</span>
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      )
    ) : null;

  const mediaFrame = (
    <div className="blk-video-frame">
      {safeVideoUrl ? (
        <iframe
          src={safeVideoUrl}
          title={title || 'Video giới thiệu'}
          className="blk-video-iframe"
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      ) : (
        <div className="blk-video-poster">
          <img src={posterUrl} alt={title} />
          {isStudioPreview && (
            <div className="blk-video-poster-overlay">
              <span className="blk-video-play-badge" aria-hidden="true">
                <Play size={22} fill="currentColor" />
              </span>
              <span className="blk-video-poster-hint">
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
      <section className="section-block">
        <div className="container">
          <div className="blk-video-split">
            <div className="blk-video-copy">
              {eyebrow && <span className="hero-eyebrow">{eyebrow}</span>}
              {title && <h2 className="editorial-section-heading">{title}</h2>}
              {description && <p className="section-subtitle">{description}</p>}
              {ctaButton && <div className="blk-richtext-cta">{ctaButton}</div>}
            </div>
            {mediaFrame}
          </div>
        </div>
      </section>
    );
  }

  // Default: cinematic_wide
  return (
    <section className="section-block">
      <div className="container">
        <div className="blk-video-cinematic">
          <div className="blk-video-cinematic-head">
            {eyebrow && <span className="hero-eyebrow">{eyebrow}</span>}
            {title && <h2 className="editorial-section-heading">{title}</h2>}
            {description && <p className="section-subtitle">{description}</p>}
          </div>
          {mediaFrame}
          {ctaButton && <div className="blk-video-cinematic-cta">{ctaButton}</div>}
        </div>
      </div>
    </section>
  );
}
