import {
  computeContrastRatio,
  getFontTokens,
  getRadiusTokens,
  isValidThemeId,
  pickReadableInk,
  sanitizeHexColor,
  sanitizeThemeOverrides,
} from './themes';
import type {
  ColorMode,
  FontScaleId,
  ThemeId,
  ThemeOverrides,
  ThemeTokens,
} from './types';

export interface OklchColor {
  l: number;
  c: number;
  h: number;
}

export interface DtcgColorToken {
  $type: 'color';
  $value: string;
  $description?: string;
  $extensions?: Record<string, unknown>;
}

export interface DtcgTypedToken<T extends string | number = string> {
  $type: 'string' | 'number' | 'dimension';
  $value: T;
  $description?: string;
  $extensions?: Record<string, unknown>;
}

export interface DtcgThemeDocument {
  $schema: 'https://tr.designtokens.org/format/';
  $description: string;
  $extensions: {
    'com.the18thplace.cms': {
      formatVersion: '2025.10';
      themeId: ThemeId;
      name: string;
    };
  };
  color: {
    semantic: {
      background: DtcgColorToken;
      foreground: DtcgColorToken;
      card: DtcgColorToken;
      cardForeground: DtcgColorToken;
      secondary: DtcgColorToken;
      muted: DtcgColorToken;
      mutedForeground: DtcgColorToken;
      primary: DtcgColorToken;
      primaryForeground: DtcgColorToken;
      accent: DtcgColorToken;
      accentForeground: DtcgColorToken;
      destructive: DtcgColorToken;
      success: DtcgColorToken;
      warning: DtcgColorToken;
      border: DtcgColorToken;
      input: DtcgColorToken;
      ring: DtcgColorToken;
    };
  };
  typography: {
    fontPairing: DtcgTypedToken<string>;
    fontDisplay: DtcgTypedToken<string>;
    fontBody: DtcgTypedToken<string>;
    fontScale: DtcgTypedToken<number>;
  };
  dimension: {
    radius: {
      preset: DtcgTypedToken<string>;
      sm: DtcgTypedToken<string>;
      md: DtcgTypedToken<string>;
      lg: DtcgTypedToken<string>;
    };
  };
  elevation: {
    shadowStyle: DtcgTypedToken<string>;
  };
  layout: {
    colorMode: DtcgTypedToken<string>;
    sectionDensity: DtcgTypedToken<string>;
    headerStyle: DtcgTypedToken<string>;
    footerStyle: DtcgTypedToken<string>;
  };
}

export type ThemeImportResult =
  | {
      ok: true;
      themeId?: ThemeId;
      customTheme: ThemeOverrides;
      format: 'w3c_dtcg' | 'legacy_cms';
      importedCount: number;
    }
  | {
      ok: false;
      error: string;
    };

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function srgbChannelToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function linearChannelToSrgb(c: number): number {
  const clamped = Math.min(1, Math.max(0, c));
  return clamped <= 0.0031308
    ? 12.92 * clamped
    : 1.055 * clamped ** (1 / 2.4) - 0.055;
}

function clamp01(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.min(1, Math.max(0, val));
}

function normalizeHue(h: number): number {
  if (!Number.isFinite(h)) return 0;
  const wrapped = ((h % 360) + 360) % 360;
  return wrapped >= 359.9999 ? 0 : wrapped;
}

/**
 * Chuyển #RRGGBB sang không gian màu OKLCH theo ma trận chuẩn Björn Ottosson.
 */
export function hexToOklch(hex: string): OklchColor {
  const clean = sanitizeHexColor(hex, '#000000');
  const r8 = Number.parseInt(clean.slice(1, 3), 16) / 255;
  const g8 = Number.parseInt(clean.slice(3, 5), 16) / 255;
  const b8 = Number.parseInt(clean.slice(5, 7), 16) / 255;

  const r = srgbChannelToLinear(r8);
  const g = srgbChannelToLinear(g8);
  const b = srgbChannelToLinear(b8);

  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;

  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);

  const L = 0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_;
  const a = 1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_;
  const bLab = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_;

  const c = Math.sqrt(a * a + bLab * bLab);
  const h = c < 1e-6 ? 0 : normalizeHue((Math.atan2(bLab, a) * 180) / Math.PI);

  return {
    l: clamp01(L),
    c: Number.isFinite(c) ? Math.max(0, c) : 0,
    h,
  };
}

function oklchToLinearSrgb(L: number, C: number, H: number): [number, number, number] {
  const hRad = (H * Math.PI) / 180;
  const a = C * Math.cos(hRad);
  const bLab = C * Math.sin(hRad);

  const l_ = L + 0.3963377774 * a + 0.2158037573 * bLab;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * bLab;
  const s_ = L - 0.0894841775 * a - 1.2914855480 * bLab;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  const r = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const b = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;

  return [r, g, b];
}

function isInLinearSrgbGamut(rgb: [number, number, number]): boolean {
  const eps = 1e-6;
  return (
    rgb[0] >= -eps &&
    rgb[0] <= 1 + eps &&
    rgb[1] >= -eps &&
    rgb[1] <= 1 + eps &&
    rgb[2] >= -eps &&
    rgb[2] <= 1 + eps
  );
}

/**
 * Chuyển OKLCH sang #RRGGBB, tự động binary-search giảm chroma C khi vượt ngoài gamut sRGB.
 */
export function oklchToHex(l: number, c: number, h: number): string {
  const safeL = Number.isFinite(l) ? clamp01(l) : 0.5;
  const safeC = Number.isFinite(c) ? Math.max(0, c) : 0;
  const safeH = normalizeHue(h);

  if (safeL <= 0.0001) return '#000000';
  if (safeL >= 0.9999) return '#FFFFFF';

  let linear = oklchToLinearSrgb(safeL, safeC, safeH);
  if (!isInLinearSrgbGamut(linear)) {
    let lo = 0;
    let hi = safeC;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) * 0.5;
      const probe = oklchToLinearSrgb(safeL, mid, safeH);
      if (isInLinearSrgbGamut(probe)) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    linear = oklchToLinearSrgb(safeL, lo, safeH);
  }

  const rByte = Math.min(255, Math.max(0, Math.round(linearChannelToSrgb(linear[0]) * 255)));
  const gByte = Math.min(255, Math.max(0, Math.round(linearChannelToSrgb(linear[1]) * 255)));
  const bByte = Math.min(255, Math.max(0, Math.round(linearChannelToSrgb(linear[2]) * 255)));

  const toHex2 = (n: number) => n.toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex2(rByte)}${toHex2(gByte)}${toHex2(bByte)}`;
}

export function formatOklchCss(oklch: OklchColor): string {
  const safeL = clamp01(oklch.l);
  const safeC = Number.isFinite(oklch.c) ? Math.max(0, oklch.c) : 0;
  const safeH = normalizeHue(oklch.h);
  const hFormatted = Number(safeH.toFixed(1)) >= 360 ? '0.0' : safeH.toFixed(1);
  return `oklch(${safeL.toFixed(3)} ${safeC.toFixed(3)} ${hFormatted})`;
}

const CSS_NUMBER_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;
const ACHROMATIC_CHROMA_THRESHOLD = 0.015;

function parseCssNumber(raw: string): number {
  const trimmed = raw.trim();
  if (!CSS_NUMBER_RE.test(trimmed)) return Number.NaN;
  return Number(trimmed);
}

export function parseOklchCss(input: string): OklchColor | null {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  const match = /^oklch\(\s*([^\s/)]+)\s+([^\s/)]+)\s+([^\s/)]+)(?:\s*\/\s*[^\s)]+)?\s*\)$/i.exec(
    trimmed,
  );
  if (!match) return null;

  const [, rawL, rawC, rawH] = match;

  let lVal: number;
  if (rawL.endsWith('%')) {
    lVal = parseCssNumber(rawL.slice(0, -1)) / 100;
  } else {
    lVal = parseCssNumber(rawL);
  }

  let cVal: number;
  if (rawC.endsWith('%')) {
    cVal = (parseCssNumber(rawC.slice(0, -1)) / 100) * 0.4;
  } else {
    cVal = parseCssNumber(rawC);
  }

  let hVal: number;
  const lowerH = rawH.toLowerCase();
  if (lowerH.endsWith('deg')) {
    hVal = parseCssNumber(lowerH.slice(0, -3));
  } else if (lowerH.endsWith('grad')) {
    hVal = parseCssNumber(lowerH.slice(0, -4)) * 0.9;
  } else if (lowerH.endsWith('rad')) {
    hVal = (parseCssNumber(lowerH.slice(0, -3)) * 180) / Math.PI;
  } else if (lowerH.endsWith('turn')) {
    hVal = parseCssNumber(lowerH.slice(0, -4)) * 360;
  } else {
    hVal = parseCssNumber(lowerH);
  }

  if (!Number.isFinite(lVal) || !Number.isFinite(cVal) || !Number.isFinite(hVal) || cVal < 0) {
    return null;
  }

  return {
    l: clamp01(lVal),
    c: cVal,
    h: normalizeHue(hVal),
  };
}

function resolveColorInputToHex(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (HEX_COLOR_RE.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  const parsedOklch = parseOklchCss(trimmed);
  if (parsedOklch) {
    return oklchToHex(parsedOklch.l, parsedOklch.c, parsedOklch.h);
  }
  return null;
}

function pickBestInkForFill(bgHex: string): string {
  const candidates = ['#FFFFFF', '#111827', '#0B0F0D'];
  let best = candidates[0];
  let bestRatio = computeContrastRatio(bgHex, best);
  for (const c of candidates.slice(1)) {
    const r = computeContrastRatio(bgHex, c);
    if (r > bestRatio) {
      bestRatio = r;
      best = c;
    }
  }
  return best;
}

function tuneSemanticColorForMode(
  seedHex: string,
  mode: ColorMode,
  surfaces: string[],
): { fill: string; ink: string } {
  const cleanSeed = sanitizeHexColor(seedHex, '#234232');
  const oklch = hexToOklch(cleanSeed);
  const isAchromatic = oklch.c < ACHROMATIC_CHROMA_THRESHOLD;
  const targetC = isAchromatic ? 0 : oklch.c;
  const targetH = isAchromatic ? 0 : oklch.h;
  const normalizedSeed = isAchromatic ? oklchToHex(oklch.l, 0, 0) : cleanSeed;

  const passesAll = (fillHex: string, inkHex: string): boolean =>
    computeContrastRatio(fillHex, inkHex) >= 4.55 &&
    surfaces.every((s) => computeContrastRatio(fillHex, s) >= 4.55);

  const seedInk = pickBestInkForFill(normalizedSeed);
  if (passesAll(normalizedSeed, seedInk)) {
    return { fill: normalizedSeed, ink: seedInk };
  }

  if (mode === 'light') {
    for (let l = Math.min(0.75, oklch.l); l >= 0.14; l -= 0.015) {
      const candidate = oklchToHex(l, targetC, targetH);
      const ink = pickBestInkForFill(candidate);
      if (passesAll(candidate, ink)) {
        return { fill: candidate, ink };
      }
    }
    for (let l = 0.48; l >= 0.14; l -= 0.015) {
      const candidate = oklchToHex(l, targetC * 0.65, targetH);
      const ink = pickBestInkForFill(candidate);
      if (passesAll(candidate, ink)) {
        return { fill: candidate, ink };
      }
    }
    const safe = isAchromatic ? '#3F3F3F' : oklchToHex(0.28, targetC * 0.45, targetH);
    return { fill: safe, ink: pickReadableInk(safe) };
  }

  for (let l = Math.max(0.55, oklch.l); l <= 0.94; l += 0.015) {
    const candidate = oklchToHex(l, targetC, targetH);
    const ink = pickBestInkForFill(candidate);
    if (passesAll(candidate, ink)) {
      return { fill: candidate, ink };
    }
  }
  for (let l = 0.65; l <= 0.95; l += 0.015) {
    const candidate = oklchToHex(l, targetC * 0.75, targetH);
    const ink = pickBestInkForFill(candidate);
    if (passesAll(candidate, ink)) {
      return { fill: candidate, ink };
    }
  }
  const safe = isAchromatic ? '#B8B8B8' : oklchToHex(0.76, targetC * 0.55, targetH);
  return { fill: safe, ink: pickBestInkForFill(safe) };
}

function tuneMutedContrast(
  initialL: number,
  c: number,
  h: number,
  mode: ColorMode,
  surfaces: string[],
): string {
  let L = initialL;
  for (let i = 0; i < 20; i++) {
    const hex = oklchToHex(L, c, h);
    const allPass = surfaces.every((s) => computeContrastRatio(hex, s) >= 4.6);
    if (allPass) return hex;
    L = mode === 'light' ? Math.max(0.15, L - 0.025) : Math.min(0.94, L + 0.025);
  }
  return oklchToHex(mode === 'light' ? 0.25 : 0.85, c, h);
}

/**
 * Từ 1 màu thương hiệu (+ màu nhấn tùy chọn) và chế độ sáng/tối,
 * sinh trọn bộ 14 token màu semantic chuẩn shadcn/ui đạt tương phản WCAG AA (>= 4.5:1)
 * cho cả cặp chữ/nền lẫn chữ thương hiệu/nền trang.
 */
export function generateShadcnPaletteFromSeed(
  brandHex: string,
  mode: ColorMode,
  accentHex?: string,
): ThemeOverrides {
  const cleanBrand = sanitizeHexColor(brandHex, '#234232');
  const brandOklch = hexToOklch(cleanBrand);
  const brandIsAchromatic = brandOklch.c < ACHROMATIC_CHROMA_THRESHOLD;
  const hue = brandIsAchromatic ? 0 : brandOklch.h;
  const tintChroma = brandIsAchromatic
    ? 0
    : Math.min(0.015, Math.max(0.003, brandOklch.c * 0.22));

  const cleanAccentInput = accentHex ? sanitizeHexColor(accentHex, '') : '';
  const rawAccentHex = cleanAccentInput
    ? cleanAccentInput
    : brandIsAchromatic
      ? oklchToHex(mode === 'dark' ? 0.72 : 0.4, 0, 0)
      : oklchToHex(
          mode === 'dark' ? 0.7 : 0.42,
          Math.min(0.15, Math.max(0.05, brandOklch.c)),
          normalizeHue(hue + 36),
        );

  if (mode === 'dark') {
    const bg = oklchToHex(0.155, tintChroma, hue);
    const surface = oklchToHex(0.205, Math.min(0.02, tintChroma * 1.2), hue);
    const surfaceAlt = oklchToHex(0.255, Math.min(0.024, tintChroma * 1.4), hue);
    const ink = oklchToHex(0.955, Math.min(0.01, tintChroma * 0.5), hue);
    const muted = tuneMutedContrast(0.75, Math.min(0.016, tintChroma * 0.9), hue, 'dark', [
      bg,
      surface,
      surfaceAlt,
    ]);
    const border = oklchToHex(0.32, Math.min(0.022, tintChroma * 1.3), hue);

    const primaryPair = tuneSemanticColorForMode(cleanBrand, 'dark', [bg, surface, surfaceAlt]);
    const accentPair = tuneSemanticColorForMode(rawAccentHex, 'dark', [bg, surface, surfaceAlt]);

    return {
      colorMode: 'dark',
      bg,
      surface,
      surfaceAlt,
      ink,
      muted,
      primary: primaryPair.fill,
      primaryInk: primaryPair.ink,
      accent: accentPair.fill,
      accentInk: accentPair.ink,
      border,
      ring: primaryPair.fill,
      destructive: '#EF4444',
      success: '#22C55E',
      warning: '#F59E0B',
    };
  }

  const bg = oklchToHex(0.972, tintChroma, hue);
  const surface = '#FFFFFF';
  const surfaceAlt = oklchToHex(0.932, Math.min(0.024, tintChroma * 1.5), hue);
  const ink = oklchToHex(0.2, Math.min(0.018, tintChroma * 1.1), hue);
  const muted = tuneMutedContrast(0.44, Math.min(0.018, tintChroma), hue, 'light', [
    bg,
    surface,
    surfaceAlt,
  ]);
  const border = oklchToHex(0.86, Math.min(0.024, tintChroma * 1.5), hue);

  const primaryPair = tuneSemanticColorForMode(cleanBrand, 'light', [bg, surface, surfaceAlt]);
  const accentPair = tuneSemanticColorForMode(rawAccentHex, 'light', [bg, surface, surfaceAlt]);

  return {
    colorMode: 'light',
    bg,
    surface,
    surfaceAlt,
    ink,
    muted,
    primary: primaryPair.fill,
    primaryInk: primaryPair.ink,
    accent: accentPair.fill,
    accentInk: accentPair.ink,
    border,
    ring: primaryPair.fill,
    destructive: '#DC2626',
    success: '#15803D',
    warning: '#B45309',
  };
}

function makeDtcgColorToken(hex: string, description: string): DtcgColorToken {
  const clean = sanitizeHexColor(hex, '#000000');
  return {
    $type: 'color',
    $value: clean,
    $description: description,
    $extensions: {
      'com.the18thplace.oklch': formatOklchCss(hexToOklch(clean)),
    },
  };
}

function fontScaleToNumber(scale: FontScaleId): number {
  if (scale === 'compact') return 0.94;
  if (scale === 'editorial_large') return 1.08;
  return 1;
}

function numberToFontScale(val: unknown): FontScaleId | undefined {
  if (val === 'compact' || val === 'balanced' || val === 'editorial_large') {
    return val;
  }
  const num = Number(val);
  if (!Number.isFinite(num)) return undefined;
  if (num <= 0.96) return 'compact';
  if (num >= 1.04) return 'editorial_large';
  return 'balanced';
}

export function exportThemeToDtcgJson(
  theme: ThemeTokens,
  meta?: { name?: string; description?: string },
): DtcgThemeDocument {
  const fonts = getFontTokens(theme.fontPairing);
  const radii = getRadiusTokens(theme.radius);
  const name = meta?.name?.trim() || theme.name;
  const description =
    meta?.description?.trim() ||
    theme.description ||
    'Design Tokens xuất từ CMS The 18th Place (chuẩn W3C DTCG 2025.10 + OKLCH).';

  return {
    $schema: 'https://tr.designtokens.org/format/',
    $description: description,
    $extensions: {
      'com.the18thplace.cms': {
        formatVersion: '2025.10',
        themeId: theme.id,
        name,
      },
    },
    color: {
      semantic: {
        background: makeDtcgColorToken(theme.bg, 'Màu nền chính của trang (--background)'),
        foreground: makeDtcgColorToken(theme.ink, 'Màu chữ chính (--foreground)'),
        card: makeDtcgColorToken(theme.surface, 'Màu nền thẻ nội dung (--card)'),
        cardForeground: makeDtcgColorToken(theme.ink, 'Màu chữ trên thẻ (--card-foreground)'),
        secondary: makeDtcgColorToken(theme.surfaceAlt, 'Màu nền phụ tương phản nhẹ (--secondary)'),
        muted: makeDtcgColorToken(theme.surfaceAlt, 'Màu nền khối trầm (--muted)'),
        mutedForeground: makeDtcgColorToken(theme.muted, 'Màu chữ phụ (--muted-foreground)'),
        primary: makeDtcgColorToken(theme.primary, 'Màu thương hiệu chủ đạo (--primary)'),
        primaryForeground: makeDtcgColorToken(theme.primaryInk, 'Màu chữ trên nút chủ đạo (--primary-foreground)'),
        accent: makeDtcgColorToken(theme.accent, 'Màu điểm nhấn phụ (--accent)'),
        accentForeground: makeDtcgColorToken(theme.accentInk, 'Màu chữ trên điểm nhấn (--accent-foreground)'),
        destructive: makeDtcgColorToken(theme.destructive, 'Màu cảnh báo lỗi / khóa lịch (--destructive)'),
        success: makeDtcgColorToken(theme.success, 'Màu thành công / ưu đãi (--success)'),
        warning: makeDtcgColorToken(theme.warning, 'Màu lưu ý / cảnh báo nhẹ (--warning)'),
        border: makeDtcgColorToken(theme.border, 'Màu đường viền (--border)'),
        input: makeDtcgColorToken(theme.border, 'Màu viền ô nhập liệu (--input)'),
        ring: makeDtcgColorToken(theme.ring, 'Màu viền focus trợ năng (--ring)'),
      },
    },
    typography: {
      fontPairing: {
        $type: 'string',
        $value: theme.fontPairing,
        $description: 'Mã cặp phông chữ tiếng Việt của CMS',
      },
      fontDisplay: {
        $type: 'string',
        $value: fonts.display,
        $description: 'Chuỗi CSS font-family cho tiêu đề',
      },
      fontBody: {
        $type: 'string',
        $value: fonts.body,
        $description: 'Chuỗi CSS font-family cho nội dung',
      },
      fontScale: {
        $type: 'number',
        $value: fontScaleToNumber(theme.fontScale),
        $description: 'Tỉ lệ cỡ chữ tổng thể (0.94 / 1 / 1.08)',
        $extensions: {
          'com.the18thplace.preset': theme.fontScale,
        },
      },
    },
    dimension: {
      radius: {
        preset: {
          $type: 'string',
          $value: theme.radius,
          $description: 'Bộ bo góc chuẩn (sharp | soft | rounded | pill)',
        },
        sm: {
          $type: 'dimension',
          $value: radii.sm,
          $description: 'Bo góc nhỏ (--theme-radius-sm)',
        },
        md: {
          $type: 'dimension',
          $value: radii.md,
          $description: 'Bo góc trung bình (--radius / --theme-radius-md)',
        },
        lg: {
          $type: 'dimension',
          $value: radii.lg,
          $description: 'Bo góc khối lớn (--theme-radius-lg)',
        },
      },
    },
    elevation: {
      shadowStyle: {
        $type: 'string',
        $value: theme.shadowStyle,
        $description: 'Mức đổ bóng khối (flat | subtle | elevated)',
      },
    },
    layout: {
      colorMode: {
        $type: 'string',
        $value: theme.colorMode,
        $description: 'Chế độ hiển thị (light | dark)',
      },
      sectionDensity: {
        $type: 'string',
        $value: theme.sectionDensity,
        $description: 'Độ thoáng giữa các khối trang (cozy | balanced | airy)',
      },
      headerStyle: {
        $type: 'string',
        $value: theme.headerStyle,
        $description: 'Kiểu thanh đầu trang mặc định (overlay | solid)',
      },
      footerStyle: {
        $type: 'string',
        $value: theme.footerStyle,
        $description: 'Kiểu chân trang mặc định (editorial_giant | compact)',
      },
    },
  };
}

function hasUnsafePrototypeKeys(node: unknown, seen = new Set<unknown>()): boolean {
  if (!node || typeof node !== 'object') return false;
  if (seen.has(node)) return false;
  seen.add(node);

  if (Array.isArray(node)) {
    return node.some((item) => hasUnsafePrototypeKeys(item, seen));
  }

  const proto = Object.getPrototypeOf(node);
  if (proto !== Object.prototype && proto !== null) {
    return true;
  }

  for (const key of Object.getOwnPropertyNames(node)) {
    if (DANGEROUS_KEYS.has(key)) {
      return true;
    }
    const val = (node as Record<string, unknown>)[key];
    if (hasUnsafePrototypeKeys(val, seen)) {
      return true;
    }
  }
  return false;
}

function readTokenValue(node: unknown): unknown {
  if (!node || typeof node !== 'object' || Array.isArray(node)) return undefined;
  const obj = node as Record<string, unknown>;
  return '$value' in obj ? obj.$value : undefined;
}

function asPlainObj(node: unknown): Record<string, unknown> | null {
  if (!node || typeof node !== 'object' || Array.isArray(node)) return null;
  return node as Record<string, unknown>;
}

export function importThemeFromDtcgJson(raw: unknown): ThemeImportResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      ok: false,
      error: 'Dữ liệu JSON phải là một đối tượng (object) cấu hình Theme hoặc W3C DTCG hợp lệ.',
    };
  }

  if (hasUnsafePrototypeKeys(raw)) {
    return {
      ok: false,
      error: 'Từ chối nhập JSON vì chứa khóa không an toàn (__proto__ / constructor / prototype).',
    };
  }

  const root = raw as Record<string, unknown>;
  const colorGroup = asPlainObj(root.color);
  const semanticGroup = asPlainObj(colorGroup?.semantic);
  const isDtcgFormat = Boolean(
    semanticGroup ||
      (typeof root.$schema === 'string' && root.$schema.includes('designtokens.org')) ||
      asPlainObj(root.typography) ||
      asPlainObj(root.dimension) ||
      asPlainObj(root.elevation) ||
      asPlainObj(root.layout),
  );

  if (isDtcgFormat) {
    const candidate: Record<string, unknown> = {};
    let importedCount = 0;

    if (semanticGroup) {
      const colorMapping: Array<[string, keyof ThemeOverrides]> = [
        ['background', 'bg'],
        ['foreground', 'ink'],
        ['card', 'surface'],
        ['secondary', 'surfaceAlt'],
        ['mutedForeground', 'muted'],
        ['primary', 'primary'],
        ['primaryForeground', 'primaryInk'],
        ['accent', 'accent'],
        ['accentForeground', 'accentInk'],
        ['destructive', 'destructive'],
        ['success', 'success'],
        ['warning', 'warning'],
        ['border', 'border'],
        ['ring', 'ring'],
      ];

      for (const [dtcgKey, cmsKey] of colorMapping) {
        const val = readTokenValue(semanticGroup[dtcgKey]);
        const hex = resolveColorInputToHex(val);
        if (hex) {
          candidate[cmsKey] = hex;
          importedCount++;
        }
      }

      if (!candidate.ink) {
        const cardFg = resolveColorInputToHex(readTokenValue(semanticGroup.cardForeground));
        if (cardFg) {
          candidate.ink = cardFg;
          importedCount++;
        }
      }
      if (!candidate.surfaceAlt) {
        const mutedBg = resolveColorInputToHex(readTokenValue(semanticGroup.muted));
        if (mutedBg) {
          candidate.surfaceAlt = mutedBg;
          importedCount++;
        }
      }
      if (!candidate.border) {
        const inputBorder = resolveColorInputToHex(readTokenValue(semanticGroup.input));
        if (inputBorder) {
          candidate.border = inputBorder;
          importedCount++;
        }
      }
    }

    const typographyGroup = asPlainObj(root.typography);
    if (typographyGroup) {
      const pairing = readTokenValue(typographyGroup.fontPairing);
      if (typeof pairing === 'string') {
        candidate.fontPairing = pairing;
      }
      const scaleNode = asPlainObj(typographyGroup.fontScale);
      const scaleExt = asPlainObj(scaleNode?.$extensions)?.['com.the18thplace.preset'];
      const scaleVal = scaleExt ?? readTokenValue(scaleNode);
      const resolvedScale = numberToFontScale(scaleVal);
      if (resolvedScale) {
        candidate.fontScale = resolvedScale;
      }
    }

    const dimensionGroup = asPlainObj(root.dimension);
    const radiusGroup = asPlainObj(dimensionGroup?.radius);
    if (radiusGroup) {
      const presetVal = readTokenValue(radiusGroup.preset);
      if (typeof presetVal === 'string') {
        candidate.radius = presetVal;
      }
    }

    const elevationGroup = asPlainObj(root.elevation);
    if (elevationGroup) {
      const shadowVal = readTokenValue(elevationGroup.shadowStyle);
      if (typeof shadowVal === 'string') {
        candidate.shadowStyle = shadowVal;
      }
    }

    const layoutGroup = asPlainObj(root.layout);
    if (layoutGroup) {
      const colorMode = readTokenValue(layoutGroup.colorMode);
      if (typeof colorMode === 'string') candidate.colorMode = colorMode;
      const density = readTokenValue(layoutGroup.sectionDensity);
      if (typeof density === 'string') candidate.sectionDensity = density;
      const headerStyle = readTokenValue(layoutGroup.headerStyle);
      if (typeof headerStyle === 'string') candidate.headerStyle = headerStyle;
      const footerStyle = readTokenValue(layoutGroup.footerStyle);
      if (typeof footerStyle === 'string') candidate.footerStyle = footerStyle;
    }

    const customTheme = sanitizeThemeOverrides(candidate);
    // Đếm thêm các token phi-màu hợp lệ sau khi sanitize
    const nonColorKeys = [
      'colorMode',
      'fontPairing',
      'fontScale',
      'radius',
      'shadowStyle',
      'sectionDensity',
      'headerStyle',
      'footerStyle',
    ] as const;
    for (const k of nonColorKeys) {
      if (customTheme[k] !== undefined) {
        importedCount++;
      }
    }

    const extGroup = asPlainObj(root.$extensions);
    const cmsExt = asPlainObj(extGroup?.['com.the18thplace.cms']);
    const rawThemeId = cmsExt?.themeId ?? root.themeId ?? root.baseThemeId;
    const themeId = isValidThemeId(rawThemeId) ? rawThemeId : undefined;

    if (importedCount === 0 && !themeId) {
      return {
        ok: false,
        error: 'File W3C DTCG không chứa token hợp lệ nào trong color.semantic, typography, dimension, elevation hoặc layout.',
      };
    }

    return {
      ok: true,
      ...(themeId ? { themeId } : {}),
      customTheme,
      format: 'w3c_dtcg',
      importedCount,
    };
  }

  // CMS Legacy format: { themeId, customTheme } hoặc { baseThemeId, overrides } hoặc flat object
  const rawBase = root.baseThemeId ?? root.themeId;
  const themeId = isValidThemeId(rawBase) ? rawBase : undefined;
  const rawOverrides = root.overrides ?? root.customTheme ?? root;
  const customTheme = sanitizeThemeOverrides(rawOverrides);
  const importedCount = Object.keys(customTheme).length + (themeId ? 1 : 0);

  if (importedCount === 0) {
    return {
      ok: false,
      error: 'JSON không chứa trường theme hợp lệ (W3C DTCG color.semantic hoặc baseThemeId/overrides).',
    };
  }

  return {
    ok: true,
    ...(themeId ? { themeId } : {}),
    customTheme,
    format: 'legacy_cms',
    importedCount,
  };
}
