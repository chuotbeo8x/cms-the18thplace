import Link from 'next/link';
import { SafeMarkdown } from '@/components/SafeMarkdown';
import { formatWeekendDays, sanitizeUrl } from '@/lib/format';
import { boolProp, rawStrProp, strProp, type BlockRenderProps } from './types';

export function StoryBlock({
  block,
  catalog,
  siteConfig,
  locationScope,
  previewThemeId,
  isFirstOfType = true,
}: BlockRenderProps) {
  const { props, variant } = block;
  const themeSuffix = previewThemeId ? `?theme=${encodeURIComponent(previewThemeId)}` : '';

  const title = strProp(props, 'title', siteConfig.storyTitle || 'Câu chuyện thương hiệu');
  const markdown = rawStrProp(props, 'markdown').trim() || siteConfig.storyMarkdown;
  const showLocations = boolProp(props, 'showLocations', true);
  const photo =
    sanitizeUrl(strProp(props, 'imageUrl')) ||
    locationScope?.coverImageUrl ||
    catalog.locations[1]?.coverImageUrl ||
    catalog.spaces[1]?.primaryImageUrl ||
    catalog.locations[0]?.coverImageUrl ||
    siteConfig.heroImageUrl ||
    '/images/room-garden.jpg';

  const locationsBlock =
    showLocations && catalog.locations.length > 0 ? (
      <div className="editorial-story-locations">
        {catalog.locations.map((loc) => (
          <Link
            key={loc.id}
            href={`/co-so/${encodeURIComponent(loc.code.toLowerCase())}${themeSuffix}`}
            className="editorial-story-loc-item"
          >
            <span className="editorial-story-chip">{loc.code}</span>
            <div className="editorial-story-loc-text tabular-nums">
              <div className="editorial-story-loc-name">{loc.name}</div>
              <div>
                Nhận phòng {loc.defaultCheckInTime} – Trả phòng {loc.defaultCheckOutTime} · Cuối tuần:{' '}
                {formatWeekendDays(loc.weekendDays)}
              </div>
            </div>
          </Link>
        ))}
      </div>
    ) : null;

  if (variant === 'centered_editorial') {
    return (
      <section id={isFirstOfType ? 'co-so' : undefined} className="editorial-story-section">
        <div className="container">
          <div className="blk-story-centered">
            <h2 className="editorial-story-heading">{title}</h2>
            <div className="editorial-story-body">
              <SafeMarkdown markdown={markdown} />
            </div>
            <div className="blk-story-centered-photo">
              <img src={photo} alt={title} />
            </div>
            {locationsBlock && <div className="blk-story-centered-locs">{locationsBlock}</div>}
          </div>
        </div>
      </section>
    );
  }

  const isPhotoLeft = variant === 'photo_left';

  return (
    <section id={isFirstOfType ? 'co-so' : undefined} className="editorial-story-section">
      <div className="container">
        <div className={`editorial-story-grid${isPhotoLeft ? ' is-photo-left' : ''}`}>
          <div className="editorial-story-copy">
            <h2 className="editorial-story-heading">{title}</h2>
            <div className="editorial-story-body">
              <SafeMarkdown markdown={markdown} />
            </div>
            {locationsBlock}
          </div>

          <div
            className="editorial-story-photo-frame"
            id={isFirstOfType ? 'storyParallaxFrame' : undefined}
          >
            <img
              src={photo}
              alt={title}
              className="editorial-story-img"
              id={isFirstOfType ? 'storyParallaxImg' : undefined}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
