import type React from 'react';
import { altSurfaceClass } from '@/components/site-ui';
import { BLOCK_REGISTRY } from '@/lib/blocks/registry';
import { cx } from '@/lib/cx';
import { BRAND_TONE_VARIABLES } from '@/lib/themes';
import type {
  BlockType,
  MergedCatalogResult,
  MergedLocation,
  PageBlock,
  SiteConfig,
  ThemeTokens,
} from '@/lib/types';
import { ArticlesBlock } from './ArticlesBlock';
import { BookingBarBlock } from './BookingBarBlock';
import { ContactBannerBlock } from './ContactBannerBlock';
import { FaqBlock } from './FaqBlock';
import { FeaturesBlock } from './FeaturesBlock';
import { GalleryBlock } from './GalleryBlock';
import { HeroBlock } from './HeroBlock';
import { MapEmbedBlock } from './MapEmbedBlock';
import { PromoCountdownBlock } from './PromoCountdownBlock';
import { PromotionsBlock } from './PromotionsBlock';
import { RichTextBlock } from './RichTextBlock';
import { RoomsBlock } from './RoomsBlock';
import { SpacerDividerBlock } from './SpacerDividerBlock';
import { StoryBlock } from './StoryBlock';
import { StudioBlockOverlay } from './StudioBlockOverlay';
import { TestimonialsBlock } from './TestimonialsBlock';
import type { BlockComponentMap, StudioPreviewControls } from './types';
import { VideoShowcaseBlock } from './VideoShowcaseBlock';

const BLOCK_COMPONENTS: BlockComponentMap = {
  hero: HeroBlock,
  booking_bar: BookingBarBlock,
  rooms: RoomsBlock,
  promotions: PromotionsBlock,
  articles: ArticlesBlock,
  story: StoryBlock,
  gallery: GalleryBlock,
  features: FeaturesBlock,
  testimonials: TestimonialsBlock,
  faq: FaqBlock,
  rich_text: RichTextBlock,
  map_embed: MapEmbedBlock,
  video_showcase: VideoShowcaseBlock,
  promo_countdown: PromoCountdownBlock,
  contact: ContactBannerBlock,
  spacer_divider: SpacerDividerBlock,
};

export interface PageBlockRendererProps {
  blocks: PageBlock[];
  catalog: MergedCatalogResult;
  siteConfig: SiteConfig;
  theme: ThemeTokens;
  locationScope?: MergedLocation | null;
  overlayHeader?: React.ReactNode;
  studioPreview?: StudioPreviewControls;
}

export function PageBlockRenderer({
  blocks,
  catalog,
  siteConfig,
  theme,
  locationScope = null,
  overlayHeader,
  studioPreview,
}: PageBlockRendererProps) {
  const isStudioMode = Boolean(studioPreview);
  const renderList = isStudioMode ? blocks : blocks.filter((b) => b.enabled);

  // Identify first enabled block for Hero overlayHeader matching
  const firstEnabledId = blocks.find((b) => b.enabled)?.instanceId ?? null;
  const shouldAttachOverlayHeader = Boolean(overlayHeader);

  return (
    <>
      {renderList.map((block, index) => {
        const Component = BLOCK_COMPONENTS[block.type as BlockType];
        if (!Component) return null;

        const isFirstVisible = block.instanceId === firstEnabledId;
        const attachOverlayHere =
          shouldAttachOverlayHeader &&
          isFirstVisible &&
          block.type === 'hero' &&
          block.variant === 'full_bleed';

        let prevForThisBlock: PageBlock | null = null;
        for (let j = index - 1; j >= 0; j--) {
          if (renderList[j]?.enabled) {
            prevForThisBlock = renderList[j];
            break;
          }
        }

        const isFirstOfType =
          renderList.findIndex((b) => b.type === block.type && (isStudioMode || b.enabled)) ===
          index;

        const tone = block.style?.tone && block.style.tone !== 'inherit' ? block.style.tone : undefined;

        const renderedBlock = (
          <div
            className={cx(
              'relative',
              tone === 'surface_alt' && altSurfaceClass,
              tone === 'accent_dark' && 'bg-base-900 text-base-50',
            )}
            data-block-type={block.type}
            data-color-mode={tone === 'accent_dark' ? 'dark' : undefined}
            style={tone === 'accent_dark' ? (BRAND_TONE_VARIABLES as React.CSSProperties) : undefined}
          >
            <Component
              block={block}
              catalog={catalog}
              siteConfig={siteConfig}
              theme={theme}
              locationScope={locationScope}
              isFirstVisible={isFirstVisible}
              isFirstOfType={isFirstOfType}
              prevVisibleBlock={prevForThisBlock}
              overlayHeader={attachOverlayHere ? overlayHeader : undefined}
              isStudioPreview={isStudioMode}
            />
          </div>
        );

        if (studioPreview) {
          const meta = BLOCK_REGISTRY[block.type];
          return (
            <StudioBlockOverlay
              key={block.instanceId}
              instanceId={block.instanceId}
              blockType={block.type}
              variant={block.variant}
              enabled={block.enabled}
              isFirst={index === 0}
              isLast={index === renderList.length - 1}
              allowDuplicate={meta?.allowMultiple ?? true}
              hasOverlayHeader={attachOverlayHere}
              controls={studioPreview}
            >
              {renderedBlock}
            </StudioBlockOverlay>
          );
        }

        return <div key={block.instanceId}>{renderedBlock}</div>;
      })}
    </>
  );
}
