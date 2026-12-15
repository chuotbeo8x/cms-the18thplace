import { sanitizeUrl } from '@/lib/format';
import { DEFAULT_HOMEPAGE_SECTIONS } from '@/lib/themes';
import type {
  BlockPadding,
  BlockStyleTokens,
  BlockTone,
  BlockType,
  BlockWidth,
  HomepageSectionConfig,
  HomepageSectionId,
  LomCatalogLocation,
  PageBlock,
  SiteConfig,
} from '@/lib/types';

export const MAX_BLOCKS_PER_PAGE = 25;
export const MAX_NESTED_ITEMS = 12;

export const ALLOWED_FEATURE_ICONS = [
  'sparkles',
  'wifi',
  'coffee',
  'trees',
  'shield',
  'clock',
  'map-pin',
  'sun',
  'utensils',
  'car',
  'bath',
  'mountain',
  'heart',
  'award',
  'key',
  'phone',
] as const;

export type AllowedFeatureIcon = (typeof ALLOWED_FEATURE_ICONS)[number];

const FEATURE_ICON_SET = new Set<string>(ALLOWED_FEATURE_ICONS);

export const BLOCK_VARIANTS: Record<BlockType, readonly string[]> = {
  hero: ['full_bleed', 'split_editorial', 'minimal_compact'],
  booking_bar: ['floating', 'card', 'compact'],
  rooms: ['properties_and_grid', 'grid_only', 'featured_spotlight'],
  promotions: ['cards_photo', 'compact_list', 'banner_strip'],
  articles: ['editorial_grid', 'featured_plus_list'],
  story: ['photo_right', 'photo_left', 'centered_editorial'],
  gallery: ['bento', 'grid_3', 'masonry_strip'],
  features: ['grid_3', 'grid_4', 'minimal_list'],
  testimonials: ['cards_grid', 'spotlight_quote'],
  faq: ['accordion', 'two_column'],
  rich_text: ['centered', 'split_media_left', 'split_media_right'],
  map_embed: ['split_info', 'full_width'],
  video_showcase: ['cinematic_wide', 'split_story'],
  promo_countdown: ['banner_moss', 'card_warm'],
  contact: ['photo_banner', 'warm_card'],
  spacer_divider: ['hairline', 'ornament', 'space_only'],
};

const ALLOWED_BLOCK_TYPES = new Set<string>(Object.keys(BLOCK_VARIANTS));
const ALLOWED_TONES = new Set<BlockTone>(['inherit', 'surface_alt', 'accent_dark']);
const ALLOWED_PADDINGS = new Set<BlockPadding>(['none', 'sm', 'md', 'lg']);
const ALLOWED_WIDTHS = new Set<BlockWidth>(['narrow', 'normal', 'wide', 'full']);
const LEGACY_SECTION_IDS = new Set<HomepageSectionId>([
  'hero',
  'booking_bar',
  'rooms',
  'promotions',
  'story',
  'articles',
  'contact',
]);

function clampText(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  return raw.trim().slice(0, maxLen);
}

function clampMultiline(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  return raw.slice(0, maxLen).trim();
}

function clampInt(raw: unknown, min: number, max: number, fallback: number): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

export function sanitizeHref(raw: unknown, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  if (/^#[a-zA-Z0-9_-]{1,64}$/.test(trimmed)) {
    return trimmed;
  }
  return sanitizeUrl(trimmed) || fallback;
}

export function sanitizeVideoEmbedUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || /[\u0000-\u001F\s<>"]/.test(trimmed)) return '';

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return '';
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return '';
  }

  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname;

  // YouTube formats
  if (host === 'youtu.be') {
    const id = path.replace(/^\/+/, '').split('/')[0] ?? '';
    if (/^[A-Za-z0-9_-]{6,20}$/.test(id)) {
      return `https://www.youtube-nocookie.com/embed/${id}`;
    }
    return '';
  }

  if (
    host === 'youtube.com' ||
    host === 'www.youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'youtube-nocookie.com' ||
    host === 'www.youtube-nocookie.com'
  ) {
    let id = '';
    if (path === '/watch') {
      id = parsed.searchParams.get('v') ?? '';
    } else if (path.startsWith('/shorts/')) {
      id = path.slice('/shorts/'.length).split('/')[0] ?? '';
    } else if (path.startsWith('/embed/')) {
      id = path.slice('/embed/'.length).split('/')[0] ?? '';
    }
    if (/^[A-Za-z0-9_-]{6,20}$/.test(id)) {
      return `https://www.youtube-nocookie.com/embed/${id}`;
    }
    return '';
  }

  // Vimeo formats
  if (host === 'vimeo.com' || host === 'www.vimeo.com' || host === 'player.vimeo.com') {
    const match = /^\/(?:video\/)?(\d{4,15})(?:\/|$)/.exec(path);
    if (match?.[1]) {
      return `https://player.vimeo.com/video/${match[1]}`;
    }
    return '';
  }

  return '';
}

export function sanitizeMapEmbedUrl(raw: unknown, fallbackAddress?: string): string {
  if (typeof raw === 'string' && raw.trim()) {
    const trimmed = raw.trim();
    if (!/[\u0000-\u001F\s<>"]/.test(trimmed)) {
      try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === 'https:') {
          const host = parsed.hostname.toLowerCase();
          if ((host === 'www.google.com' || host === 'google.com') && parsed.pathname.startsWith('/maps/embed')) {
            return parsed.toString();
          }
          if (host === 'maps.google.com' && parsed.pathname.startsWith('/maps') && parsed.searchParams.get('output') === 'embed') {
            return parsed.toString();
          }
        }
      } catch {
        // fallback below
      }
    }
  }

  const addr = typeof fallbackAddress === 'string' ? fallbackAddress.trim().slice(0, 240) : '';
  if (addr) {
    return `https://maps.google.com/maps?q=${encodeURIComponent(addr)}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
  }
  return '';
}

export function sanitizeBlockStyle(raw: unknown): BlockStyleTokens | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const out: BlockStyleTokens = {};

  if (ALLOWED_TONES.has(obj.tone as BlockTone)) {
    out.tone = obj.tone as BlockTone;
  }
  if (ALLOWED_PADDINGS.has(obj.paddingY as BlockPadding)) {
    out.paddingY = obj.paddingY as BlockPadding;
  }
  if (ALLOWED_WIDTHS.has(obj.containerWidth as BlockWidth)) {
    out.containerWidth = obj.containerWidth as BlockWidth;
  }

  return Object.keys(out).length > 0 ? out : undefined;
}

function makeItemId(rawId: unknown, prefix: string, index: number): string {
  if (typeof rawId === 'string') {
    const cleaned = rawId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
    if (cleaned) return cleaned;
  }
  return `${prefix}_${index + 1}`;
}

function sanitizeBlockProps(type: BlockType, rawProps: unknown): Record<string, unknown> {
  const p =
    rawProps && typeof rawProps === 'object' && !Array.isArray(rawProps)
      ? (rawProps as Record<string, unknown>)
      : {};

  switch (type) {
    case 'hero':
      return {
        badge: clampText(p.badge, 120),
        title: clampText(p.title, 180),
        subtitle: clampText(p.subtitle, 360),
        imageUrl: sanitizeUrl(typeof p.imageUrl === 'string' ? p.imageUrl : ''),
        primaryCtaText: clampText(p.primaryCtaText, 60),
        primaryCtaHref: sanitizeHref(p.primaryCtaHref),
        secondaryCtaText: clampText(p.secondaryCtaText, 60),
        secondaryCtaHref: sanitizeHref(p.secondaryCtaHref),
        overlayOpacity: clampInt(p.overlayOpacity, 0, 85, 52),
        align: p.align === 'center' ? 'center' : 'left',
      };

    case 'booking_bar':
      return {
        title: clampText(p.title, 140),
        subtitle: clampText(p.subtitle, 280),
        defaultLocationCode: clampText(p.defaultLocationCode, 16).toUpperCase(),
      };

    case 'rooms':
      return {
        title: clampText(p.title, 140),
        subtitle: clampText(p.subtitle, 280),
        locationCode: clampText(p.locationCode, 16).toUpperCase(),
        columns: Number(p.columns) === 3 ? 3 : 2,
        maxItems: clampInt(p.maxItems, 1, 24, 6),
        showProperties: p.showProperties !== false,
        showCta: p.showCta !== false,
        ctaLabel: clampText(p.ctaLabel, 60),
      };

    case 'promotions':
      return {
        title: clampText(p.title, 140),
        subtitle: clampText(p.subtitle, 280),
        locationCode: clampText(p.locationCode, 16).toUpperCase(),
        maxItems: clampInt(p.maxItems, 1, 12, 6),
      };

    case 'articles':
      return {
        title: clampText(p.title, 140),
        subtitle: clampText(p.subtitle, 280),
        locationCode: clampText(p.locationCode, 16).toUpperCase(),
        maxItems: clampInt(p.maxItems, 1, 12, 3),
      };

    case 'story':
      return {
        title: clampText(p.title, 160),
        markdown: clampMultiline(p.markdown, 20000),
        imageUrl: sanitizeUrl(typeof p.imageUrl === 'string' ? p.imageUrl : ''),
        showLocations: p.showLocations !== false,
      };

    case 'gallery': {
      const rawItems = Array.isArray(p.items) ? p.items.slice(0, MAX_NESTED_ITEMS) : [];
      const items = rawItems
        .filter((it): it is Record<string, unknown> => Boolean(it) && typeof it === 'object')
        .map((it, idx) => ({
          id: makeItemId(it.id, 'gal', idx),
          imageUrl: sanitizeUrl(typeof it.imageUrl === 'string' ? it.imageUrl : ''),
          caption: clampText(it.caption, 140),
          tag: clampText(it.tag, 40),
        }))
        .filter((it) => Boolean(it.imageUrl));
      return {
        title: clampText(p.title, 140),
        subtitle: clampText(p.subtitle, 280),
        items,
      };
    }

    case 'features': {
      const rawItems = Array.isArray(p.items) ? p.items.slice(0, MAX_NESTED_ITEMS) : [];
      const items = rawItems
        .filter((it): it is Record<string, unknown> => Boolean(it) && typeof it === 'object')
        .map((it, idx) => {
          const iconRaw = typeof it.icon === 'string' ? it.icon.trim() : '';
          return {
            id: makeItemId(it.id, 'feat', idx),
            icon: FEATURE_ICON_SET.has(iconRaw) ? iconRaw : 'sparkles',
            title: clampText(it.title, 80),
            description: clampText(it.description, 240),
          };
        })
        .filter((it) => Boolean(it.title));
      return {
        title: clampText(p.title, 140),
        subtitle: clampText(p.subtitle, 280),
        items,
      };
    }

    case 'testimonials': {
      const rawItems = Array.isArray(p.items) ? p.items.slice(0, MAX_NESTED_ITEMS) : [];
      const items = rawItems
        .filter((it): it is Record<string, unknown> => Boolean(it) && typeof it === 'object')
        .map((it, idx) => ({
          id: makeItemId(it.id, 'rev', idx),
          quote: clampText(it.quote, 500),
          author: clampText(it.author, 80),
          roleOrStay: clampText(it.roleOrStay, 80),
          locationCode: clampText(it.locationCode, 16).toUpperCase(),
          rating: clampInt(it.rating, 1, 5, 5),
        }))
        .filter((it) => Boolean(it.quote));
      return {
        title: clampText(p.title, 140),
        subtitle: clampText(p.subtitle, 280),
        items,
      };
    }

    case 'faq': {
      const rawItems = Array.isArray(p.items) ? p.items.slice(0, MAX_NESTED_ITEMS) : [];
      const items = rawItems
        .filter((it): it is Record<string, unknown> => Boolean(it) && typeof it === 'object')
        .map((it, idx) => ({
          id: makeItemId(it.id, 'faq', idx),
          question: clampText(it.question, 180),
          answer: clampText(it.answer, 1200),
        }))
        .filter((it) => Boolean(it.question));
      return {
        title: clampText(p.title, 140),
        subtitle: clampText(p.subtitle, 280),
        items,
      };
    }

    case 'rich_text':
      return {
        eyebrow: clampText(p.eyebrow, 80),
        title: clampText(p.title, 160),
        markdown: clampMultiline(p.markdown, 20000),
        imageUrl: sanitizeUrl(typeof p.imageUrl === 'string' ? p.imageUrl : ''),
        ctaLabel: clampText(p.ctaLabel, 60),
        ctaHref: sanitizeHref(p.ctaHref),
      };

    case 'map_embed': {
      const address = clampText(p.address, 240);
      return {
        title: clampText(p.title, 140),
        subtitle: clampText(p.subtitle, 280),
        address,
        hours: clampText(p.hours, 120),
        phone: clampText(p.phone, 40),
        embedUrl: sanitizeMapEmbedUrl(p.embedUrl),
        note: clampText(p.note, 240),
      };
    }

    case 'video_showcase':
      return {
        eyebrow: clampText(p.eyebrow, 80),
        title: clampText(p.title, 140),
        description: clampText(p.description, 400),
        videoUrl: sanitizeVideoEmbedUrl(p.videoUrl),
        posterUrl: sanitizeUrl(typeof p.posterUrl === 'string' ? p.posterUrl : ''),
        ctaLabel: clampText(p.ctaLabel, 60),
        ctaHref: sanitizeHref(p.ctaHref),
      };

    case 'promo_countdown': {
      const rawEnd = typeof p.endAt === 'string' ? p.endAt.trim().slice(0, 40) : '';
      const validDate = rawEnd && Number.isFinite(Date.parse(rawEnd)) ? rawEnd : '';
      return {
        badge: clampText(p.badge, 80),
        title: clampText(p.title, 160),
        description: clampText(p.description, 320),
        endAt: validDate,
        voucherCode: clampText(p.voucherCode, 32).toUpperCase(),
        ctaLabel: clampText(p.ctaLabel, 60),
        ctaHref: sanitizeHref(p.ctaHref),
      };
    }

    case 'contact':
      return {
        title: clampText(p.title, 160),
        subtitle: clampText(p.subtitle, 320),
        imageUrl: sanitizeUrl(typeof p.imageUrl === 'string' ? p.imageUrl : ''),
        primaryCtaLabel: clampText(p.primaryCtaLabel, 60),
        primaryCtaHref: sanitizeHref(p.primaryCtaHref),
        phone: clampText(p.phone, 40),
        email: clampText(p.email, 120),
        address: clampText(p.address, 240),
      };

    case 'spacer_divider':
      return {
        label: clampText(p.label, 80),
        heightPx: clampInt(p.heightPx, 8, 160, 32),
      };
  }
}

export function sanitizePageBlocks(raw: unknown): PageBlock[] {
  if (!Array.isArray(raw)) return [];
  const usedIds = new Set<string>();
  const out: PageBlock[] = [];

  for (const item of raw) {
    if (out.length >= MAX_BLOCKS_PER_PAGE) break;
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const obj = item as Record<string, unknown>;
    if (!ALLOWED_BLOCK_TYPES.has(String(obj.type))) continue;

    const type = obj.type as BlockType;
    const allowedVariants = BLOCK_VARIANTS[type];
    const variant =
      typeof obj.variant === 'string' && allowedVariants.includes(obj.variant)
        ? obj.variant
        : allowedVariants[0];

    let baseId =
      typeof obj.instanceId === 'string'
        ? obj.instanceId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64)
        : '';
    if (!baseId) {
      baseId = `blk_${type}_${out.length + 1}`;
    }
    let uniqueId = baseId;
    let suffix = 2;
    while (usedIds.has(uniqueId)) {
      uniqueId = `${baseId}_${suffix++}`;
    }
    usedIds.add(uniqueId);

    const style = sanitizeBlockStyle(obj.style);
    const props = sanitizeBlockProps(type, obj.props);

    out.push({
      instanceId: uniqueId,
      type,
      enabled: obj.enabled !== false,
      variant,
      ...(style ? { style } : {}),
      props,
    });
  }

  return out;
}

export function legacySectionsToBlocks(
  sections: HomepageSectionConfig[] | undefined,
  siteConfig?: Partial<SiteConfig>,
): PageBlock[] {
  const source =
    Array.isArray(sections) && sections.length > 0 ? sections : DEFAULT_HOMEPAGE_SECTIONS;

  const blocks: PageBlock[] = [];
  for (let i = 0; i < source.length; i++) {
    const sec = source[i];
    if (!sec || !LEGACY_SECTION_IDS.has(sec.id)) continue;

    const instanceId = `blk_${sec.id}_1`;
    if (sec.id === 'hero') {
      blocks.push({
        instanceId,
        type: 'hero',
        enabled: Boolean(sec.enabled),
        variant: 'full_bleed',
        props: {
          badge: siteConfig?.heroBadge ?? '',
          title: siteConfig?.heroTitle ?? '',
          subtitle: siteConfig?.heroSubtitle ?? '',
          imageUrl: siteConfig?.heroImageUrl ?? '/images/hero-courtyard.jpg',
          primaryCtaText: 'Kiểm tra phòng trống & giá',
          primaryCtaHref: '#tim-phong',
          secondaryCtaText: '',
          secondaryCtaHref: '/phong',
          overlayOpacity: 52,
          align: 'left',
        },
      });
    } else if (sec.id === 'booking_bar') {
      blocks.push({
        instanceId,
        type: 'booking_bar',
        enabled: Boolean(sec.enabled),
        variant: 'floating',
        props: {
          title: sec.title || 'Tìm phòng trống & nhận báo giá chuẩn',
          subtitle:
            sec.subtitle ||
            'Kiểm tra lịch thật và giá theo ngày thường, cuối tuần, Lễ/Khuyến mãi và mã ưu đãi trực tiếp từ LOM.',
          defaultLocationCode: '',
        },
      });
    } else if (sec.id === 'rooms') {
      blocks.push({
        instanceId,
        type: 'rooms',
        enabled: Boolean(sec.enabled),
        variant: 'properties_and_grid',
        props: {
          title: sec.title || 'Hệ thống phòng & không gian lưu trú',
          subtitle:
            sec.subtitle ||
            'Danh mục phòng được đồng bộ trực tiếp từ hệ thống vận hành LOM, luôn đúng sức chứa và bảng giá hiện hành.',
          locationCode: '',
          columns: 2,
          maxItems: 6,
          showProperties: true,
          showCta: true,
          ctaLabel: '',
        },
      });
    } else if (sec.id === 'promotions') {
      blocks.push({
        instanceId,
        type: 'promotions',
        enabled: Boolean(sec.enabled),
        variant: 'cards_photo',
        props: {
          title: sec.title || 'Chính sách ưu đãi & Đợt Lễ đang áp dụng',
          subtitle:
            sec.subtitle ||
            'Cập nhật minh bạch các đợt Lễ, khuyến mãi theo cơ sở và phụ thu khách thêm.',
          locationCode: '',
          maxItems: 6,
        },
      });
    } else if (sec.id === 'story') {
      blocks.push({
        instanceId,
        type: 'story',
        enabled: Boolean(sec.enabled),
        variant: 'photo_right',
        props: {
          title: siteConfig?.storyTitle ?? 'Không gian lưu trú được chăm chút như ngôi nhà thứ hai',
          markdown: siteConfig?.storyMarkdown ?? '',
          imageUrl: '',
          showLocations: true,
        },
      });
    } else if (sec.id === 'articles') {
      blocks.push({
        instanceId,
        type: 'articles',
        enabled: Boolean(sec.enabled),
        variant: 'editorial_grid',
        props: {
          title: sec.title || 'Tạp chí điểm đến & trải nghiệm',
          subtitle:
            sec.subtitle ||
            'Gợi ý lịch trình, ẩm thực địa phương và câu chuyện kiến trúc tại từng cơ sở.',
          locationCode: '',
          maxItems: 3,
        },
      });
    } else if (sec.id === 'contact') {
      blocks.push({
        instanceId,
        type: 'contact',
        enabled: Boolean(sec.enabled),
        variant: 'photo_banner',
        props: {
          title: sec.title || `Khám phá & Đặt phòng ${siteConfig?.brandName || 'The 18th Place'}`,
          subtitle:
            sec.subtitle ||
            'Đơn đặt gửi từ website ở trạng thái chờ xác nhận để lễ tân cơ sở kiểm tra và phản hồi nhanh nhất.',
          imageUrl: '',
          primaryCtaLabel: 'Đặt phòng trực tuyến',
          primaryCtaHref: '/phong',
          phone: siteConfig?.contactPhone ?? '',
          email: siteConfig?.contactEmail ?? '',
          address: siteConfig?.contactAddress ?? '',
        },
      });
    }
  }

  return sanitizePageBlocks(blocks);
}

export function blocksToLegacySections(blocks: PageBlock[]): HomepageSectionConfig[] {
  const seen = new Set<HomepageSectionId>();
  const out: HomepageSectionConfig[] = [];

  for (const blk of blocks) {
    if (!LEGACY_SECTION_IDS.has(blk.type as HomepageSectionId)) continue;
    const id = blk.type as HomepageSectionId;
    if (seen.has(id)) continue;
    seen.add(id);

    const title = typeof blk.props.title === 'string' && blk.props.title.trim() ? blk.props.title.trim() : undefined;
    const subtitle =
      typeof blk.props.subtitle === 'string' && blk.props.subtitle.trim() ? blk.props.subtitle.trim() : undefined;

    out.push({
      id,
      enabled: blk.enabled,
      ...(title ? { title } : {}),
      ...(subtitle ? { subtitle } : {}),
    });
  }

  for (const def of DEFAULT_HOMEPAGE_SECTIONS) {
    if (!seen.has(def.id)) {
      out.push({ ...def, enabled: false });
    }
  }

  return out;
}

export function buildDefaultHomeBlocks(siteConfig: Partial<SiteConfig>): PageBlock[] {
  return legacySectionsToBlocks(siteConfig.sections, siteConfig);
}

export function buildDefaultLocationBlocks(
  loc: Pick<LomCatalogLocation, 'code' | 'name' | 'type' | 'description' | 'address' | 'contactPhone' | 'coverImageUrl'> &
    Partial<Pick<LomCatalogLocation, 'defaultCheckInTime' | 'defaultCheckOutTime'>>,
  siteConfig?: Partial<SiteConfig>,
): PageBlock[] {
  const code = loc.code.toUpperCase();
  const checkInTime = loc.defaultCheckInTime || '14:00';
  const checkOutTime = loc.defaultCheckOutTime || '12:00';
  return sanitizePageBlocks([
    {
      instanceId: `blk_loc_${code}_hero`,
      type: 'hero',
      enabled: true,
      variant: 'split_editorial',
      props: {
        badge: `Cơ sở ${code} · ${loc.type}`,
        title: loc.name,
        subtitle: loc.description,
        imageUrl: loc.coverImageUrl || siteConfig?.heroImageUrl || '/images/hero-courtyard.jpg',
        primaryCtaText: 'Kiểm tra phòng trống & giá',
        primaryCtaHref: '#tim-phong',
        secondaryCtaText: 'Xem tất cả phòng',
        secondaryCtaHref: `/phong?location=${encodeURIComponent(code)}`,
        overlayOpacity: 48,
        align: 'left',
      },
    },
    {
      instanceId: `blk_loc_${code}_booking`,
      type: 'booking_bar',
      enabled: true,
      variant: 'card',
      props: {
        title: `Tìm phòng trống tại ${loc.name}`,
        subtitle: 'Kiểm tra lịch trống và nhận báo giá trực tiếp từ LOM theo số khách và ngày nhận/trả.',
        defaultLocationCode: code,
      },
    },
    {
      instanceId: `blk_loc_${code}_rooms`,
      type: 'rooms',
      enabled: true,
      variant: 'grid_only',
      props: {
        title: `Phòng đang mở đặt tại ${loc.name}`,
        subtitle: 'Tự sinh trực tiếp từ LOM · Chọn từng phòng để xem lịch trống và báo giá chi tiết.',
        locationCode: code,
        columns: 2,
        maxItems: 12,
        showProperties: false,
        showCta: false,
        ctaLabel: '',
      },
    },
    {
      instanceId: `blk_loc_${code}_promos`,
      type: 'promotions',
      enabled: true,
      variant: 'cards_photo',
      props: {
        title: `Đợt Lễ & Khuyến mãi tại cơ sở ${code}`,
        subtitle: 'Áp dụng tự động khi báo giá và đặt phòng trong thời gian hiệu lực.',
        locationCode: code,
        maxItems: 6,
      },
    },
    {
      instanceId: `blk_loc_${code}_map`,
      type: 'map_embed',
      enabled: true,
      variant: 'split_info',
      props: {
        title: `Vị trí & Hướng dẫn đến ${loc.name}`,
        subtitle: `Địa chỉ chính thức của cơ sở ${code}`,
        address: loc.address,
        hours: `Nhận phòng ${checkInTime} · Trả phòng ${checkOutTime}`,
        phone: loc.contactPhone || siteConfig?.contactPhone || '',
        embedUrl: '',
        note: 'Liên hệ lễ tân cơ sở nếu bạn cần hỗ trợ nhận phòng sớm hoặc đón sân bay.',
      },
    },
    {
      instanceId: `blk_loc_${code}_articles`,
      type: 'articles',
      enabled: true,
      variant: 'editorial_grid',
      props: {
        title: `Bài viết liên quan đến ${loc.name}`,
        subtitle: 'Gợi ý trải nghiệm và lịch trình địa phương dành riêng cho khách lưu trú.',
        locationCode: code,
        maxItems: 3,
      },
    },
  ]);
}
