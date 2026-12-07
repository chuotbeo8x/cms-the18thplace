import type {
  ColorMode,
  FontPairingId,
  FontScaleId,
  FooterStyle,
  HeaderStyle,
  HomepageSectionConfig,
  RadiusPreset,
  SectionDensity,
  ShadowStyle,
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
    colorMode: 'light',
    bg: '#F8F5EF',
    surface: '#FFFFFF',
    surfaceAlt: '#EFE8DA',
    ink: '#1E241E',
    muted: '#5A6058',
    primary: '#234232',
    primaryInk: '#FFFFFF',
    accent: '#B57B3C',
    accentInk: '#141814',
    border: '#DDD4C3',
    ring: '#234232',
    destructive: '#DC2626',
    success: '#15803D',
    warning: '#D97706',
    fontPairing: 'editorial_serif',
    fontScale: 'balanced',
    radius: 'soft',
    shadowStyle: 'subtle',
    sectionDensity: 'airy',
    headerStyle: 'overlay',
    footerStyle: 'editorial_giant',
  },
  homestay: {
    id: 'homestay',
    name: 'Nhiệt Đới Mộc Mạc',
    description: 'Ấm áp, gần gũi cho villa gia đình và homestay nhiều cây xanh với sắc đất nung và xanh lá đậm.',
    colorMode: 'light',
    bg: '#FBF7F2',
    surface: '#FFFFFF',
    surfaceAlt: '#F2E7DC',
    ink: '#2C221E',
    muted: '#6E5E56',
    primary: '#A84B32',
    primaryInk: '#FFFFFF',
    accent: '#3E6B48',
    accentInk: '#FFFFFF',
    border: '#E4D3C3',
    ring: '#A84B32',
    destructive: '#DC2626',
    success: '#15803D',
    warning: '#D97706',
    fontPairing: 'warm_humanist',
    fontScale: 'balanced',
    radius: 'rounded',
    shadowStyle: 'elevated',
    sectionDensity: 'balanced',
    headerStyle: 'solid',
    footerStyle: 'editorial_giant',
  },
  minimal: {
    id: 'minimal',
    name: 'Tối Giản Hiện Đại',
    description: 'Sắc nét, tập trung tốc độ tìm phòng và chuyển đổi đặt phòng trực tiếp trên di động.',
    colorMode: 'light',
    bg: '#F6F7F9',
    surface: '#FFFFFF',
    surfaceAlt: '#EAECEF',
    ink: '#111827',
    muted: '#4B5563',
    primary: '#0F172A',
    primaryInk: '#FFFFFF',
    accent: '#0E7490',
    accentInk: '#FFFFFF',
    border: '#D1D5DB',
    ring: '#0F172A',
    destructive: '#DC2626',
    success: '#15803D',
    warning: '#D97706',
    fontPairing: 'modern_sans',
    fontScale: 'compact',
    radius: 'sharp',
    shadowStyle: 'flat',
    sectionDensity: 'cozy',
    headerStyle: 'solid',
    footerStyle: 'compact',
  },
  nocturne: {
    id: 'nocturne',
    name: 'Indochine Đêm (Dark)',
    description: 'Sắc xanh rêu đêm thẫm, vàng đồng ấm và chữ ngà sáng dịu mắt cho trải nghiệm nghỉ dưỡng sang trọng về đêm.',
    colorMode: 'dark',
    bg: '#121613',
    surface: '#1A201C',
    surfaceAlt: '#222A24',
    ink: '#F4F0E8',
    muted: '#B2B8AE',
    primary: '#C99352',
    primaryInk: '#141814',
    accent: '#5E9B76',
    accentInk: '#0E1712',
    border: '#2E3831',
    ring: '#C99352',
    destructive: '#EF4444',
    success: '#22C55E',
    warning: '#F59E0B',
    fontPairing: 'luxury_cormorant',
    fontScale: 'balanced',
    radius: 'soft',
    shadowStyle: 'elevated',
    sectionDensity: 'airy',
    headerStyle: 'overlay',
    footerStyle: 'editorial_giant',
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
const COLOR_MODES = new Set<ColorMode>(['light', 'dark']);
const FONT_PAIRINGS = new Set<FontPairingId>([
  'editorial_serif',
  'luxury_cormorant',
  'warm_humanist',
  'modern_sans',
  'geometric_jakarta',
]);
const FONT_SCALES = new Set<FontScaleId>(['compact', 'balanced', 'editorial_large']);
const RADIUS_PRESETS = new Set<RadiusPreset>(['sharp', 'soft', 'rounded', 'pill']);
const SHADOW_STYLES = new Set<ShadowStyle>(['flat', 'subtle', 'elevated']);
const SECTION_DENSITIES = new Set<SectionDensity>(['cozy', 'balanced', 'airy']);
const HEADER_STYLES = new Set<HeaderStyle>(['overlay', 'solid']);
const FOOTER_STYLES = new Set<FooterStyle>(['editorial_giant', 'compact']);

export function sanitizeHexColor(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed.toUpperCase() : fallback;
}

export function isValidThemeId(value: unknown): value is ThemeId {
  return (
    value === 'boutique' ||
    value === 'homestay' ||
    value === 'minimal' ||
    value === 'nocturne'
  );
}

export function sanitizeThemeId(value: unknown, fallback: ThemeId = 'boutique'): ThemeId {
  return isValidThemeId(value) ? value : fallback;
}

export function sanitizeThemeOverrides(input: unknown): ThemeOverrides {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {};
  const obj = input as Record<string, unknown>;
  const out: ThemeOverrides = {};
  const colorFields = [
    'bg',
    'surface',
    'surfaceAlt',
    'ink',
    'muted',
    'primary',
    'primaryInk',
    'accent',
    'accentInk',
    'border',
    'ring',
    'destructive',
    'success',
    'warning',
  ] as const;
  for (const field of colorFields) {
    const val = obj[field];
    if (typeof val === 'string' && HEX_COLOR_RE.test(val.trim())) {
      out[field] = val.trim().toUpperCase();
    }
  }
  if (COLOR_MODES.has(obj.colorMode as ColorMode)) {
    out.colorMode = obj.colorMode as ColorMode;
  }
  if (FONT_PAIRINGS.has(obj.fontPairing as FontPairingId)) {
    out.fontPairing = obj.fontPairing as FontPairingId;
  }
  if (FONT_SCALES.has(obj.fontScale as FontScaleId)) {
    out.fontScale = obj.fontScale as FontScaleId;
  }
  if (RADIUS_PRESETS.has(obj.radius as RadiusPreset)) {
    out.radius = obj.radius as RadiusPreset;
  }
  if (SHADOW_STYLES.has(obj.shadowStyle as ShadowStyle)) {
    out.shadowStyle = obj.shadowStyle as ShadowStyle;
  }
  if (SECTION_DENSITIES.has(obj.sectionDensity as SectionDensity)) {
    out.sectionDensity = obj.sectionDensity as SectionDensity;
  }
  if (HEADER_STYLES.has(obj.headerStyle as HeaderStyle)) {
    out.headerStyle = obj.headerStyle as HeaderStyle;
  }
  if (FOOTER_STYLES.has(obj.footerStyle as FooterStyle)) {
    out.footerStyle = obj.footerStyle as FooterStyle;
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
  const primary = sanitizeHexColor(merged.primary, base.primary);

  return {
    id: chosenId,
    name: base.name,
    description: base.description,
    colorMode: merged.colorMode ?? base.colorMode,
    bg: sanitizeHexColor(merged.bg, base.bg),
    surface: sanitizeHexColor(merged.surface, base.surface),
    surfaceAlt: sanitizeHexColor(merged.surfaceAlt, base.surfaceAlt),
    ink: sanitizeHexColor(merged.ink, base.ink),
    muted: sanitizeHexColor(merged.muted, base.muted),
    primary,
    primaryInk: sanitizeHexColor(merged.primaryInk, base.primaryInk),
    accent: sanitizeHexColor(merged.accent, base.accent),
    accentInk: sanitizeHexColor(merged.accentInk, base.accentInk),
    border: sanitizeHexColor(merged.border, base.border),
    ring: sanitizeHexColor(merged.ring, merged.primary ? primary : base.ring),
    destructive: sanitizeHexColor(merged.destructive, base.destructive),
    success: sanitizeHexColor(merged.success, base.success),
    warning: sanitizeHexColor(merged.warning, base.warning),
    fontPairing: merged.fontPairing ?? base.fontPairing,
    fontScale: merged.fontScale ?? base.fontScale,
    radius: merged.radius ?? base.radius,
    shadowStyle: merged.shadowStyle ?? base.shadowStyle,
    sectionDensity: merged.sectionDensity ?? base.sectionDensity,
    headerStyle: merged.headerStyle ?? base.headerStyle,
    footerStyle: merged.footerStyle ?? base.footerStyle,
  };
}

export function getRadiusTokens(radius: RadiusPreset): { sm: string; md: string; lg: string } {
  if (radius === 'sharp') return { sm: '4px', md: '6px', lg: '10px' };
  if (radius === 'rounded') return { sm: '12px', md: '18px', lg: '28px' };
  if (radius === 'pill') return { sm: '16px', md: '24px', lg: '32px' };
  return { sm: '6px', md: '10px', lg: '16px' };
}

export function getFontTokens(fontPairing: FontPairingId): { display: string; body: string } {
  if (fontPairing === 'editorial_serif') {
    return {
      display: 'var(--font-display), Georgia, "Times New Roman", serif',
      body: 'var(--font-sans), system-ui, -apple-system, sans-serif',
    };
  }
  if (fontPairing === 'luxury_cormorant') {
    return {
      display: 'var(--font-cormorant), Georgia, "Times New Roman", serif',
      body: 'var(--font-sans), system-ui, -apple-system, sans-serif',
    };
  }
  if (fontPairing === 'warm_humanist') {
    return {
      display: 'var(--font-warm), var(--font-sans), system-ui, sans-serif',
      body: 'var(--font-sans), system-ui, -apple-system, sans-serif',
    };
  }
  if (fontPairing === 'geometric_jakarta') {
    return {
      display: 'var(--font-jakarta), var(--font-sans), system-ui, sans-serif',
      body: 'var(--font-jakarta), var(--font-sans), system-ui, sans-serif',
    };
  }
  return {
    display: 'var(--font-sans), system-ui, -apple-system, sans-serif',
    body: 'var(--font-sans), system-ui, -apple-system, sans-serif',
  };
}

export function themeToCssVariables(theme: ThemeTokens): Record<string, string> {
  const radii = getRadiusTokens(theme.radius);
  const fonts = getFontTokens(theme.fontPairing);

  const fontScale =
    theme.fontScale === 'compact' ? '0.94' : theme.fontScale === 'editorial_large' ? '1.08' : '1';

  const spaceUnit =
    theme.sectionDensity === 'cozy' ? '0.82' : theme.sectionDensity === 'airy' ? '1.22' : '1';

  const isDark = theme.colorMode === 'dark';
  const shadows =
    theme.shadowStyle === 'flat'
      ? {
          subtle: 'none',
          card: '0 1px 0 var(--theme-border)',
          booking: isDark
            ? '0 12px 32px rgba(0, 0, 0, 0.45)'
            : '0 8px 24px rgba(17, 24, 39, 0.08)',
        }
      : theme.shadowStyle === 'elevated'
        ? {
            subtle: isDark
              ? '0 8px 22px rgba(0, 0, 0, 0.38)'
              : '0 6px 18px rgba(17, 24, 39, 0.08)',
            card: isDark
              ? '0 22px 48px rgba(0, 0, 0, 0.52), 0 0 0 1px rgba(255, 255, 255, 0.04)'
              : '0 20px 48px rgba(17, 24, 39, 0.12)',
            booking: isDark
              ? '0 28px 64px rgba(0, 0, 0, 0.62), 0 4px 12px rgba(0, 0, 0, 0.35)'
              : '0 28px 64px rgba(17, 24, 39, 0.18), 0 4px 12px rgba(17, 24, 39, 0.08)',
          }
        : {
            subtle: isDark
              ? '0 4px 14px rgba(0, 0, 0, 0.28)'
              : '0 2px 10px rgba(17, 24, 39, 0.04)',
            card: isDark
              ? '0 14px 36px rgba(0, 0, 0, 0.42)'
              : '0 12px 32px rgba(17, 24, 39, 0.07)',
            booking: isDark
              ? '0 20px 48px rgba(0, 0, 0, 0.52), 0 2px 8px rgba(0, 0, 0, 0.3)'
              : '0 20px 48px rgba(30, 36, 30, 0.12), 0 2px 8px rgba(30, 36, 30, 0.06)',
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
    '--theme-font-display': fonts.display,
    '--theme-font-body': fonts.body,
    '--theme-font-scale': fontScale,
    '--theme-space-unit': spaceUnit,
    '--shadow-subtle': shadows.subtle,
    '--shadow-card': shadows.card,
    '--shadow-booking': shadows.booking,

    // Chuẩn shadcn/ui semantic CSS variables
    '--background': theme.bg,
    '--foreground': theme.ink,
    '--card': theme.surface,
    '--card-foreground': theme.ink,
    '--popover': theme.surface,
    '--popover-foreground': theme.ink,
    '--primary': theme.primary,
    '--primary-foreground': theme.primaryInk,
    '--secondary': theme.surfaceAlt,
    '--secondary-foreground': theme.ink,
    '--muted': theme.surfaceAlt,
    '--muted-foreground': theme.muted,
    '--accent': theme.accent,
    '--accent-foreground': theme.accentInk,
    '--destructive': theme.destructive,
    '--success': theme.success,
    '--warning': theme.warning,
    '--border': theme.border,
    '--input': theme.border,
    '--ring': theme.ring,
    '--radius': radii.md,
  };
}

function relativeLuminance(hex: string): number | null {
  const clean = hex.trim();
  if (!HEX_COLOR_RE.test(clean)) return null;
  const r8 = Number.parseInt(clean.slice(1, 3), 16) / 255;
  const g8 = Number.parseInt(clean.slice(3, 5), 16) / 255;
  const b8 = Number.parseInt(clean.slice(5, 7), 16) / 255;
  const linearize = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linearize(r8) + 0.7152 * linearize(g8) + 0.0722 * linearize(b8);
}

export function computeContrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  if (lumA === null || lumB === null) return 1;
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export function isWcagAaPass(hexA: string, hexB: string, largeText = false): boolean {
  const ratio = computeContrastRatio(hexA, hexB);
  return ratio >= (largeText ? 3.0 : 4.5);
}

export function pickReadableInk(bgHex: string): '#FFFFFF' | '#111827' {
  const whiteContrast = computeContrastRatio(bgHex, '#FFFFFF');
  const darkContrast = computeContrastRatio(bgHex, '#111827');
  return whiteContrast >= darkContrast ? '#FFFFFF' : '#111827';
}
