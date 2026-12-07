import type {
  FontPairingId,
  HeaderStyle,
  HomepageSectionConfig,
  RadiusPreset,
  SiteConfig,
  ThemeId,
  ThemeOverrides,
  ThemeTokens,
} from './types';

export const THEME_PRESETS: Record<ThemeId, ThemeTokens> = {
  boutique: {
    id: 'boutique',
    name: 'Indochine Boutique',
    description: 'Sang trọng cổ điển với nền kem ấm, chữ có chân thanh lịch và điểm nhấn vàng đồng.',
    bg: '#F8F5EF',
    surface: '#FFFFFF',
    surfaceAlt: '#EFE8DA',
    ink: '#1E241E',
    muted: '#5A6058',
    primary: '#234232',
    primaryInk: '#FFFFFF',
    accent: '#B57B3C',
    border: '#DDD4C3',
    fontPairing: 'editorial_serif',
    radius: 'soft',
    headerStyle: 'overlay',
  },
  homestay: {
    id: 'homestay',
    name: 'Nhiệt Đới Mộc Mạc',
    description: 'Ấm áp, gần gũi cho villa gia đình và homestay nhiều cây xanh với sắc đất nung và xanh lá đậm.',
    bg: '#FBF7F2',
    surface: '#FFFFFF',
    surfaceAlt: '#F2E7DC',
    ink: '#2C221E',
    muted: '#6E5E56',
    primary: '#A84B32',
    primaryInk: '#FFFFFF',
    accent: '#3E6B48',
    border: '#E4D3C3',
    fontPairing: 'warm_humanist',
    radius: 'rounded',
    headerStyle: 'solid',
  },
  minimal: {
    id: 'minimal',
    name: 'Tối Giản Hiện Đại',
    description: 'Sắc nét, tập trung tốc độ tìm phòng và chuyển đổi đặt phòng trực tiếp trên di động.',
    bg: '#F6F7F9',
    surface: '#FFFFFF',
    surfaceAlt: '#EAECEF',
    ink: '#111827',
    muted: '#4B5563',
    primary: '#0F172A',
    primaryInk: '#FFFFFF',
    accent: '#0E7490',
    border: '#D1D5DB',
    fontPairing: 'modern_sans',
    radius: 'sharp',
    headerStyle: 'solid',
  },
};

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

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const FONT_PAIRINGS = new Set<FontPairingId>(['editorial_serif', 'warm_humanist', 'modern_sans']);
const RADIUS_PRESETS = new Set<RadiusPreset>(['sharp', 'soft', 'rounded']);
const HEADER_STYLES = new Set<HeaderStyle>(['overlay', 'solid']);

export function sanitizeHexColor(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed.toUpperCase() : fallback;
}

export function sanitizeThemeId(value: unknown, fallback: ThemeId = 'boutique'): ThemeId {
  if (value === 'boutique' || value === 'homestay' || value === 'minimal') {
    return value;
  }
  return fallback;
}

export function sanitizeThemeOverrides(input: unknown): ThemeOverrides {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {};
  const obj = input as Record<string, unknown>;
  const out: ThemeOverrides = {};
  const colorFields = ['bg', 'surface', 'surfaceAlt', 'ink', 'muted', 'primary', 'primaryInk', 'accent', 'border'] as const;
  for (const field of colorFields) {
    const val = obj[field];
    if (typeof val === 'string' && HEX_COLOR_RE.test(val.trim())) {
      out[field] = val.trim().toUpperCase();
    }
  }
  if (FONT_PAIRINGS.has(obj.fontPairing as FontPairingId)) {
    out.fontPairing = obj.fontPairing as FontPairingId;
  }
  if (RADIUS_PRESETS.has(obj.radius as RadiusPreset)) {
    out.radius = obj.radius as RadiusPreset;
  }
  if (HEADER_STYLES.has(obj.headerStyle as HeaderStyle)) {
    out.headerStyle = obj.headerStyle as HeaderStyle;
  }
  return out;
}

export function resolveEffectiveTheme(
  siteConfig: Pick<SiteConfig, 'themeId' | 'customTheme'>,
  locationOverride?: { themeId: ThemeId; custom?: ThemeOverrides } | null,
): ThemeTokens {
  const chosenId = sanitizeThemeId(locationOverride?.themeId ?? siteConfig.themeId, 'boutique');
  const base = THEME_PRESETS[chosenId];
  const globalCustom = sanitizeThemeOverrides(siteConfig.customTheme);
  const localCustom = sanitizeThemeOverrides(locationOverride?.custom);
  const merged = locationOverride ? { ...globalCustom, ...localCustom } : globalCustom;

  return {
    id: chosenId,
    name: base.name,
    description: base.description,
    bg: sanitizeHexColor(merged.bg, base.bg),
    surface: sanitizeHexColor(merged.surface, base.surface),
    surfaceAlt: sanitizeHexColor(merged.surfaceAlt, base.surfaceAlt),
    ink: sanitizeHexColor(merged.ink, base.ink),
    muted: sanitizeHexColor(merged.muted, base.muted),
    primary: sanitizeHexColor(merged.primary, base.primary),
    primaryInk: sanitizeHexColor(merged.primaryInk, base.primaryInk),
    accent: sanitizeHexColor(merged.accent, base.accent),
    border: sanitizeHexColor(merged.border, base.border),
    fontPairing: merged.fontPairing ?? base.fontPairing,
    radius: merged.radius ?? base.radius,
    headerStyle: merged.headerStyle ?? base.headerStyle,
  };
}

export function themeToCssVariables(theme: ThemeTokens): Record<string, string> {
  const radii =
    theme.radius === 'sharp'
      ? { sm: '4px', md: '6px', lg: '10px' }
      : theme.radius === 'rounded'
        ? { sm: '12px', md: '18px', lg: '28px' }
        : { sm: '6px', md: '10px', lg: '16px' };

  const fonts =
    theme.fontPairing === 'editorial_serif'
      ? {
          display: 'var(--font-display), Georgia, "Times New Roman", serif',
          body: 'var(--font-sans), system-ui, -apple-system, sans-serif',
        }
      : theme.fontPairing === 'warm_humanist'
        ? {
            display: 'var(--font-warm), var(--font-sans), system-ui, sans-serif',
            body: 'var(--font-sans), system-ui, -apple-system, sans-serif',
          }
        : {
            display: 'var(--font-sans), system-ui, -apple-system, sans-serif',
            body: 'var(--font-sans), system-ui, -apple-system, sans-serif',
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
    '--theme-border': theme.border,
    '--theme-radius-sm': radii.sm,
    '--theme-radius-md': radii.md,
    '--theme-radius-lg': radii.lg,
    '--theme-font-display': fonts.display,
    '--theme-font-body': fonts.body,
  };
}
