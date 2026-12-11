import {
  computeContrastRatio,
  isHexColor,
  makeReadableFill,
  makeReadableText,
  sanitizeHexColor,
} from './color';
import type {
  ColorMode,
  CornerStyle,
  HeadingFont,
  HomepageSectionConfig,
  SectionDensity,
  TextSize,
  ThemeNeutralColorKey,
  ThemeSettings,
  ThemeTokens,
} from './types';

/**
 * Giao diện gốc duy nhất của hệ thống. Người dùng tự dựng giao diện từ đây
 * bằng 7 lựa chọn (màu thương hiệu, màu nhấn, sáng/tối, kiểu chữ tiêu đề,
 * cỡ chữ, bo góc, khoảng cách) và phần màu nâng cao.
 */
export const DEFAULT_BRAND_COLOR = '#24453A';

export const DEFAULT_THEME_SETTINGS: ThemeSettings = {
  brandColor: DEFAULT_BRAND_COLOR,
  accentColor: null,
  colorMode: 'light',
  headingFont: 'serif',
  textSize: 'normal',
  corners: 'soft',
  density: 'normal',
  colors: {},
};

type NeutralPalette = Record<ThemeNeutralColorKey, string> & {
  destructive: string;
  success: string;
  warning: string;
};

/** Màu nền, chữ, viền và màu trạng thái cố định của giao diện gốc, theo từng chế độ. */
export const BASE_PALETTES: Record<ColorMode, NeutralPalette> = {
  light: {
    bg: '#FAFAF8',
    surface: '#FFFFFF',
    surfaceAlt: '#F2F1ED',
    ink: '#1C1F1D',
    muted: '#5B615D',
    border: '#E2E0DA',
    destructive: '#B91C1C',
    success: '#166534',
    warning: '#92400E',
  },
  dark: {
    bg: '#121614',
    surface: '#1A1F1C',
    surfaceAlt: '#222824',
    ink: '#ECEDEA',
    muted: '#A3AAA5',
    border: '#2E3531',
    destructive: '#F87171',
    success: '#4ADE80',
    warning: '#FBBF24',
  },
};

export const THEME_NEUTRAL_COLOR_KEYS: ThemeNeutralColorKey[] = [
  'bg',
  'surface',
  'surfaceAlt',
  'ink',
  'muted',
  'border',
];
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

function pickOption<T extends string>(value: unknown, options: readonly T[], fallback: T): T {
  return options.includes(value as T) ? (value as T) : fallback;
}

/** Làm sạch cài đặt giao diện đọc từ nơi lưu hoặc từ yêu cầu gửi lên. Giá trị lạ trở về giá trị gốc. */
export function sanitizeThemeSettings(input: unknown): ThemeSettings {
  const base = DEFAULT_THEME_SETTINGS;
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { ...base, colors: {} };
  }
  const obj = input as Record<string, unknown>;
  const colors: ThemeSettings['colors'] = {};
  const rawColors =
    obj.colors && typeof obj.colors === 'object' && !Array.isArray(obj.colors)
      ? (obj.colors as Record<string, unknown>)
      : {};
  for (const key of THEME_NEUTRAL_COLOR_KEYS) {
    if (isHexColor(rawColors[key])) colors[key] = sanitizeHexColor(rawColors[key], '');
  }
  return {
    brandColor: sanitizeHexColor(obj.brandColor, base.brandColor),
    accentColor: isHexColor(obj.accentColor) ? sanitizeHexColor(obj.accentColor, '') : null,
    colorMode: pickOption<ColorMode>(obj.colorMode, ['light', 'dark'], base.colorMode),
    headingFont: pickOption(obj.headingFont, HEADING_FONTS, base.headingFont),
    textSize: pickOption(obj.textSize, TEXT_SIZES, base.textSize),
    corners: pickOption(obj.corners, CORNER_STYLES, base.corners),
    density: pickOption(obj.density, SECTION_DENSITIES, base.density),
    colors,
  };
}

/** Tính bộ màu và kích thước để vẽ trang từ cài đặt giao diện. */
export function resolveTheme(input: unknown): ThemeTokens {
  const settings = sanitizeThemeSettings(input);
  const mode = settings.colorMode;
  const palette = { ...BASE_PALETTES[mode], ...settings.colors };
  const surfaces = [palette.bg, palette.surface, palette.surfaceAlt];
  const primary = makeReadableFill(settings.brandColor, mode, surfaces);
  const accent = settings.accentColor
    ? makeReadableFill(settings.accentColor, mode, surfaces)
    : primary;

  return {
    colorMode: mode,
    bg: palette.bg,
    surface: palette.surface,
    surfaceAlt: palette.surfaceAlt,
    ink: palette.ink,
    muted: palette.muted,
    border: palette.border,
    primary: primary.fill,
    primaryInk: primary.ink,
    accent: accent.fill,
    accentInk: accent.ink,
    ring: primary.fill,
    destructive: palette.destructive,
    success: palette.success,
    warning: palette.warning,
    headingFont: settings.headingFont,
    textSize: settings.textSize,
    corners: settings.corners,
    density: settings.density,
  };
}

export type ContrastForeground = 'ink' | 'muted' | 'primary' | 'accent';
export type ContrastBackground = 'bg' | 'surface' | 'surfaceAlt';

export interface ContrastIssue {
  foreground: ContrastForeground;
  background: ContrastBackground;
  ratio: number;
}

/** Mức tương phản tối thiểu cho chữ thường (WCAG AA). */
export const MIN_TEXT_CONTRAST = 4.5;

const CONTRAST_FOREGROUNDS: ContrastForeground[] = ['ink', 'muted', 'primary', 'accent'];
const CONTRAST_BACKGROUNDS: ContrastBackground[] = ['bg', 'surface', 'surfaceAlt'];

/** Liệt kê các cặp chữ và nền khó đọc (dưới 4.5:1) của một bộ màu đã tính. */
export function findContrastIssues(tokens: ThemeTokens): ContrastIssue[] {
  const issues: ContrastIssue[] = [];
  for (const foreground of CONTRAST_FOREGROUNDS) {
    for (const background of CONTRAST_BACKGROUNDS) {
      const ratio = computeContrastRatio(tokens[foreground], tokens[background]);
      if (ratio < MIN_TEXT_CONTRAST) issues.push({ foreground, background, ratio });
    }
  }
  return issues;
}

/**
 * Sửa bộ màu riêng cho dễ đọc, đổi ít nhất có thể: trước hết chỉnh màu chữ,
 * chưa đủ thì bỏ màu nền thẻ và nền phụ riêng, cuối cùng mới bỏ hết màu riêng.
 */
export function fixThemeContrast(input: unknown): ThemeSettings {
  const settings = sanitizeThemeSettings(input);
  if (findContrastIssues(resolveTheme(settings)).length === 0) return settings;

  const withReadableText = (colors: ThemeSettings['colors']): ThemeSettings => {
    const palette = { ...BASE_PALETTES[settings.colorMode], ...colors };
    const surfaces = [palette.bg, palette.surface, palette.surfaceAlt];
    const next = { ...colors };
    for (const key of ['ink', 'muted'] as const) {
      const readable = makeReadableText(palette[key], surfaces, MIN_TEXT_CONTRAST);
      if (readable && readable.toUpperCase() !== palette[key].toUpperCase()) next[key] = readable;
    }
    return { ...settings, colors: next };
  };

  const textOnly = withReadableText(settings.colors);
  if (findContrastIssues(resolveTheme(textOnly)).length === 0) return textOnly;

  const withoutSurfaces = { ...settings.colors };
  delete withoutSurfaces.surface;
  delete withoutSurfaces.surfaceAlt;
  const plainSurfaces = withReadableText(withoutSurfaces);
  if (findContrastIssues(resolveTheme(plainSurfaces)).length === 0) return plainSurfaces;

  return { ...settings, colors: {} };
}

const CORNER_RADII: Record<CornerStyle, { sm: string; md: string; lg: string }> = {
  square: { sm: '2px', md: '4px', lg: '6px' },
  soft: { sm: '6px', md: '10px', lg: '14px' },
  round: { sm: '12px', md: '18px', lg: '24px' },
};

const SPACE_UNITS: Record<SectionDensity, string> = {
  compact: '0.75',
  normal: '1',
  airy: '1.25',
};

const BODY_FONT = 'var(--font-sans), system-ui, -apple-system, "Segoe UI", sans-serif';
const HEADING_FONT_STACKS: Record<HeadingFont, string> = {
  serif: 'var(--font-serif), Georgia, "Times New Roman", serif',
  sans: BODY_FONT,
};

export function themeToCssVariables(theme: ThemeTokens): Record<string, string> {
  const radii = CORNER_RADII[theme.corners];
  const isDark = theme.colorMode === 'dark';
  const shadows = isDark
    ? {
        subtle: '0 4px 14px rgba(0, 0, 0, 0.28)',
        card: '0 14px 36px rgba(0, 0, 0, 0.42)',
        booking: '0 20px 48px rgba(0, 0, 0, 0.52), 0 2px 8px rgba(0, 0, 0, 0.3)',
      }
    : {
        subtle: '0 2px 10px rgba(17, 24, 39, 0.04)',
        card: '0 12px 32px rgba(17, 24, 39, 0.07)',
        booking: '0 20px 48px rgba(28, 31, 29, 0.12), 0 2px 8px rgba(28, 31, 29, 0.06)',
      };

  return {
    '--theme-bg': theme.bg,
    '--theme-surface': theme.surface,
    '--theme-surface-alt': theme.surfaceAlt,
    '--theme-ink': theme.ink,
    '--theme-muted': theme.muted,
    '--theme-primary': theme.primary,
    '--theme-primary-ink': theme.primaryInk,
    '--theme-accent': theme.accent,
    '--theme-accent-ink': theme.accentInk,
    '--theme-border': theme.border,
    '--theme-ring': theme.ring,
    '--theme-destructive': theme.destructive,
    '--theme-success': theme.success,
    '--theme-warning': theme.warning,
    '--theme-radius-sm': radii.sm,
    '--theme-radius-md': radii.md,
    '--theme-radius-lg': radii.lg,
    '--theme-font-display': HEADING_FONT_STACKS[theme.headingFont],
    '--theme-font-body': BODY_FONT,
    '--theme-font-scale': theme.textSize === 'large' ? '1.08' : '1',
    '--theme-space-unit': SPACE_UNITS[theme.density],
    '--shadow-subtle': shadows.subtle,
    '--shadow-card': shadows.card,
    '--shadow-booking': shadows.booking,
  };
}
