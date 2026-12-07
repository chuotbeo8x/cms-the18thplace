import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { SafeMarkdown } from '@/components/SafeMarkdown';
import { sanitizeUrl } from '@/lib/format';
import { rawStrProp, resolveBlockLink, strProp, type BlockRenderProps } from './types';

export function RichTextBlock({ block, previewThemeId, isStudioPreview }: BlockRenderProps) {
  const { props, variant } = block;
  const eyebrow = strProp(props, 'eyebrow');
  const title = strProp(props, 'title');
  const markdown = rawStrProp(props, 'markdown').trim();
  const imageUrl = sanitizeUrl(strProp(props, 'imageUrl'));
  const ctaLabel = strProp(props, 'ctaLabel');
  const ctaLink = resolveBlockLink(props.ctaHref, previewThemeId);

  if (!title && !markdown && !imageUrl) {
    if (!isStudioPreview) return null;
    return (
      <section className="section-block">
        <div className="container">
          <div className="blk-empty-studio-note">
            Khối nội dung tự do đang trống — nhập tiêu đề hoặc nội dung Markdown ở bảng Thuộc tính.
          </div>
        </div>
      </section>
    );
  }

  const ctaButton =
    ctaLabel && ctaLink.href ? (
      ctaLink.isExternal ? (
        <a
          href={ctaLink.href}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-primary"
        >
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

  if (variant === 'split_media_left' || variant === 'split_media_right') {
    const isMediaLeft = variant === 'split_media_left';
    return (
      <section className="section-block">
        <div className="container">
          <div className={`blk-richtext-split${isMediaLeft ? ' is-media-left' : ''}`}>
            <div className="blk-richtext-copy">
              {eyebrow && <span className="hero-eyebrow">{eyebrow}</span>}
              {title && <h2 className="editorial-section-heading">{title}</h2>}
              {markdown && (
                <div className="blk-richtext-prose">
                  <SafeMarkdown markdown={markdown} />
                </div>
              )}
              {ctaButton && <div className="blk-richtext-cta">{ctaButton}</div>}
            </div>

            {imageUrl && (
              <div className="blk-richtext-media">
                <img src={imageUrl} alt={title || 'Hình ảnh nội dung'} />
              </div>
            )}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="section-block">
      <div className="container">
        <div className="blk-richtext-centered">
          {eyebrow && <span className="hero-eyebrow">{eyebrow}</span>}
          {title && <h2 className="editorial-section-heading">{title}</h2>}
          {markdown && (
            <div className="blk-richtext-prose">
              <SafeMarkdown markdown={markdown} />
            </div>
          )}
          {ctaButton && <div className="blk-richtext-cta">{ctaButton}</div>}
          {imageUrl && (
            <div className="blk-richtext-centered-media">
              <img src={imageUrl} alt={title || 'Hình ảnh minh họa'} />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
