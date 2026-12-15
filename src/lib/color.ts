// Tính toán màu: kiểm tra mã màu, độ tương phản (chuẩn WCAG) và chỉnh màu cho dễ đọc.
import type { ColorMode } from './types';

export interface OklchColor {
  l: number;
  c: number;
  h: number;
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const ACHROMATIC_CHROMA_THRESHOLD = 0.015;

export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && HEX_COLOR_RE.test(value.trim());
}

export function sanitizeHexColor(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed.toUpperCase() : fallback;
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

/**
 * Chỉnh một màu (giữ sắc độ, đổi độ sáng) để chữ trên nó và nó trên các nền đều đạt tương phản 4.5:1.
 * Trả về màu nền đã chỉnh và màu chữ nên dùng trên nó.
 */
export function makeReadableFill(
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

  for (let l = Math.min(0.94, Math.max(0.55, oklch.l)); l <= 0.94; l += 0.015) {
    const candidate = oklchToHex(l, targetC, targetH);
    const ink = pickBestInkForFill(candidate);
    if (passesAll(candidate, ink)) {
      return { fill: candidate, ink };
    }
  }
  for (let l = Math.min(0.92, oklch.l); l >= 0.52; l -= 0.015) {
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

/**
 * Chỉnh độ sáng của một màu chữ (giữ sắc độ) ít nhất có thể để nó đọc rõ trên mọi nền đã cho.
 * Trả về null khi không màu chữ nào đọc rõ được trên tất cả các nền cùng lúc.
 */
export function makeReadableText(textHex: string, surfaces: string[], minRatio = 4.5): string | null {
  const target = minRatio + 0.05;
  const clean = sanitizeHexColor(textHex, '#111827');
  const passes = (hex: string) => surfaces.every((s) => computeContrastRatio(hex, s) >= target);
  if (passes(clean)) return clean;

  const { l, c, h } = hexToOklch(clean);
  // Nền sáng thì chữ cần tối hơn, nền tối thì chữ cần sáng hơn.
  const towardDark = surfaces.every((s) => pickReadableInk(s) !== '#FFFFFF');
  const towardLight = surfaces.every((s) => pickReadableInk(s) === '#FFFFFF');
  const directions = towardDark ? [-1] : towardLight ? [1] : [-1, 1];

  for (const dir of directions) {
    for (let step = 1; step <= 100; step++) {
      const nextL = l + dir * step * 0.01;
      if (nextL < 0 || nextL > 1) break;
      const candidate = oklchToHex(nextL, c, h);
      if (passes(candidate)) return candidate;
    }
    const extreme = dir < 0 ? '#000000' : '#FFFFFF';
    if (passes(extreme)) return extreme;
  }
  return null;
}
