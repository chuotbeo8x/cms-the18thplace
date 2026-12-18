import type {
  ColorMode,
  CornerStyle,
  HeadingFont,
  HomepageSectionConfig,
  SectionDensity,
  TextSize,
  ThemeHue,
  ThemeNeutral,
  ThemeSettings,
  ThemeTokens,
} from './types';

/**
 * Giao diện gốc duy nhất của hệ thống, dựng hoàn toàn trên bộ token chuẩn của Tailwind.
 * Người dùng chọn: dải màu thương hiệu, dải màu nhấn, dải màu xám nền, sáng/tối,
 * kiểu chữ tiêu đề, cỡ chữ, bo góc, khoảng cách. Không có mã màu hay kích thước tự đặt:
 * mỗi lựa chọn chỉ trỏ vào một dải màu hoặc một bậc có sẵn của Tailwind.
 */

/** Các dải màu có sắc của Tailwind, dùng cho màu thương hiệu và màu nhấn. */
export const THEME_HUES: ThemeHue[] = [
  'red',
  'orange',
  'amber',
  'yellow',
  'lime',
  'green',
  'emerald',
  'teal',
  'cyan',
  'sky',
  'blue',
  'indigo',
  'violet',
  'purple',
  'fuchsia',
  'pink',
  'rose',
];

/** Các dải màu xám của Tailwind, dùng cho nền, chữ và viền. */
export const THEME_NEUTRALS: ThemeNeutral[] = [
  'stone',
  'neutral',
  'zinc',
  'gray',
  'slate',
  'taupe',
  'olive',
  'mist',
  'mauve',
];

/** Các bậc của một dải màu Tailwind. */
export const COLOR_SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;

export const DEFAULT_THEME_SETTINGS: ThemeSettings = {
  brandColor: 'emerald',
  accentColor: null,
  neutralColor: 'stone',
  colorMode: 'light',
  headingFont: 'serif',
  textSize: 'normal',
  corners: 'soft',
  density: 'normal',
};

export const HEADING_FONTS: HeadingFont[] = ['serif', 'sans'];
export const TEXT_SIZES: TextSize[] = ['normal', 'large'];
export const CORNER_STYLES: CornerStyle[] = ['square', 'soft', 'round'];
export const SECTION_DENSITIES: SectionDensity[] = ['compact', 'normal', 'airy'];

export const DEFAULT_HOMEPAGE_SECTIONS: HomepageSectionConfig[] = [
  { id: 'hero', enabled: true },
  {
    id: 'booking_bar',
    enabled: true,
    title: 'Tìm phòng trống & nhận báo giá chuẩn',
    subtitle: 'Kiểm tra lịch thật và giá theo ngày thường, cuối tuần, Lễ/Khuyến mãi và mã ưu đãi trực tiếp từ LOM.',
  },
  {
    id: 'rooms',
    enabled: true,
    title: 'Hệ thống phòng & không gian lưu trú',
    subtitle: 'Danh mục phòng được đồng bộ trực tiếp từ hệ thống vận hành LOM, luôn đúng sức chứa và bảng giá hiện hành.',
  },
  {
    id: 'promotions',
    enabled: true,
    title: 'Chính sách ưu đãi & Đợt Lễ đang áp dụng',
    subtitle: 'Cập nhật minh bạch các đợt Lễ, khuyến mãi theo cơ sở và phụ thu khách thêm.',
  },
  { id: 'story', enabled: true },
  {
    id: 'articles',
    enabled: true,
    title: 'Tạp chí điểm đến & trải nghiệm',
    subtitle: 'Gợi ý lịch trình, ẩm thực địa phương và câu chuyện kiến trúc tại từng cơ sở.',
  },
  {
    id: 'contact',
    enabled: true,
    title: 'Khám phá & Đặt phòng The 18th Place',
    subtitle: 'Đơn đặt gửi từ website ở trạng thái chờ xác nhận để lễ tân cơ sở kiểm tra và phản hồi nhanh nhất.',
  },
];

/** Có phải tên một dải màu Tailwind dùng được làm màu chính không. */
export function isThemeHue(value: unknown): value is ThemeHue {
  return THEME_HUES.includes(value as ThemeHue);
}

function pickOption<T extends string>(value: unknown, options: readonly T[], fallback: T): T {
  return options.includes(value as T) ? (value as T) : fallback;
}

/** Làm sạch cài đặt giao diện đọc từ nơi lưu hoặc từ yêu cầu gửi lên. Giá trị lạ trở về giá trị gốc. */
export function sanitizeThemeSettings(input: unknown): ThemeSettings {
  const base = DEFAULT_THEME_SETTINGS;
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { ...base };
  const obj = input as Record<string, unknown>;
  return {
    brandColor: pickOption(obj.brandColor, THEME_HUES, base.brandColor),
    accentColor: isThemeHue(obj.accentColor) ? obj.accentColor : null,
    neutralColor: pickOption(obj.neutralColor, THEME_NEUTRALS, base.neutralColor),
    colorMode: pickOption<ColorMode>(obj.colorMode, ['light', 'dark'], base.colorMode),
    headingFont: pickOption(obj.headingFont, HEADING_FONTS, base.headingFont),
    textSize: pickOption(obj.textSize, TEXT_SIZES, base.textSize),
    corners: pickOption(obj.corners, CORNER_STYLES, base.corners),
    density: pickOption(obj.density, SECTION_DENSITIES, base.density),
  };
}

/** Giao diện đã làm sạch, màu nhấn trống thì lấy theo màu thương hiệu. */
export function resolveTheme(input: unknown): ThemeTokens {
  const settings = sanitizeThemeSettings(input);
  return {
    colorMode: settings.colorMode,
    brand: settings.brandColor,
    accent: settings.accentColor ?? settings.brandColor,
    neutral: settings.neutralColor,
    headingFont: settings.headingFont,
    textSize: settings.textSize,
    corners: settings.corners,
    density: settings.density,
  };
}

/** Một màu của Tailwind theo tên dải và bậc, ví dụ var(--color-emerald-800). */
export function tailwindColor(family: ThemeHue | ThemeNeutral, shade: (typeof COLOR_SHADES)[number]): string {
  return `var(--color-${family}-${shade})`;
}

function aliasPalette(alias: string, family: ThemeHue | ThemeNeutral): Record<string, string> {
  return Object.fromEntries(
    COLOR_SHADES.map((shade) => [`--color-${alias}-${shade}`, tailwindColor(family, shade)]),
  );
}

/*
 * Bo góc và cỡ chữ: chỉ đổi sang một bậc khác có sẵn của Tailwind. Ghi giá trị số
 * (đúng như theme.css của Tailwind) vì một biến trỏ sang biến cùng tên nhóm trên
 * cùng phần tử sẽ trỏ dây chuyền.
 */
const TAILWIND_RADIUS = {
  xs: '0.125rem',
  sm: '0.25rem',
  md: '0.375rem',
  lg: '0.5rem',
  xl: '0.75rem',
  '2xl': '1rem',
  '3xl': '1.5rem',
  '4xl': '2rem',
} as const;

const CORNER_RADII: Record<CornerStyle, Record<string, string>> = {
  square: {
    '--radius-sm': TAILWIND_RADIUS.xs,
    '--radius-md': TAILWIND_RADIUS.xs,
    '--radius-lg': TAILWIND_RADIUS.sm,
    '--radius-xl': TAILWIND_RADIUS.sm,
    '--radius-2xl': TAILWIND_RADIUS.md,
    '--radius-3xl': TAILWIND_RADIUS.md,
  },
  soft: {},
  round: {
    '--radius-sm': TAILWIND_RADIUS.md,
    '--radius-md': TAILWIND_RADIUS.lg,
    '--radius-lg': TAILWIND_RADIUS.xl,
    '--radius-xl': TAILWIND_RADIUS['2xl'],
    '--radius-2xl': TAILWIND_RADIUS['3xl'],
    '--radius-3xl': TAILWIND_RADIUS['4xl'],
  },
};

/** Chữ lớn: mỗi cỡ chữ nhỏ lùi lên một bậc của Tailwind (xs thành sm, sm thành base...). */
const LARGE_TEXT: Record<string, string> = {
  '--text-xs': '0.875rem',
  '--text-xs--line-height': 'calc(1.25 / 0.875)',
  '--text-sm': '1rem',
  '--text-sm--line-height': 'calc(1.5 / 1)',
  '--text-base': '1.125rem',
  '--text-base--line-height': 'calc(1.75 / 1.125)',
  '--text-lg': '1.25rem',
  '--text-lg--line-height': 'calc(1.75 / 1.25)',
  '--text-xl': '1.5rem',
  '--text-xl--line-height': 'calc(2 / 1.5)',
};

/**
 * Biến CSS đặt lên khung web công khai. Toàn bộ là tên token chuẩn của Tailwind:
 * brand-*, accent-*, base-* là bí danh trỏ vào một dải màu Tailwind; bo góc, cỡ chữ
 * và phông tiêu đề chỉ đổi sang bậc khác có sẵn. Khoảng cách theo mật độ do
 * sectionPadClass trong src/components/site-ui.ts chọn.
 */
export function themeToCssVariables(theme: ThemeTokens): Record<string, string> {
  return {
    ...aliasPalette('brand', theme.brand),
    ...aliasPalette('accent', theme.accent),
    ...aliasPalette('base', theme.neutral),
    ...CORNER_RADII[theme.corners],
    ...(theme.textSize === 'large' ? LARGE_TEXT : {}),
    ...(theme.headingFont === 'sans' ? { '--font-heading': 'var(--font-sans)' } : {}),
  };
}

/**
 * Dải nền đậm theo màu thương hiệu: dải xám base-* trỏ sang dải brand-* và khối chuyển
 * sang chế độ tối, nên chữ, nút và thẻ bên trong tự đổi theo các lớp dark: sẵn có.
 */
export const BRAND_TONE_VARIABLES: Record<string, string> = Object.fromEntries(
  COLOR_SHADES.map((shade) => [`--color-base-${shade}`, `var(--color-brand-${shade})`]),
);
