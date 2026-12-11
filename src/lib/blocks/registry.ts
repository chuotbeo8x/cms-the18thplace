import type { BlockType, PageBlock, SiteConfig } from '@/lib/types';
import { sanitizePageBlocks } from './schema';

export type BlockCategory = 'lom' | 'content' | 'media' | 'conversion' | 'layout';

export interface BlockRegistryEntry {
  type: BlockType;
  category: BlockCategory;
  icon: string;
  isLomBound: boolean;
  allowMultiple: boolean;
  /** Mã các kiểu hiển thị; kiểu đầu tiên là mặc định. Tên hiển thị nằm trong admin.blocks.types.<loại>.variants. */
  variants: readonly string[];
  defaultProps: (ctx?: { siteConfig?: Partial<SiteConfig>; locationCode?: string }) => Record<string, unknown>;
}

export const BLOCK_CATEGORIES: readonly BlockCategory[] = ['lom', 'content', 'media', 'conversion', 'layout'];

/** Biểu tượng cho khối Tiện ích. Tên hiển thị nằm trong admin.blocks.icons. */
export const FEATURE_ICON_IDS = [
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

export const BLOCK_REGISTRY: Record<BlockType, BlockRegistryEntry> = {
  hero: {
    type: 'hero',
    category: 'lom',
    icon: 'image',
    isLomBound: false,
    allowMultiple: false,
    variants: ['full_bleed', 'split_editorial', 'minimal_compact'],
    defaultProps: (ctx) => ({
      badge: ctx?.siteConfig?.heroBadge || 'Đồng bộ phòng & bảng giá trực tiếp từ LOM',
      title: ctx?.siteConfig?.heroTitle || 'Chạm vào sự bình yên bản địa, đặt phòng chuẩn giá từng đêm',
      subtitle:
        ctx?.siteConfig?.heroSubtitle ||
        'Toàn bộ hạng phòng, lịch trống theo ngày, bảng giá cuối tuần và ưu đãi đều đồng bộ thời gian thực từ LOM.',
      imageUrl: ctx?.siteConfig?.heroImageUrl || '/images/hero-courtyard.jpg',
      primaryCtaText: 'Kiểm tra phòng trống & giá',
      primaryCtaHref: '#tim-phong',
      secondaryCtaText: 'Xem tất cả phòng',
      secondaryCtaHref: '/phong',
      overlayOpacity: 52,
      align: 'left',
    }),
  },

  booking_bar: {
    type: 'booking_bar',
    category: 'lom',
    icon: 'calendar-search',
    isLomBound: true,
    allowMultiple: false,
    variants: ['floating', 'card', 'compact'],
    defaultProps: (ctx) => ({
      title: 'Tìm phòng trống & nhận báo giá chuẩn',
      subtitle: 'Kiểm tra lịch thật và giá theo ngày thường, cuối tuần, Lễ/Khuyến mãi và mã ưu đãi trực tiếp từ LOM.',
      defaultLocationCode: ctx?.locationCode || '',
    }),
  },

  rooms: {
    type: 'rooms',
    category: 'lom',
    icon: 'bed-double',
    isLomBound: true,
    allowMultiple: true,
    variants: ['properties_and_grid', 'grid_only', 'featured_spotlight'],
    defaultProps: (ctx) => ({
      title: 'Hệ thống phòng & không gian lưu trú',
      subtitle: 'Danh mục phòng được đồng bộ trực tiếp từ hệ thống vận hành LOM, luôn đúng sức chứa và bảng giá hiện hành.',
      locationCode: ctx?.locationCode || '',
      columns: 2,
      maxItems: 6,
      showProperties: !ctx?.locationCode,
      showCta: true,
      ctaLabel: '',
    }),
  },

  promotions: {
    type: 'promotions',
    category: 'lom',
    icon: 'percent',
    isLomBound: true,
    allowMultiple: true,
    variants: ['cards_photo', 'compact_list', 'banner_strip'],
    defaultProps: (ctx) => ({
      title: 'Chính sách ưu đãi & Đợt Lễ đang áp dụng',
      subtitle: 'Cập nhật minh bạch các đợt Lễ, khuyến mãi theo cơ sở và phụ thu khách thêm.',
      locationCode: ctx?.locationCode || '',
      maxItems: 6,
    }),
  },

  articles: {
    type: 'articles',
    category: 'lom',
    icon: 'newspaper',
    isLomBound: true,
    allowMultiple: true,
    variants: ['editorial_grid', 'featured_plus_list'],
    defaultProps: (ctx) => ({
      title: 'Tạp chí điểm đến & trải nghiệm',
      subtitle: 'Gợi ý lịch trình, ẩm thực địa phương và câu chuyện kiến trúc tại từng cơ sở.',
      locationCode: ctx?.locationCode || '',
      maxItems: 3,
    }),
  },

  story: {
    type: 'story',
    category: 'content',
    icon: 'book-open',
    isLomBound: true,
    allowMultiple: true,
    variants: ['photo_right', 'photo_left', 'centered_editorial'],
    defaultProps: (ctx) => ({
      title: ctx?.siteConfig?.storyTitle || 'Không gian lưu trú được chăm chút như ngôi nhà thứ hai',
      markdown:
        ctx?.siteConfig?.storyMarkdown ||
        'Tại **The 18th Place**, mỗi cơ sở là một lát cắt kiến trúc bản địa — từ sân trong nắng ấm giữa lòng phố cổ tới đồi thông yên tĩnh.',
      imageUrl: '',
      showLocations: true,
    }),
  },

  rich_text: {
    type: 'rich_text',
    category: 'content',
    icon: 'file-text',
    isLomBound: false,
    allowMultiple: true,
    variants: ['centered', 'split_media_left', 'split_media_right'],
    defaultProps: () => ({
      eyebrow: 'Trải nghiệm bản địa',
      title: 'Dịch vụ chăm chút cho từng kỳ nghỉ',
      markdown:
        'Chúng tôi chuẩn bị sẵn trà sen ướp hương, gối lông vũ mềm mại và lịch trình gợi ý khám phá ẩm thực địa phương ngay khi bạn nhận phòng.\n\n- Miễn phí nhận phòng sớm khi còn phòng trống.\n- Hỗ trợ đặt xe sân bay & tour riêng theo yêu cầu.',
      imageUrl: '/images/room-deluxe.jpg',
      ctaLabel: 'Khám phá phòng nghỉ',
      ctaHref: '/phong',
    }),
  },

  features: {
    type: 'features',
    category: 'content',
    icon: 'sparkles',
    isLomBound: false,
    allowMultiple: true,
    variants: ['grid_3', 'grid_4', 'minimal_list'],
    defaultProps: () => ({
      title: 'Tiện ích chuẩn mực tại mọi cơ sở',
      subtitle: 'Những chi tiết nhỏ tạo nên sự thư thái trọn vẹn trong suốt kỳ lưu trú của bạn.',
      items: [
        { id: 'feat_1', icon: 'wifi', title: 'Wifi tốc độ cao', description: 'Đường truyền ổn định phục vụ làm việc từ xa và giải trí.' },
        { id: 'feat_2', icon: 'coffee', title: 'Trà & Cà phê bản địa', description: 'Phục vụ trà sen, cà phê rang xay mỗi sáng miễn phí tại sảnh.' },
        { id: 'feat_3', icon: 'trees', title: 'Sân vườn nhiều cây xanh', description: 'Không gian mở đón gió trời và ánh sáng tự nhiên.' },
        { id: 'feat_4', icon: 'shield', title: 'Xác nhận trực tiếp LOM', description: 'Minh bạch bảng giá cuối tuần, ngày lễ và không phí ẩn.' },
      ],
    }),
  },

  testimonials: {
    type: 'testimonials',
    category: 'content',
    icon: 'quote',
    isLomBound: false,
    allowMultiple: true,
    variants: ['cards_grid', 'spotlight_quote'],
    defaultProps: () => ({
      title: 'Cảm nhận từ những vị khách đã lưu trú',
      subtitle: 'Hơn 1.200 lượt đặt trực tiếp qua cổng LOM với trải nghiệm hài lòng.',
      items: [
        {
          id: 'rev_1',
          quote: 'Sân trong cực kỳ yên tĩnh dù nằm ngay khu phố cổ. Đặt trực tiếp trên website thấy ngay giá cuối tuần rõ ràng và không bị thu thêm phí ẩn.',
          author: 'Chị Minh Anh',
          roleOrStay: 'Lưu trú 3 đêm · Suite HN',
          locationCode: 'HN',
          rating: 5,
        },
        {
          id: 'rev_2',
          quote: 'Buổi sáng mở cửa sổ thấy rừng thông và sương mù Đà Lạt rất thư giãn. Nhân viên hỗ trợ nhận phòng nhanh và chuẩn bị trà nóng đón khách.',
          author: 'Anh Hoàng Nam',
          roleOrStay: 'Kỳ nghỉ gia đình · Đà Lạt',
          locationCode: 'DL',
          rating: 5,
        },
        {
          id: 'rev_3',
          quote: 'Thiết kế tinh tế, sạch sẽ và đúng 100% ảnh chụp. Gia đình mình đi 4 người được tính sẵn phụ thu minh bạch ngay bước báo giá.',
          author: 'Bạn Thảo Vy',
          roleOrStay: 'Nhóm bạn cuối tuần',
          locationCode: 'HN',
          rating: 5,
        },
      ],
    }),
  },

  faq: {
    type: 'faq',
    category: 'content',
    icon: 'help-circle',
    isLomBound: false,
    allowMultiple: true,
    variants: ['accordion', 'two_column'],
    defaultProps: () => ({
      title: 'Câu hỏi thường gặp',
      subtitle: 'Thông tin nhanh về quy trình giữ chỗ, giá cuối tuần và phụ thu tại The 18th Place.',
      items: [
        {
          id: 'faq_1',
          question: 'Khi gửi đặt phòng trên website, đơn của tôi có được giữ chỗ ngay không?',
          answer: 'Đơn đặt phòng gửi qua website được ghi nhận trực tiếp về hệ thống LOM ở trạng thái chờ xác nhận. Lễ tân cơ sở sẽ liên hệ xác nhận trong thời gian sớm nhất.',
        },
        {
          id: 'faq_2',
          question: 'Giá cuối tuần và phụ thu thêm khách được tính như thế nào?',
          answer: 'Hệ thống LOM tự động áp dụng giá cuối tuần theo đúng ngày quy định của từng cơ sở và cộng phụ thu khách vượt số lượng chuẩn ngay trong bước báo giá.',
        },
        {
          id: 'faq_3',
          question: 'Tôi có thể áp dụng mã ưu đãi khi đặt phòng không?',
          answer: 'Bạn có thể nhập mã ưu đãi ngay tại thanh tìm phòng hoặc trang chi tiết phòng để xem mức giảm trừ trực tiếp trước khi gửi đơn.',
        },
      ],
    }),
  },

  gallery: {
    type: 'gallery',
    category: 'media',
    icon: 'images',
    isLomBound: false,
    allowMultiple: true,
    variants: ['bento', 'grid_3', 'masonry_strip'],
    defaultProps: () => ({
      title: 'Góc nhìn kiến trúc & không gian',
      subtitle: 'Ánh nắng sớm xuyên qua hàng hiên gỗ, sân vườn nhiệt đới và nội thất thủ công.',
      items: [
        { id: 'gal_1', imageUrl: '/images/hero-courtyard.jpg', caption: 'Khoảng sân trong đầy nắng tại Hà Nội', tag: 'Sân vườn' },
        { id: 'gal_2', imageUrl: '/images/room-deluxe.jpg', caption: 'Suite ban công với nội thất gỗ tếch', tag: 'Phòng Suite' },
        { id: 'gal_3', imageUrl: '/images/room-garden.jpg', caption: 'Không gian xanh nhìn ra đồi thông', tag: 'Thư giãn' },
      ],
    }),
  },

  video_showcase: {
    type: 'video_showcase',
    category: 'media',
    icon: 'play-circle',
    isLomBound: false,
    allowMultiple: true,
    variants: ['cinematic_wide', 'split_story'],
    defaultProps: () => ({
      eyebrow: 'Thước phim không gian',
      title: 'Nhịp sống chậm tại The 18th Place',
      description: 'Khám phá hành trình từ sớm mai trong khu vườn Indochine tới hoàng hôn trên sườn đồi thông Đà Lạt.',
      videoUrl: '',
      posterUrl: '/images/hero-courtyard.jpg',
      ctaLabel: 'Xem các hạng phòng',
      ctaHref: '/phong',
    }),
  },

  map_embed: {
    type: 'map_embed',
    category: 'media',
    icon: 'map-pin',
    isLomBound: false,
    allowMultiple: true,
    variants: ['split_info', 'full_width'],
    defaultProps: (ctx) => ({
      title: 'Vị trí & Hướng dẫn di chuyển',
      subtitle: 'Thuận tiện kết nối tới trung tâm phố cổ và các điểm tham quan địa phương.',
      address: ctx?.siteConfig?.contactAddress || '18 Hàng Bạc, Hoàn Kiếm, Hà Nội',
      hours: 'Lễ tân hỗ trợ 08:00 – 22:00 hằng ngày',
      phone: ctx?.siteConfig?.contactPhone || '024 3825 1818',
      embedUrl: '',
      note: 'Hỗ trợ giữ hành lý miễn phí trước giờ nhận phòng và sau giờ trả phòng.',
    }),
  },

  promo_countdown: {
    type: 'promo_countdown',
    category: 'conversion',
    icon: 'timer',
    isLomBound: false,
    allowMultiple: true,
    variants: ['banner_moss', 'card_warm'],
    defaultProps: () => {
      const target = new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10);
      return {
        badge: 'Ưu đãi đặt sớm trực tiếp',
        title: 'Giảm 10% khi đặt trực tiếp từ website',
        description: 'Nhập mã ưu đãi bên dưới tại bước tìm phòng hoặc thanh toán để được khấu trừ trực tiếp trên tổng báo giá LOM.',
        endAt: target,
        voucherCode: 'WELCOME10',
        ctaLabel: 'Tìm phòng áp dụng mã ngay',
        ctaHref: '#tim-phong',
      };
    },
  },

  contact: {
    type: 'contact',
    category: 'conversion',
    icon: 'phone-call',
    isLomBound: false,
    allowMultiple: true,
    variants: ['photo_banner', 'warm_card'],
    defaultProps: (ctx) => ({
      title: `Khám phá & Đặt phòng ${ctx?.siteConfig?.brandName || 'The 18th Place'}`,
      subtitle: 'Đơn đặt gửi từ website ở trạng thái chờ xác nhận để lễ tân cơ sở kiểm tra và phản hồi nhanh nhất.',
      imageUrl: '',
      primaryCtaLabel: 'Đặt phòng trực tuyến',
      primaryCtaHref: '/phong',
      phone: ctx?.siteConfig?.contactPhone || '',
      email: ctx?.siteConfig?.contactEmail || '',
      address: ctx?.siteConfig?.contactAddress || '',
    }),
  },

  spacer_divider: {
    type: 'spacer_divider',
    category: 'layout',
    icon: 'minus',
    isLomBound: false,
    allowMultiple: true,
    variants: ['hairline', 'ornament', 'space_only'],
    defaultProps: () => ({
      label: '',
      heightPx: 32,
    }),
  },
};

export const BLOCK_PALETTE_LIST: BlockRegistryEntry[] = Object.values(BLOCK_REGISTRY);

export function createBlockInstance(
  type: BlockType,
  ctx?: { siteConfig?: Partial<SiteConfig>; locationCode?: string },
): PageBlock {
  const entry = BLOCK_REGISTRY[type];
  const randomSuffix = Math.random().toString(36).slice(2, 7);
  const raw: PageBlock = {
    instanceId: `blk_${type}_${Date.now().toString(36)}_${randomSuffix}`,
    type,
    enabled: true,
    variant: entry.variants[0],
    props: entry.defaultProps(ctx),
  };
  return sanitizePageBlocks([raw])[0];
}
