import type { BlockType } from '@/lib/types';

/**
 * Các ô sửa nội dung của từng loại khối, viết dạng khai báo.
 * BlockInspectorPanel đọc danh sách này rồi vẽ bằng thành phần chung (Field, TextInput, ImageInput...).
 * Nhãn lấy từ admin.blocks.types.<loại>.fields.<key>, không có thì lấy admin.blocks.fields.<key>.
 * Gợi ý lấy từ admin.blocks.types.<loại>.hints.<key> hoặc admin.blocks.hints.<hint>.
 * newItem trả về nội dung mẫu cho web (giống defaultProps trong registry), không phải chữ của trang quản trị.
 */

interface FieldBase {
  key: string;
  /** Mã gợi ý dùng chung trong admin.blocks.hints, khi không có gợi ý riêng của khối. */
  hint?: string;
  /** Chỉ hiện khi điều kiện đúng (ví dụ nút đang bật). */
  showIf?: (props: Record<string, unknown>) => boolean;
}

export type BlockFieldSpec =
  | (FieldBase & { kind: 'text'; placeholder?: string; upperCase?: boolean })
  | (FieldBase & { kind: 'textarea'; rows?: number })
  | (FieldBase & { kind: 'markdown' })
  | (FieldBase & { kind: 'image' })
  | (FieldBase & { kind: 'date' })
  | (FieldBase & { kind: 'number'; min: number; max: number; fallback: number })
  | (FieldBase & { kind: 'range'; min: number; max: number; step?: number; fallback: number; unit: '%' | 'px' })
  | (FieldBase & { kind: 'columns'; options: readonly number[]; fallback: number })
  | (FieldBase & { kind: 'align' })
  | (FieldBase & { kind: 'switch'; fallback: boolean; onlyVariant?: string })
  | (FieldBase & { kind: 'location'; empty: 'allLocations' | 'firstLocation' })
  | (FieldBase & { kind: 'mapUrl' })
  | (FieldBase & { kind: 'videoUrl' })
  | (FieldBase & { kind: 'pair'; fields: [BlockFieldSpec, BlockFieldSpec] })
  | (FieldBase & {
      kind: 'list';
      idPrefix: string;
      items: BlockItemFieldSpec[];
      newItem: (ctx: { firstLocationCode: string }) => Record<string, unknown>;
    });

/** Ô trong từng mục của một danh sách (ảnh, tiện ích, nhận xét, câu hỏi). Nhãn ở admin.blocks.types.<loại>.items.<key>. */
export type BlockItemFieldSpec =
  | { key: string; kind: 'text'; upperCase?: boolean; hint?: boolean }
  | { key: string; kind: 'textarea'; rows?: number }
  | { key: string; kind: 'image' }
  | { key: string; kind: 'icon' }
  | { key: string; kind: 'rating' };

const title: BlockFieldSpec = { kind: 'text', key: 'title' };
const subtitle: BlockFieldSpec = { kind: 'textarea', key: 'subtitle', rows: 2 };
const cta: BlockFieldSpec = {
  kind: 'pair',
  key: 'cta',
  fields: [
    { kind: 'text', key: 'ctaLabel' },
    { kind: 'text', key: 'ctaHref', hint: 'ctaHref' },
  ],
};

export const BLOCK_FIELDS: Record<BlockType, BlockFieldSpec[]> = {
  hero: [
    { kind: 'text', key: 'badge' },
    { kind: 'textarea', key: 'title', rows: 2 },
    { kind: 'textarea', key: 'subtitle', rows: 3 },
    { kind: 'image', key: 'imageUrl' },
    {
      kind: 'pair',
      key: 'primaryCta',
      fields: [
        { kind: 'text', key: 'primaryCtaText' },
        { kind: 'text', key: 'primaryCtaHref', hint: 'ctaHref' },
      ],
    },
    {
      kind: 'pair',
      key: 'secondaryCta',
      fields: [
        { kind: 'text', key: 'secondaryCtaText' },
        { kind: 'text', key: 'secondaryCtaHref' },
      ],
    },
    { kind: 'range', key: 'overlayOpacity', min: 0, max: 85, fallback: 52, unit: '%' },
    { kind: 'align', key: 'align' },
  ],
  booking_bar: [title, subtitle, { kind: 'location', key: 'defaultLocationCode', empty: 'firstLocation' }],
  rooms: [
    title,
    subtitle,
    { kind: 'location', key: 'locationCode', empty: 'allLocations' },
    {
      kind: 'pair',
      key: 'layout',
      fields: [
        { kind: 'columns', key: 'columns', options: [2, 3], fallback: 2 },
        { kind: 'number', key: 'maxItems', min: 1, max: 24, fallback: 6 },
      ],
    },
    { kind: 'switch', key: 'showProperties', fallback: true, onlyVariant: 'properties_and_grid' },
    { kind: 'switch', key: 'showCta', fallback: true },
    { kind: 'text', key: 'ctaLabel', showIf: (props) => props.showCta !== false },
  ],
  promotions: [
    title,
    subtitle,
    { kind: 'location', key: 'locationCode', empty: 'allLocations' },
    { kind: 'number', key: 'maxItems', min: 1, max: 12, fallback: 6 },
  ],
  articles: [
    title,
    subtitle,
    { kind: 'location', key: 'locationCode', empty: 'allLocations' },
    { kind: 'number', key: 'maxItems', min: 1, max: 12, fallback: 3 },
  ],
  story: [
    title,
    { kind: 'markdown', key: 'markdown' },
    { kind: 'image', key: 'imageUrl' },
    { kind: 'switch', key: 'showLocations', fallback: true },
  ],
  rich_text: [
    { kind: 'text', key: 'eyebrow' },
    title,
    { kind: 'markdown', key: 'markdown' },
    { kind: 'image', key: 'imageUrl', hint: 'imageOptional' },
    cta,
  ],
  gallery: [
    title,
    subtitle,
    {
      kind: 'list',
      key: 'items',
      idPrefix: 'gal',
      items: [
        { kind: 'image', key: 'imageUrl' },
        { kind: 'text', key: 'caption' },
        { kind: 'text', key: 'tag' },
      ],
      newItem: () => ({ imageUrl: '/images/room-deluxe.jpg', caption: 'Góc không gian mới', tag: 'Không gian' }),
    },
  ],
  features: [
    title,
    subtitle,
    {
      kind: 'list',
      key: 'items',
      idPrefix: 'feat',
      items: [
        { kind: 'icon', key: 'icon' },
        { kind: 'text', key: 'title' },
        { kind: 'textarea', key: 'description', rows: 2 },
      ],
      newItem: () => ({
        icon: 'sparkles',
        title: 'Tiện ích mới',
        description: 'Mô tả ngắn về tiện ích dành cho khách lưu trú.',
      }),
    },
  ],
  testimonials: [
    title,
    subtitle,
    {
      kind: 'list',
      key: 'items',
      idPrefix: 'rev',
      items: [
        { kind: 'textarea', key: 'quote', rows: 3 },
        { kind: 'text', key: 'author' },
        { kind: 'rating', key: 'rating' },
        { kind: 'text', key: 'roleOrStay', hint: true },
        { kind: 'text', key: 'locationCode', upperCase: true },
      ],
      newItem: ({ firstLocationCode }) => ({
        quote: 'Không gian sạch đẹp, nhân viên chu đáo và đặt phòng rất thuận tiện.',
        author: 'Khách lưu trú',
        roleOrStay: 'Lưu trú cuối tuần',
        locationCode: firstLocationCode,
        rating: 5,
      }),
    },
  ],
  faq: [
    title,
    subtitle,
    {
      kind: 'list',
      key: 'items',
      idPrefix: 'faq',
      items: [
        { kind: 'text', key: 'question' },
        { kind: 'textarea', key: 'answer', rows: 3 },
      ],
      newItem: () => ({ question: 'Câu hỏi mới của khách?', answer: 'Câu trả lời ngắn và rõ ràng.' }),
    },
  ],
  map_embed: [
    title,
    { kind: 'text', key: 'subtitle' },
    { kind: 'text', key: 'address' },
    {
      kind: 'pair',
      key: 'contact',
      fields: [
        { kind: 'text', key: 'hours' },
        { kind: 'text', key: 'phone' },
      ],
    },
    { kind: 'mapUrl', key: 'embedUrl' },
    { kind: 'textarea', key: 'note', rows: 2 },
  ],
  video_showcase: [
    { kind: 'text', key: 'eyebrow' },
    title,
    { kind: 'textarea', key: 'description', rows: 3 },
    { kind: 'videoUrl', key: 'videoUrl' },
    { kind: 'image', key: 'posterUrl' },
    cta,
  ],
  promo_countdown: [
    { kind: 'text', key: 'badge' },
    title,
    { kind: 'textarea', key: 'description', rows: 3 },
    {
      kind: 'pair',
      key: 'offer',
      fields: [
        { kind: 'date', key: 'endAt' },
        { kind: 'text', key: 'voucherCode', upperCase: true },
      ],
    },
    cta,
  ],
  contact: [
    title,
    { kind: 'textarea', key: 'subtitle', rows: 3 },
    { kind: 'image', key: 'imageUrl', hint: 'imageOptional' },
    {
      kind: 'pair',
      key: 'primaryCta',
      fields: [
        { kind: 'text', key: 'primaryCtaLabel' },
        { kind: 'text', key: 'primaryCtaHref', hint: 'ctaHref' },
      ],
    },
    {
      kind: 'pair',
      key: 'contact',
      fields: [
        { kind: 'text', key: 'phone' },
        { kind: 'text', key: 'email' },
      ],
    },
    { kind: 'text', key: 'address' },
  ],
  spacer_divider: [
    { kind: 'text', key: 'label', placeholder: '✦' },
    { kind: 'range', key: 'heightPx', min: 8, max: 160, step: 4, fallback: 32, unit: 'px' },
  ],
};

/** Mọi ô của một khối, kể cả ô nằm trong cặp, để kiểm tra đủ nhãn. */
export function flattenBlockFields(specs: BlockFieldSpec[]): BlockFieldSpec[] {
  return specs.flatMap((spec) => (spec.kind === 'pair' ? flattenBlockFields(spec.fields) : [spec]));
}
