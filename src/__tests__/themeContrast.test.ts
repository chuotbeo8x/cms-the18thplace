import { describe, expect, it } from 'vitest';
import { computeContrastRatio, makeReadableText } from '@/lib/color';
import {
  BASE_PALETTES,
  DEFAULT_THEME_SETTINGS,
  findContrastIssues,
  fixThemeContrast,
  resolveTheme,
} from '@/lib/themes';
import { sanitizeBlockStyle } from '@/lib/blocks/schema';
import { sanitizeFooterConfig } from '@/lib/chrome-config';
import type { ThemeSettings } from '@/lib/types';

function withColors(colors: ThemeSettings['colors'], extra: Partial<ThemeSettings> = {}): ThemeSettings {
  return { ...DEFAULT_THEME_SETTINGS, ...extra, colors };
}

describe('makeReadableText', () => {
  it('giữ nguyên màu chữ đã đọc rõ', () => {
    expect(makeReadableText('#1C1F1D', ['#FFFFFF', '#FAFAF8'])).toBe('#1C1F1D');
  });

  it('làm tối chữ quá nhạt trên nền sáng', () => {
    const fixed = makeReadableText('#B0B0B0', ['#FFFFFF', '#F2F1ED']);
    expect(fixed).not.toBeNull();
    expect(computeContrastRatio(fixed!, '#F2F1ED')).toBeGreaterThanOrEqual(4.5);
  });

  it('làm sáng chữ quá tối trên nền tối', () => {
    const fixed = makeReadableText('#404040', ['#121614', '#222824']);
    expect(fixed).not.toBeNull();
    expect(computeContrastRatio(fixed!, '#222824')).toBeGreaterThanOrEqual(4.5);
  });

  it('trả về null khi một nền rất sáng và một nền rất tối cùng lúc', () => {
    expect(makeReadableText('#777777', ['#FFFFFF', '#000000', '#808080'])).toBeNull();
  });
});

describe('Kiểm tra và sửa độ dễ đọc của giao diện', () => {
  it('giao diện gốc không có cặp màu khó đọc ở cả sáng và tối', () => {
    expect(findContrastIssues(resolveTheme(withColors({})))).toEqual([]);
    expect(findContrastIssues(resolveTheme(withColors({}, { colorMode: 'dark' })))).toEqual([]);
  });

  it('báo cặp chữ phụ khó đọc khi chọn chữ phụ quá nhạt', () => {
    const issues = findContrastIssues(resolveTheme(withColors({ muted: '#C8C8C8' })));
    expect(issues.some((i) => i.foreground === 'muted')).toBe(true);
    expect(issues.every((i) => i.ratio < 4.5)).toBe(true);
  });

  it('chỉ chỉnh màu chữ khi đổi chữ là đủ, giữ nguyên nền riêng', () => {
    const input = withColors({ surfaceAlt: '#E8E2D4', ink: '#9A9A9A', muted: '#BBBBBB' });
    const fixed = fixThemeContrast(input);
    expect(fixed.colors.surfaceAlt).toBe('#E8E2D4');
    expect(fixed.colors.ink).not.toBe('#9A9A9A');
    expect(findContrastIssues(resolveTheme(fixed))).toEqual([]);
  });

  it('bỏ nền riêng khi không màu chữ nào đọc được trên mọi nền', () => {
    const input = withColors({ bg: '#FFFFFF', surface: '#000000', surfaceAlt: '#808080' });
    const fixed = fixThemeContrast(input);
    expect(findContrastIssues(resolveTheme(fixed))).toEqual([]);
    expect(fixed.colors.surface).toBeUndefined();
  });

  it('kết quả luôn dễ đọc với nhiều bộ màu khó', () => {
    const hard: ThemeSettings['colors'][] = [
      { bg: '#777777' },
      { ink: '#FFFFFF' },
      { bg: '#1A1A1A', surface: '#FFFFFF' },
      { surfaceAlt: '#24453A', muted: '#24453A' },
      { bg: '#FFF7D6', surface: '#FFE8A3', surfaceAlt: '#FFD15C', ink: '#FFC107', muted: '#FFE082' },
    ];
    for (const colors of hard) {
      for (const colorMode of ['light', 'dark'] as const) {
        const fixed = fixThemeContrast(withColors(colors, { colorMode, brandColor: '#FACC15' }));
        expect(findContrastIssues(resolveTheme(fixed))).toEqual([]);
      }
    }
  });

  it('không đổi gì khi bộ màu đã dễ đọc', () => {
    const input = withColors({ bg: BASE_PALETTES.light.bg, ink: '#111111' });
    expect(fixThemeContrast(input)).toEqual(input);
  });
});

describe('Màu nền khối và chân trang chỉ còn 3 lựa chọn', () => {
  it('giữ 3 màu nền khối hợp lệ và bỏ giá trị cũ', () => {
    expect(sanitizeBlockStyle({ tone: 'surface_alt' })?.tone).toBe('surface_alt');
    expect(sanitizeBlockStyle({ tone: 'accent_dark' })?.tone).toBe('accent_dark');
    expect(sanitizeBlockStyle({ tone: 'paper' })).toBeUndefined();
    expect(sanitizeBlockStyle({ tone: 'surface', customBg: '#123456' })).toBeUndefined();
  });

  it('chân trang với màu nền cũ quay về mặc định và bỏ mã màu tự nhập', () => {
    const footer = sanitizeFooterConfig({ tone: 'paper', customBg: '#123456' });
    expect(footer.tone).toBe('surface_alt');
    expect('customBg' in footer).toBe(false);
    expect(sanitizeFooterConfig({ tone: 'surface' }).tone).toBe('surface');
  });
});
