import { ArrowRight } from 'lucide-react';
import { SafeMarkdown } from '@/components/SafeMarkdown';
import { SmartLink, StudioEmptyNote } from '@/components/SiteSection';
import { blockFrame, buttonClass, coverImageClass, eyebrowClass, sectionTitleClass } from '@/components/site-ui';
import { cx } from '@/lib/cx';
import { sanitizeUrl } from '@/lib/format';
import { rawStrProp, resolveBlockLink, strProp, type BlockRenderProps } from './types';

const mediaFrameClass = 'overflow-hidden rounded-2xl border border-base-200 bg-base-100 dark:border-base-800 dark:bg-base-900';

export function RichTextBlock({ block, theme, isStudioPreview }: BlockRenderProps) {
  const { props, variant } = block;
  const frame = blockFrame(block, theme);
  const eyebrow = strProp(props, 'eyebrow');
  const title = strProp(props, 'title');
  const markdown = rawStrProp(props, 'markdown').trim();
  const imageUrl = sanitizeUrl(strProp(props, 'imageUrl'));
  const ctaLabel = strProp(props, 'ctaLabel');
  const ctaLink = resolveBlockLink(props.ctaHref);

  if (!title && !markdown && !imageUrl) {
    if (!isStudioPreview) return null;
    return (
      <section className={frame.section}>
        <div className={frame.container}>
          <StudioEmptyNote>
            Khối nội dung tự do đang trống — nhập tiêu đề hoặc nội dung Markdown ở bảng Thuộc tính.
          </StudioEmptyNote>
        </div>
      </section>
    );
  }

  const copy = (
    <>
      {eyebrow && <span className={eyebrowClass}>{eyebrow}</span>}
      {title && <h2 className={sectionTitleClass}>{title}</h2>}
      {markdown && <SafeMarkdown markdown={markdown} className="w-full text-left" />}
      {ctaLabel && ctaLink.href ? (
        <div className="mt-2">
          <SmartLink link={ctaLink} className={buttonClass('primary')}>
            <span>{ctaLabel}</span>
            <ArrowRight size={15} aria-hidden="true" />
          </SmartLink>
        </div>
      ) : null}
    </>
  );

  if (variant === 'split_media_left' || variant === 'split_media_right') {
    const isMediaLeft = variant === 'split_media_left';
    return (
      <section className={frame.section}>
        <div className={frame.container}>
          <div className="grid items-center gap-9 md:grid-cols-[1.05fr_1fr]">
            <div className="flex min-w-0 flex-col gap-3.5">{copy}</div>
            {imageUrl && (
              <div className={cx(mediaFrameClass, 'aspect-4/3', isMediaLeft && 'md:order-first')}>
                <img src={imageUrl} alt={title || 'Hình ảnh nội dung'} className={coverImageClass} />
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
        <div className="mx-auto flex max-w-3xl flex-col items-center gap-3.5 text-center">
          {copy}
          {imageUrl && (
            <div className={cx(mediaFrameClass, 'mt-4 w-full')}>
              <img src={imageUrl} alt={title || 'Hình ảnh minh họa'} className="h-auto w-full object-cover" />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
