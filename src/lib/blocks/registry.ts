import type { BlockType, PageBlock, SiteConfig } from '@/lib/types';
import { sanitizePageBlocks } from './schema';

export type BlockCategory = 'lom' | 'content' | 'media' | 'conversion' | 'layout';

export interface BlockVariantOption {
  id: string;
  label: string;
}

export interface BlockFieldHint {
  key: string;
  label: string;
  help: string;
}

export interface BlockRegistryEntry {
  type: BlockType;
  label: string;
  category: BlockCategory;
  categoryLabel: string;
  description: string;
  icon: string;
  isLomBound: boolean;
  allowMultiple: boolean;
  variants: BlockVariantOption[];
  fields: BlockFieldHint[];
  defaultProps: (ctx?: { siteConfig?: Partial<SiteConfig>; locationCode?: string }) => Record<string, unknown>;
}

export const BLOCK_CATEGORY_LABELS: Record<BlockCategory, string> = {
  lom: 'Dữ liệu LOM trực tiếp',
  content: 'Nội dung & Câu chuyện',
  media: 'Hình ảnh & Bản đồ',
  conversion: 'Ưu đãi & Liên hệ',
  layout: 'Bố cục & Phân tách',
};

export const FEATURE_ICON_OPTIONS: Array<{ id: string; label: string }> = [
  { id: 'sparkles', label: 'Nổi bật (Sparkles)' },
  { id: 'wifi', label: 'Wifi tốc độ cao' },
  { id: 'coffee', label: 'Trà & Cà phê' },
  { id: 'trees', label: 'Sân vườn xanh' },
  { id: 'shield', label: 'An ninh & Riêng tư' },
  { id: 'clock', label: 'Hỗ trợ linh hoạt' },
  { id: 'map-pin', label: 'Vị trí trung tâm' },
  { id: 'sun', label: 'Ánh sáng tự nhiên' },
  { id: 'utensils', label: 'Bếp & Ẩm thực' },
  { id: 'car', label: 'Đỗ xe / Đưa đón' },
  { id: 'bath', label: 'Bồn tắm thư giãn' },
  { id: 'mountain', label: 'Cảnh quan đồi núi' },
  { id: 'heart', label: 'Chăm sóc tận tâm' },
  { id: 'award', label: 'Chuẩn Boutique' },
  { id: 'key', label: 'Nhận phòng nhanh' },
  { id: 'phone', label: 'Lễ tân 24/7' },
];

export const BLOCK_REGISTRY: Record<BlockType, BlockRegistryEntry> = {
  hero: {
    type: 'hero',
    label: 'Hero đầu trang',
    category: 'lom',
    categoryLabel: BLOCK_CATEGORY_LABELS.lom,
    description: 'Ảnh bìa lớn đầu trang kèm tiêu đề chính, huy hiệu và nút điều hướng.',
    icon: 'image',
    isLomBound: false,
    allowMultiple: false,
    variants: [
      { id: 'full_bleed', label: 'Toàn màn hình Editorial' },
      { id: 'split_editorial', label: 'Chia 2 cột chữ & ảnh' },
      { id: 'minimal_compact', label: 'Gọn nhẹ tối giản' },
    ],
    fields: [
      { key: 'badge', label: 'Huy hiệu nhỏ', help: 'Dòng nhãn phía trên tiêu đề lớn' },
      { key: 'title', label: 'Tiêu đề chính (H1)', help: 'Khẩu hiệu nổi bật nhất của trang' },
      { key: 'subtitle', label: 'Mô tả ngắn', help: 'Giải thích ngắn gọn giá trị lưu trú' },
      { key: 'imageUrl', label: 'Ảnh nền Hero', help: 'Tải lên hoặc dán đường dẫn ảnh HTTPS' },
      { key: 'overlayOpacity', label: 'Độ tối lớp phủ (%)', help: 'Giúp chữ trắng nổi bật trên ảnh nền' },
    ],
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
    label: 'Thanh tìm phòng LOM',
    category: 'lom',
    categoryLabel: BLOCK_CATEGORY_LABELS.lom,
    description: 'Kiểm tra lịch trống, sức chứa và báo giá thật từ LOM theo ngày và mã ưu đãi.',
    icon: 'calendar-search',
    isLomBound: true,
    allowMultiple: false,
    variants: [
      { id: 'floating', label: 'Nổi đè nhẹ lên Hero' },
      { id: 'card', label: 'Thẻ tiêu chuẩn có tiêu đề' },
      { id: 'compact', label: 'Thanh ngang gọn' },
    ],
    fields: [
      { key: 'title', label: 'Tiêu đề mục', help: 'Hiển thị khi không ở chế độ nổi đè Hero' },
      { key: 'subtitle', label: 'Mô tả ngắn', help: 'Gợi ý hướng dẫn khách tra cứu giá' },
      { key: 'defaultLocationCode', label: 'Cơ sở mặc định', help: 'Để trống để chọn cơ sở đầu tiên từ LOM' },
    ],
    defaultProps: (ctx) => ({
      title: 'Tìm phòng trống & nhận báo giá chuẩn',
      subtitle: 'Kiểm tra lịch thật và giá theo ngày thường, cuối tuần, Lễ/Khuyến mãi và mã ưu đãi trực tiếp từ LOM.',
      defaultLocationCode: ctx?.locationCode || '',
    }),
  },

  rooms: {
    type: 'rooms',
    label: 'Danh sách phòng LOM',
    category: 'lom',
    categoryLabel: BLOCK_CATEGORY_LABELS.lom,
    description: 'Hiển thị cơ sở và hạng phòng thật đồng bộ 1 chiều từ LOM (khóa giá & sức chứa gốc).',
    icon: 'bed-double',
    isLomBound: true,
    allowMultiple: true,
    variants: [
      { id: 'properties_and_grid', label: 'Thẻ cơ sở + Lưới phòng' },
      { id: 'grid_only', label: 'Chỉ lưới phòng' },
      { id: 'featured_spotlight', label: 'Phòng tiêu điểm + Lưới' },
    ],
    fields: [
      { key: 'title', label: 'Tiêu đề khối', help: 'Ví dụ: Hệ thống phòng & không gian lưu trú' },
      { key: 'locationCode', label: 'Lọc theo cơ sở LOM', help: 'Chọn tất cả hoặc giới hạn 1 mã cơ sở' },
      { key: 'columns', label: 'Số cột hiển thị', help: '2 cột (rộng) hoặc 3 cột (nhiều phòng)' },
      { key: 'maxItems', label: 'Số phòng tối đa', help: 'Giới hạn từ 1 đến 24 phòng' },
    ],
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
    label: 'Ưu đãi & Đợt Lễ LOM',
    category: 'lom',
    categoryLabel: BLOCK_CATEGORY_LABELS.lom,
    description: 'Tự động lấy các quy tắc giá activeRateRules đang hiệu lực từ hệ thống LOM.',
    icon: 'percent',
    isLomBound: true,
    allowMultiple: true,
    variants: [
      { id: 'cards_photo', label: 'Thẻ ảnh Editorial' },
      { id: 'compact_list', label: 'Danh sách tóm tắt gọn' },
      { id: 'banner_strip', label: 'Dải thẻ nổi bật' },
    ],
    fields: [
      { key: 'title', label: 'Tiêu đề khối', help: 'Tiêu đề hiển thị phía trên các đợt ưu đãi' },
      { key: 'locationCode', label: 'Lọc theo cơ sở LOM', help: 'Để trống để hiển thị toàn bộ cơ sở' },
      { key: 'maxItems', label: 'Số quy tắc tối đa', help: 'Giới hạn từ 1 đến 12 mục' },
    ],
    defaultProps: (ctx) => ({
      title: 'Chính sách ưu đãi & Đợt Lễ đang áp dụng',
      subtitle: 'Cập nhật minh bạch các đợt Lễ, khuyến mãi theo cơ sở và phụ thu khách thêm.',
      locationCode: ctx?.locationCode || '',
      maxItems: 6,
    }),
  },

  articles: {
    type: 'articles',
    label: 'Bài viết tạp chí CMS',
    category: 'lom',
    categoryLabel: BLOCK_CATEGORY_LABELS.lom,
    description: 'Hiển thị các bài viết đã xuất bản từ CMS (hỗ trợ lọc theo cơ sở LOM).',
    icon: 'newspaper',
    isLomBound: true,
    allowMultiple: true,
    variants: [
      { id: 'editorial_grid', label: 'Lưới 3 cột Tạp chí' },
      { id: 'featured_plus_list', label: '1 bài nổi bật + Danh sách' },
    ],
    fields: [
      { key: 'title', label: 'Tiêu đề khối', help: 'Ví dụ: Tạp chí điểm đến & trải nghiệm' },
      { key: 'locationCode', label: 'Lọc theo cơ sở', help: 'Chỉ lấy bài viết gắn mã cơ sở (nếu chọn)' },
      { key: 'maxItems', label: 'Số bài tối đa', help: 'Từ 1 đến 12 bài viết' },
    ],
    defaultProps: (ctx) => ({
      title: 'Tạp chí điểm đến & trải nghiệm',
      subtitle: 'Gợi ý lịch trình, ẩm thực địa phương và câu chuyện kiến trúc tại từng cơ sở.',
      locationCode: ctx?.locationCode || '',
      maxItems: 3,
    }),
  },

  story: {
    type: 'story',
    label: 'Câu chuyện thương hiệu',
    category: 'content',
    categoryLabel: BLOCK_CATEGORY_LABELS.content,
    description: 'Khối biên tập Markdown an toàn kết hợp ảnh minh họa và giờ nhận/trả các cơ sở LOM.',
    icon: 'book-open',
    isLomBound: true,
    allowMultiple: true,
    variants: [
      { id: 'photo_right', label: 'Chữ trái · Ảnh phải' },
      { id: 'photo_left', label: 'Ảnh trái · Chữ phải' },
      { id: 'centered_editorial', label: 'Căn giữa trang editorial' },
    ],
    fields: [
      { key: 'title', label: 'Tiêu đề câu chuyện', help: 'Tiêu đề lớn của phần giới thiệu' },
      { key: 'markdown', label: 'Nội dung (Markdown)', help: 'Hỗ trợ **đậm**, tiêu đề ##, danh sách - và trích dẫn >' },
      { key: 'imageUrl', label: 'Ảnh minh họa', help: 'Để trống sẽ tự chọn ảnh đẹp từ cơ sở LOM' },
    ],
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
    label: 'Khối nội dung tự do',
    category: 'content',
    categoryLabel: BLOCK_CATEGORY_LABELS.content,
    description: 'Khối Markdown tự do kèm ảnh minh họa và nút CTA chuyển hướng.',
    icon: 'file-text',
    isLomBound: false,
    allowMultiple: true,
    variants: [
      { id: 'centered', label: 'Cột chữ căn giữa' },
      { id: 'split_media_left', label: 'Ảnh bên trái · Chữ phải' },
      { id: 'split_media_right', label: 'Chữ bên trái · Ảnh phải' },
    ],
    fields: [
      { key: 'eyebrow', label: 'Nhãn nhỏ phía trên', help: 'Ví dụ: Đặc quyền đặt trực tiếp' },
      { key: 'title', label: 'Tiêu đề mục', help: 'Tiêu đề chính của đoạn nội dung' },
      { key: 'markdown', label: 'Nội dung Markdown', help: 'Soạn thảo tự do bằng Markdown an toàn' },
    ],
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
    label: 'Tiện ích & Điểm nổi bật',
    category: 'content',
    categoryLabel: BLOCK_CATEGORY_LABELS.content,
    description: 'Lưới biểu tượng Lucide giới thiệu tiện nghi, dịch vụ và cam kết chất lượng.',
    icon: 'sparkles',
    isLomBound: false,
    allowMultiple: true,
    variants: [
      { id: 'grid_3', label: 'Lưới 3 cột' },
      { id: 'grid_4', label: 'Lưới 4 cột' },
      { id: 'minimal_list', label: 'Danh sách tối giản' },
    ],
    fields: [
      { key: 'title', label: 'Tiêu đề mục', help: 'Ví dụ: Tiện ích chuẩn mực tại mọi cơ sở' },
      { key: 'items', label: 'Danh sách tiện ích', help: 'Kéo thả để sắp xếp tối đa 12 mục' },
    ],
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
    label: 'Đánh giá từ khách hàng',
    category: 'content',
    categoryLabel: BLOCK_CATEGORY_LABELS.content,
    description: 'Trích dẫn nhận xét thực tế, số sao và cơ sở đã lưu trú.',
    icon: 'quote',
    isLomBound: false,
    allowMultiple: true,
    variants: [
      { id: 'cards_grid', label: 'Lưới thẻ đánh giá' },
      { id: 'spotlight_quote', label: 'Trích dẫn tiêu điểm' },
    ],
    fields: [
      { key: 'title', label: 'Tiêu đề mục', help: 'Ví dụ: Cảm nhận từ những vị khách đã ghé thăm' },
      { key: 'items', label: 'Danh sách đánh giá', help: 'Thêm hoặc kéo thả sắp xếp tối đa 12 nhận xét' },
    ],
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
    label: 'Câu hỏi thường gặp (FAQ)',
    category: 'content',
    categoryLabel: BLOCK_CATEGORY_LABELS.content,
    description: 'Giải đáp chính sách nhận trả phòng, hủy đổi, phụ thu khách và hóa đơn.',
    icon: 'help-circle',
    isLomBound: false,
    allowMultiple: true,
    variants: [
      { id: 'accordion', label: 'Đóng/Mở Accordion' },
      { id: 'two_column', label: 'Lưới 2 cột' },
    ],
    fields: [
      { key: 'title', label: 'Tiêu đề mục', help: 'Ví dụ: Câu hỏi thường gặp trước khi đặt phòng' },
      { key: 'items', label: 'Danh sách câu hỏi', help: 'Thêm tối đa 12 câu hỏi và kéo thả sắp xếp' },
    ],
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
    label: 'Album ảnh không gian',
    category: 'media',
    categoryLabel: BLOCK_CATEGORY_LABELS.media,
    description: 'Trưng bày bộ sưu tập ảnh kiến trúc, phòng nghỉ và góc check-in.',
    icon: 'images',
    isLomBound: false,
    allowMultiple: true,
    variants: [
      { id: 'bento', label: 'Bento nổi bật ảnh đầu' },
      { id: 'grid_3', label: 'Lưới 3 cột đồng đều' },
      { id: 'masonry_strip', label: 'Dải ảnh nghệ thuật' },
    ],
    fields: [
      { key: 'title', label: 'Tiêu đề album', help: 'Ví dụ: Khoảnh khắc kiến trúc & ánh sáng' },
      { key: 'items', label: 'Danh sách ảnh', help: 'Tải lên hoặc dán URL ảnh và kéo thả sắp xếp' },
    ],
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
    label: 'Video giới thiệu (YouTube/Vimeo)',
    category: 'media',
    categoryLabel: BLOCK_CATEGORY_LABELS.media,
    description: 'Nhúng video YouTube hoặc Vimeo an toàn kèm mô tả câu chuyện không gian.',
    icon: 'play-circle',
    isLomBound: false,
    allowMultiple: true,
    variants: [
      { id: 'cinematic_wide', label: 'Khung rộng 16:9 điện ảnh' },
      { id: 'split_story', label: 'Chia đôi Video & Mô tả' },
    ],
    fields: [
      { key: 'videoUrl', label: 'Liên kết YouTube / Vimeo', help: 'Chỉ chấp nhận URL YouTube hoặc Vimeo hợp lệ' },
      { key: 'posterUrl', label: 'Ảnh bìa dự phòng', help: 'Hiển thị khi chưa gắn URL video' },
    ],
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
    label: 'Bản đồ & Chỉ đường',
    category: 'media',
    categoryLabel: BLOCK_CATEGORY_LABELS.media,
    description: 'Nhúng Google Maps an toàn kèm địa chỉ, giờ mở cửa và số điện thoại cơ sở.',
    icon: 'map-pin',
    isLomBound: false,
    allowMultiple: true,
    variants: [
      { id: 'split_info', label: 'Thông tin trái · Bản đồ phải' },
      { id: 'full_width', label: 'Bản đồ rộng toàn khung' },
    ],
    fields: [
      { key: 'address', label: 'Địa chỉ cơ sở', help: 'Tự động tạo bản đồ Google Maps nếu bỏ trống link nhúng' },
      { key: 'embedUrl', label: 'URL Google Maps Embed (tùy chọn)', help: 'Chỉ chấp nhận google.com/maps/embed hoặc maps.google.com/maps?...output=embed' },
    ],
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
    label: 'Đếm ngược ưu đãi & Voucher',
    category: 'conversion',
    categoryLabel: BLOCK_CATEGORY_LABELS.conversion,
    description: 'Đồng hồ đếm ngược thời gian thực kèm nút sao chép mã voucher LOM.',
    icon: 'timer',
    isLomBound: false,
    allowMultiple: true,
    variants: [
      { id: 'banner_moss', label: 'Banner nền màu chủ đạo' },
      { id: 'card_warm', label: 'Thẻ nền ấm tinh tế' },
    ],
    fields: [
      { key: 'endAt', label: 'Thời điểm kết thúc', help: 'Định dạng YYYY-MM-DD hoặc ISO datetime' },
      { key: 'voucherCode', label: 'Mã ưu đãi', help: 'Khách có thể bấm 1 chạm để sao chép' },
    ],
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
    label: 'Banner liên hệ & Đặt phòng',
    category: 'conversion',
    categoryLabel: BLOCK_CATEGORY_LABELS.conversion,
    description: 'Lời kêu gọi đặt phòng cuối trang kèm số hotline, email và địa chỉ.',
    icon: 'phone-call',
    isLomBound: false,
    allowMultiple: true,
    variants: [
      { id: 'photo_banner', label: 'Banner ảnh phủ tối Editorial' },
      { id: 'warm_card', label: 'Thẻ thông tin liên hệ 2 cột' },
    ],
    fields: [
      { key: 'title', label: 'Tiêu đề kêu gọi', help: 'Ví dụ: Khám phá & Đặt phòng The 18th Place' },
      { key: 'phone', label: 'Hotline', help: 'Để trống sẽ dùng số điện thoại chung của thương hiệu' },
    ],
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
    label: 'Khoảng trống & Đường kẻ',
    category: 'layout',
    categoryLabel: BLOCK_CATEGORY_LABELS.layout,
    description: 'Tạo nhịp thở khoảng cách hoặc đường phân cách trang nhã giữa các khối.',
    icon: 'minus',
    isLomBound: false,
    allowMultiple: true,
    variants: [
      { id: 'hairline', label: 'Đường kẻ mảnh tinh tế' },
      { id: 'ornament', label: 'Đường kẻ có điểm nhấn' },
      { id: 'space_only', label: 'Chỉ khoảng trống' },
    ],
    fields: [
      { key: 'label', label: 'Chữ giữa đường kẻ (tùy chọn)', help: 'Hiển thị ở kiểu Đường kẻ có điểm nhấn' },
      { key: 'heightPx', label: 'Chiều cao đệm (px)', help: 'Từ 8px đến 160px' },
    ],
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
    variant: entry.variants[0].id,
    props: entry.defaultProps(ctx),
  };
  return sanitizePageBlocks([raw])[0];
}
