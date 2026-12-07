'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  Moon,
  Palette,
  RotateCcw,
  Save,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import {
  exportThemeToDtcgJson,
  formatOklchCss,
  generateShadcnPaletteFromSeed,
  hexToOklch,
  importThemeFromDtcgJson,
} from '@/lib/design-tokens';
import {
  computeContrastRatio,
  isWcagAaPass,
  pickReadableInk,
  resolveEffectiveTheme,
  sanitizeThemeOverrides,
  THEME_PRESETS,
} from '@/lib/themes';
import type {
  ColorMode,
  FontPairingId,
  FontScaleId,
  FooterStyle,
  HeaderStyle,
  LocationThemeOverride,
  RadiusPreset,
  SavedThemePreset,
  SectionDensity,
  ShadowStyle,
  SiteConfig,
  ThemeId,
  ThemeOverrides,
} from '@/lib/types';
import { HexColorInput } from './HexColorInput';
import type { StudioScope } from './protocol';

interface ThemeDesignPanelProps {
  siteConfig: SiteConfig;
  locationThemes: Record<string, LocationThemeOverride>;
  scope: StudioScope;
  scopeLocationName?: string;
  savedThemes: SavedThemePreset[];
  savingPresets: boolean;
  onChangeGlobalTheme: (themeId: ThemeId, customTheme: ThemeOverrides) => void;
  onChangeLocationTheme: (
    locationCode: string,
    override: LocationThemeOverride | null,
  ) => void;
  onSavePresets: (nextPresets: SavedThemePreset[]) => Promise<void>;
  onNotice: (notice: { tone: 'ok' | 'err'; text: string }) => void;
}

type SemanticColorKey =
  | 'bg'
  | 'surface'
  | 'surfaceAlt'
  | 'ink'
  | 'muted'
  | 'border'
  | 'primary'
  | 'primaryInk'
  | 'accent'
  | 'accentInk'
  | 'ring'
  | 'destructive'
  | 'success'
  | 'warning';

const COLOR_GROUPS: Array<{
  title: string;
  fields: Array<{ key: SemanticColorKey; label: string }>;
}> = [
  {
    title: 'Nền & Chữ (Surface & Ink)',
    fields: [
      { key: 'bg', label: 'Màu nền trang (--background)' },
      { key: 'surface', label: 'Màu thẻ nổi (--card)' },
      { key: 'surfaceAlt', label: 'Màu nền phụ (--secondary / --muted)' },
      { key: 'ink', label: 'Màu chữ chính (--foreground)' },
      { key: 'muted', label: 'Màu chữ phụ (--muted-foreground)' },
      { key: 'border', label: 'Màu đường viền (--border / --input)' },
    ],
  },
  {
    title: 'Thương hiệu & Tương tác (Brand & Ring)',
    fields: [
      { key: 'primary', label: 'Màu chủ đạo (--primary)' },
      { key: 'primaryInk', label: 'Chữ trên nút chính (--primary-foreground)' },
      { key: 'accent', label: 'Màu điểm nhấn (--accent)' },
      { key: 'accentInk', label: 'Chữ trên điểm nhấn (--accent-foreground)' },
      { key: 'ring', label: 'Viền focus trợ năng (--ring)' },
    ],
  },
  {
    title: 'Trạng thái ngữ nghĩa (Status)',
    fields: [
      { key: 'destructive', label: 'Báo lỗi / Khóa lịch (--destructive)' },
      { key: 'success', label: 'Thành công / Ưu đãi (--success)' },
      { key: 'warning', label: 'Lưu ý / Cảnh báo (--warning)' },
    ],
  },
];

function makePresetId(): string {
  return `preset_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function ThemeDesignPanel({
  siteConfig,
  locationThemes,
  scope,
  scopeLocationName,
  savedThemes,
  savingPresets,
  onChangeGlobalTheme,
  onChangeLocationTheme,
  onSavePresets,
  onNotice,
}: ThemeDesignPanelProps) {
  const isLocationScope = scope !== 'home';
  const locCode = isLocationScope ? scope.toUpperCase() : '';
  const locOverride = isLocationScope ? locationThemes[locCode] ?? null : null;
  const hasLocationThemeOverride = Boolean(
    locOverride &&
      (locOverride.themeId !== siteConfig.themeId ||
        (locOverride.custom && Object.keys(locOverride.custom).length > 0)),
  );

  const effectiveTheme = resolveEffectiveTheme(
    siteConfig,
    isLocationScope ? locOverride : null,
  );

  const activeThemeId: ThemeId = isLocationScope
    ? locOverride?.themeId ?? siteConfig.themeId
    : siteConfig.themeId;

  const activeOverrides: ThemeOverrides = isLocationScope
    ? locOverride?.custom ?? {}
    : siteConfig.customTheme;

  const [seedPrimary, setSeedPrimary] = useState<string>(effectiveTheme.primary);
  const [seedAccent, setSeedAccent] = useState<string>('');
  const [seedMode, setSeedMode] = useState<ColorMode>(effectiveTheme.colorMode);

  const [presetName, setPresetName] = useState('');
  const [presetDesc, setPresetDesc] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const [importJsonText, setImportJsonText] = useState('');

  function commitTheme(nextThemeId: ThemeId, nextOverrides: ThemeOverrides) {
    if (isLocationScope) {
      onChangeLocationTheme(locCode, {
        ...locOverride,
        locationCode: locCode,
        themeId: nextThemeId,
        custom: nextOverrides,
      });
    } else {
      onChangeGlobalTheme(nextThemeId, nextOverrides);
    }
  }

  function updateOverride<K extends keyof ThemeOverrides>(key: K, value: ThemeOverrides[K]) {
    commitTheme(activeThemeId, { ...activeOverrides, [key]: value });
  }

  function handleResetOverrides() {
    commitTheme(activeThemeId, {});
  }

  function handleDisableLocationTheme() {
    if (!isLocationScope) return;
    const hasBlocks = Boolean(locOverride?.blocks && locOverride.blocks.length > 0);
    const hasChrome = Boolean(locOverride?.headerConfig || locOverride?.footerConfig);
    if (hasBlocks || hasChrome) {
      onChangeLocationTheme(locCode, {
        ...locOverride,
        locationCode: locCode,
        themeId: siteConfig.themeId,
        custom: {},
      });
    } else {
      onChangeLocationTheme(locCode, null);
    }
  }

  function handleGenerateOklchPalette() {
    const generated = generateShadcnPaletteFromSeed(
      seedPrimary || effectiveTheme.primary,
      seedMode,
      seedAccent.trim() || undefined,
    );
    commitTheme(activeThemeId, {
      ...activeOverrides,
      ...generated,
    });
    onNotice({
      tone: 'ok',
      text: `Đã sinh trọn bộ 14 màu semantic OKLCH (chế độ ${seedMode === 'dark' ? 'Tối' : 'Sáng'}) đạt chuẩn tương phản WCAG AA.`,
    });
  }

  async function handleSaveNewPreset() {
    const cleanName = presetName.trim();
    if (!cleanName) {
      onNotice({ tone: 'err', text: 'Vui lòng nhập tên bộ Custom Theme trước khi lưu.' });
      return;
    }
    const newPreset: SavedThemePreset = {
      id: makePresetId(),
      name: cleanName.slice(0, 80),
      description: presetDesc.trim().slice(0, 240),
      baseThemeId: activeThemeId,
      overrides: sanitizeThemeOverrides(activeOverrides),
      updatedAt: new Date().toISOString(),
    };
    await onSavePresets([newPreset, ...savedThemes]);
    setPresetName('');
    setPresetDesc('');
  }

  function handleApplySavedPreset(preset: SavedThemePreset) {
    commitTheme(preset.baseThemeId, sanitizeThemeOverrides(preset.overrides));
    onNotice({ tone: 'ok', text: `Đã áp dụng bộ theme "${preset.name}" vào bản xem trước.` });
  }

  async function handleDuplicatePreset(preset: SavedThemePreset) {
    const copy: SavedThemePreset = {
      ...preset,
      id: makePresetId(),
      name: `${preset.name} (Bản sao)`.slice(0, 80),
      updatedAt: new Date().toISOString(),
    };
    await onSavePresets([copy, ...savedThemes]);
  }

  async function handleDeletePreset(id: string) {
    await onSavePresets(savedThemes.filter((p) => p.id !== id));
  }

  function handleExportDtcgJson(target?: SavedThemePreset) {
    const tokens = target
      ? resolveEffectiveTheme({
          themeId: target.baseThemeId,
          customTheme: target.overrides,
        })
      : effectiveTheme;
    const exportName = target?.name ?? `Custom ${THEME_PRESETS[activeThemeId].name}`;
    const exportDesc =
      target?.description ||
      'Xuất từ CMS Visual Theme Studio (chuẩn W3C DTCG 2025.10 + OKLCH)';
    const payload = exportThemeToDtcgJson(tokens, {
      name: exportName,
      description: exportDesc,
    });
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${exportName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'design-tokens'}.tokens.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotice({
      tone: 'ok',
      text: `Đã xuất Design Tokens chuẩn W3C DTCG (.tokens.json) kèm mã OKLCH cho "${exportName}".`,
    });
  }

  async function handleApplyImportedJson(rawText: string, alsoSaveToLibrary: boolean) {
    try {
      const parsed: unknown = JSON.parse(rawText);
      const result = importThemeFromDtcgJson(parsed);
      if (!result.ok) {
        onNotice({ tone: 'err', text: result.error });
        return;
      }

      const baseThemeId = result.themeId ?? activeThemeId;
      commitTheme(baseThemeId, result.customTheme);

      if (alsoSaveToLibrary) {
        const obj = parsed as Record<string, unknown>;
        const ext = (obj.$extensions as Record<string, unknown> | undefined)?.[
          'com.the18thplace.cms'
        ] as Record<string, unknown> | undefined;
        const rawName =
          (typeof ext?.name === 'string' ? ext.name : undefined) ??
          (typeof obj.name === 'string' ? obj.name : undefined);
        const name = rawName?.trim()
          ? rawName.trim().slice(0, 80)
          : `Theme nhập JSON (${new Date().toLocaleDateString('vi-VN')})`;
        const desc =
          typeof obj.$description === 'string'
            ? obj.$description.trim().slice(0, 240)
            : typeof obj.description === 'string'
              ? obj.description.trim().slice(0, 240)
              : '';
        const newPreset: SavedThemePreset = {
          id: makePresetId(),
          name,
          description: desc,
          baseThemeId,
          overrides: result.customTheme,
          updatedAt: new Date().toISOString(),
        };
        await onSavePresets([newPreset, ...savedThemes]);
      }

      setImportJsonText('');
      setImportOpen(false);
      const formatLabel =
        result.format === 'w3c_dtcg' ? 'W3C DTCG 2025.10' : 'CMS Legacy';
      onNotice({
        tone: 'ok',
        text: `Đã nhập thành công ${result.importedCount} token từ định dạng ${formatLabel}!`,
      });
    } catch {
      onNotice({ tone: 'err', text: 'Chuỗi JSON không hợp lệ. Vui lòng kiểm tra lại cú pháp.' });
    }
  }

  const primaryBtnRatio = computeContrastRatio(effectiveTheme.primary, effectiveTheme.primaryInk);
  const primaryBtnPass = isWcagAaPass(effectiveTheme.primary, effectiveTheme.primaryInk);
  const accentBtnRatio = computeContrastRatio(effectiveTheme.accent, effectiveTheme.accentInk);
  const accentBtnPass = isWcagAaPass(effectiveTheme.accent, effectiveTheme.accentInk);
  const bodyInkRatio = computeContrastRatio(effectiveTheme.bg, effectiveTheme.ink);
  const bodyInkPass = isWcagAaPass(effectiveTheme.bg, effectiveTheme.ink);
  const surfaceInkRatio = computeContrastRatio(effectiveTheme.surface, effectiveTheme.ink);
  const surfaceInkPass = isWcagAaPass(effectiveTheme.surface, effectiveTheme.ink);
  const mutedInkRatio = computeContrastRatio(effectiveTheme.bg, effectiveTheme.muted);
  const mutedInkPass = isWcagAaPass(effectiveTheme.bg, effectiveTheme.muted);

  return (
    <div className="studio-stack">
      {isLocationScope && (
        <div className="studio-scope-banner">
          <div>
            <strong>Giao diện riêng cho cơ sở {locCode}</strong>
            <div style={{ fontSize: '0.76rem', color: '#4b5563' }}>
              {scopeLocationName || locCode}{' '}
              {hasLocationThemeOverride
                ? 'đang có thiết lập theme riêng.'
                : 'đang dùng chung theme toàn website. Chọn bất kỳ mục nào bên dưới để tạo theme riêng.'}
            </div>
          </div>
          {hasLocationThemeOverride && (
            <button
              type="button"
              className="studio-btn-sm"
              onClick={handleDisableLocationTheme}
            >
              Dùng chung toàn website
            </button>
          )}
        </div>
      )}

      {/* 1. 4 Base Theme Presets (Light + Dark Nocturne) */}
      <div className="studio-group">
        <div className="studio-group-title">
          <Palette size={14} aria-hidden="true" />
          <span>1. Bộ giao diện nền (4 Preset Sáng/Tối)</span>
        </div>
        <div className="studio-preset-grid">
          {Object.values(THEME_PRESETS).map((preset) => {
            const active = activeThemeId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                className={`studio-preset-card${active ? ' is-active' : ''}`}
                onClick={() => commitTheme(preset.id, activeOverrides)}
              >
                <div className="studio-preset-head">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <strong>{preset.name}</strong>
                    <span className="studio-chip" style={{ fontSize: '0.62rem' }}>
                      {preset.colorMode === 'dark' ? 'Dark' : 'Light'}
                    </span>
                  </span>
                  <span className="studio-swatch-row">
                    {[preset.bg, preset.primary, preset.accent].map((c) => (
                      <span
                        key={c}
                        className="studio-swatch-dot"
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </span>
                </div>
                <span className="studio-preset-desc">{preset.description}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. OKLCH Palette Generator (shadcn/ui) */}
      <div className="studio-group">
        <div className="studio-group-title">
          <Wand2 size={14} aria-hidden="true" />
          <span>2. Sinh bảng màu tự động OKLCH (chuẩn shadcn/ui)</span>
        </div>

        <div className="studio-card" style={{ gap: '0.6rem' }}>
          <div className="studio-field">
            <label className="studio-label" htmlFor="oklch-seed-primary">
              Màu thương hiệu gốc (Brand Seed)
            </label>
            <HexColorInput
              id="oklch-seed-primary"
              value={seedPrimary}
              pickerFallback={effectiveTheme.primary}
              ariaLabel="Màu thương hiệu gốc OKLCH"
              onCommit={(hex) => setSeedPrimary(hex)}
            />
          </div>

          <div className="studio-field">
            <div className="studio-group-head">
              <label className="studio-label" htmlFor="oklch-seed-accent">
                Màu nhấn phụ (tùy chọn)
              </label>
              {seedAccent && (
                <button
                  type="button"
                  className="studio-link-btn"
                  onClick={() => setSeedAccent('')}
                >
                  Tự phối hài hòa
                </button>
              )}
            </div>
            <HexColorInput
              id="oklch-seed-accent"
              value={seedAccent}
              pickerFallback={effectiveTheme.accent}
              allowEmpty
              placeholder="Để trống để tự phối"
              ariaLabel="Màu nhấn phụ tùy chọn"
              onCommit={(hex) => setSeedAccent(hex)}
            />
          </div>

          <div className="studio-segmented" style={{ width: '100%' }} role="group" aria-label="Chế độ bảng màu OKLCH">
            <button
              type="button"
              className={`studio-seg-btn${seedMode === 'light' ? ' is-active' : ''}`}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => setSeedMode('light')}
            >
              <Sun size={13} aria-hidden="true" />
              <span>Sáng (Light)</span>
            </button>
            <button
              type="button"
              className={`studio-seg-btn${seedMode === 'dark' ? ' is-active' : ''}`}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => setSeedMode('dark')}
            >
              <Moon size={13} aria-hidden="true" />
              <span>Tối (Dark)</span>
            </button>
          </div>

          <button
            type="button"
            className="studio-btn-sm is-primary"
            onClick={handleGenerateOklchPalette}
          >
            <Sparkles size={13} aria-hidden="true" />
            <span>Sinh bảng màu tự động (OKLCH)</span>
          </button>
        </div>
      </div>

      {/* 3. 14 Semantic Colors (3 Groups) + OKLCH + WCAG AA */}
      <div className="studio-group">
        <div className="studio-group-head">
          <span className="studio-group-title">3. 14 Token màu Semantic &amp; WCAG AA</span>
          <button type="button" className="studio-link-btn" onClick={handleResetOverrides}>
            <RotateCcw size={12} aria-hidden="true" />
            <span>Mặc định gốc</span>
          </button>
        </div>

        <div className="studio-wcag-card">
          <div className="studio-wcag-row">
            <span className={`studio-wcag-badge ${primaryBtnPass ? 'is-pass' : 'is-warn'}`}>
              {primaryBtnPass ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />}
              <span>Nút chính: {primaryBtnRatio}:1 {primaryBtnPass ? 'AA Đạt' : 'Cần tăng tương phản'}</span>
            </span>
            <button
              type="button"
              className="studio-btn-xs"
              onClick={() => updateOverride('primaryInk', pickReadableInk(effectiveTheme.primary))}
            >
              <Sparkles size={11} aria-hidden="true" />
              <span>Tự chọn chữ</span>
            </button>
          </div>

          <div className="studio-wcag-row">
            <span className={`studio-wcag-badge ${accentBtnPass ? 'is-pass' : 'is-warn'}`}>
              {accentBtnPass ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />}
              <span>Nút phụ/nhấn: {accentBtnRatio}:1 {accentBtnPass ? 'AA Đạt' : 'Chưa đạt AA'}</span>
            </span>
            <button
              type="button"
              className="studio-btn-xs"
              onClick={() => updateOverride('accentInk', pickReadableInk(effectiveTheme.accent))}
            >
              <Sparkles size={11} aria-hidden="true" />
              <span>Tự chọn chữ</span>
            </button>
          </div>

          <div className="studio-wcag-row">
            <span className={`studio-wcag-badge ${bodyInkPass ? 'is-pass' : 'is-warn'}`}>
              {bodyInkPass ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />}
              <span>Chữ trên nền: {bodyInkRatio}:1 {bodyInkPass ? 'AA Đạt' : 'Chưa đạt AA'}</span>
            </span>
            <button
              type="button"
              className="studio-btn-xs"
              onClick={() => updateOverride('ink', pickReadableInk(effectiveTheme.bg))}
            >
              <Sparkles size={11} aria-hidden="true" />
              <span>Tự chọn chữ</span>
            </button>
          </div>

          <div className="studio-wcag-row">
            <span className={`studio-wcag-badge ${surfaceInkPass ? 'is-pass' : 'is-warn'}`}>
              {surfaceInkPass ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />}
              <span>Chữ trên thẻ: {surfaceInkRatio}:1 {surfaceInkPass ? 'AA Đạt' : 'Chưa đạt AA'}</span>
            </span>
            <span className={`studio-wcag-badge ${mutedInkPass ? 'is-pass' : 'is-warn'}`}>
              <span>Chữ phụ: {mutedInkRatio}:1</span>
            </span>
          </div>
        </div>

        <div className="studio-stack" style={{ gap: '0.85rem' }}>
          {COLOR_GROUPS.map((group) => (
            <div key={group.title} className="studio-color-group">
              <div className="studio-palette-group-label">{group.title}</div>
              <div className="studio-color-list">
                {group.fields.map(({ key, label }) => {
                  const val = effectiveTheme[key];
                  const oklchStr = formatOklchCss(hexToOklch(val));
                  return (
                    <div key={key} className="studio-color-item">
                      <div className="studio-group-head">
                        <label htmlFor={`studio-color-${key}`} className="studio-color-label">
                          {label}
                        </label>
                        <code className="studio-oklch-tag tabular-nums">{oklchStr}</code>
                      </div>
                      <HexColorInput
                        id={`studio-color-${key}`}
                        value={val}
                        pickerFallback={val}
                        ariaLabel={`${label} (mã Hex)`}
                        onCommit={(hex) => updateOverride(key, hex)}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 4. Typography, Color Mode, Radius, Shadow, Density, Header, Footer */}
      <div className="studio-group">
        <div className="studio-group-title">4. Chữ, Sáng/Tối, Bo góc &amp; Bố cục</div>

        <div className="studio-field">
          <label className="studio-label" htmlFor="st-color-mode">
            Chế độ hiển thị (Color Mode)
          </label>
          <select
            id="st-color-mode"
            className="studio-select"
            value={effectiveTheme.colorMode}
            onChange={(e) => updateOverride('colorMode', e.target.value as ColorMode)}
          >
            <option value="light">Nền sáng (Light Mode)</option>
            <option value="dark">Nền tối (Dark Mode)</option>
          </select>
        </div>

        <div className="studio-field">
          <label className="studio-label" htmlFor="st-font-pairing">
            Cặp phông chữ tiếng Việt
          </label>
          <select
            id="st-font-pairing"
            className="studio-select"
            value={effectiveTheme.fontPairing}
            onChange={(e) => updateOverride('fontPairing', e.target.value as FontPairingId)}
          >
            <option value="editorial_serif">Playfair Display + Be Vietnam Pro (Editorial)</option>
            <option value="luxury_cormorant">Cormorant Garamond + Be Vietnam Pro (Luxury)</option>
            <option value="warm_humanist">Lora + Be Vietnam Pro (Ấm áp bản địa)</option>
            <option value="modern_sans">Be Vietnam Pro (Tối giản hiện đại)</option>
            <option value="geometric_jakarta">Plus Jakarta Sans (Hình học sắc nét)</option>
          </select>
        </div>

        <div className="studio-grid-2">
          <div className="studio-field">
            <label className="studio-label" htmlFor="st-font-scale">
              Tỉ lệ cỡ chữ
            </label>
            <select
              id="st-font-scale"
              className="studio-select"
              value={effectiveTheme.fontScale}
              onChange={(e) => updateOverride('fontScale', e.target.value as FontScaleId)}
            >
              <option value="compact">Gọn nhẹ (0.94x)</option>
              <option value="balanced">Cân bằng (1.0x)</option>
              <option value="editorial_large">Editorial lớn (1.08x)</option>
            </select>
          </div>

          <div className="studio-field">
            <label className="studio-label" htmlFor="st-radius">
              Độ bo góc
            </label>
            <select
              id="st-radius"
              className="studio-select"
              value={effectiveTheme.radius}
              onChange={(e) => updateOverride('radius', e.target.value as RadiusPreset)}
            >
              <option value="sharp">Vuông sắc nét (Sharp)</option>
              <option value="soft">Bo mềm cân bằng (Soft)</option>
              <option value="rounded">Bo tròn ấm áp (Rounded)</option>
              <option value="pill">Bo sâu mượt (Pill)</option>
            </select>
          </div>

          <div className="studio-field">
            <label className="studio-label" htmlFor="st-shadow">
              Đổ bóng thẻ
            </label>
            <select
              id="st-shadow"
              className="studio-select"
              value={effectiveTheme.shadowStyle}
              onChange={(e) => updateOverride('shadowStyle', e.target.value as ShadowStyle)}
            >
              <option value="flat">Phẳng (Flat)</option>
              <option value="subtle">Nhẹ tinh tế (Subtle)</option>
              <option value="elevated">Nổi khối sâu (Elevated)</option>
            </select>
          </div>

          <div className="studio-field">
            <label className="studio-label" htmlFor="st-density">
              Độ thoáng khối
            </label>
            <select
              id="st-density"
              className="studio-select"
              value={effectiveTheme.sectionDensity}
              onChange={(e) => updateOverride('sectionDensity', e.target.value as SectionDensity)}
            >
              <option value="cozy">Gọn sát (Cozy)</option>
              <option value="balanced">Cân bằng (Balanced)</option>
              <option value="airy">Thoáng rộng (Airy)</option>
            </select>
          </div>

          <div className="studio-field">
            <label className="studio-label" htmlFor="st-header-style">
              Mặc định thanh đầu trang
            </label>
            <select
              id="st-header-style"
              className="studio-select"
              value={effectiveTheme.headerStyle}
              onChange={(e) => updateOverride('headerStyle', e.target.value as HeaderStyle)}
            >
              <option value="overlay">Phủ lên Hero (Overlay)</option>
              <option value="solid">Thanh nền đặc (Solid)</option>
            </select>
          </div>

          <div className="studio-field">
            <label className="studio-label" htmlFor="st-footer-style">
              Mặc định chân trang
            </label>
            <select
              id="st-footer-style"
              className="studio-select"
              value={effectiveTheme.footerStyle}
              onChange={(e) => updateOverride('footerStyle', e.target.value as FooterStyle)}
            >
              <option value="editorial_giant">Editorial chữ lớn</option>
              <option value="compact">Gọn nhẹ 1 hàng</option>
            </select>
          </div>
        </div>
      </div>

      {/* 5. Saved Custom Themes Library + W3C DTCG / Legacy JSON Import/Export */}
      <div className="studio-group">
        <div className="studio-group-head">
          <span className="studio-group-title">5. Thư viện Custom Theme &amp; W3C DTCG</span>
          <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="studio-btn-xs"
              onClick={() => handleExportDtcgJson()}
              title="Xuất JSON chuẩn W3C DTCG 2025.10 + OKLCH"
            >
              <Download size={12} aria-hidden="true" />
              <span>Xuất W3C DTCG (.json)</span>
            </button>
            <button
              type="button"
              className="studio-btn-xs"
              onClick={() => setImportOpen((v) => !v)}
            >
              <Upload size={12} aria-hidden="true" />
              <span>Nhập JSON</span>
            </button>
          </div>
        </div>

        {importOpen && (
          <div className="studio-card" style={{ gap: '0.55rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
              <span className="studio-label">Nhập tệp hoặc dán JSON (W3C DTCG / CMS Legacy)</span>
              <label className="studio-btn-xs" style={{ cursor: 'pointer' }}>
                <span>Chọn file .json</span>
                <input
                  type="file"
                  accept="application/json,.json"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.currentTarget.value = '';
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      const text = typeof reader.result === 'string' ? reader.result : '';
                      setImportJsonText(text);
                    };
                    reader.readAsText(file);
                  }}
                />
              </label>
            </div>
            <textarea
              className="studio-textarea"
              rows={4}
              placeholder='Dán JSON chuẩn W3C DTCG (color.semantic.*.$value với #RRGGBB hoặc oklch(...)) hoặc CMS Legacy...'
              value={importJsonText}
              onChange={(e) => setImportJsonText(e.target.value)}
            />
            <div className="studio-card-actions">
              <button
                type="button"
                className="studio-btn-sm"
                onClick={() => void handleApplyImportedJson(importJsonText, false)}
              >
                Áp dụng thử
              </button>
              <button
                type="button"
                className="studio-btn-sm is-primary"
                disabled={savingPresets}
                onClick={() => void handleApplyImportedJson(importJsonText, true)}
              >
                Áp dụng &amp; Lưu thư viện
              </button>
            </div>
          </div>
        )}

        <div className="studio-card" style={{ gap: '0.5rem' }}>
          <input
            type="text"
            className="studio-input-sm"
            placeholder="Đặt tên bộ Custom Theme (vd: Noel Ấm Áp)"
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
          />
          <input
            type="text"
            className="studio-input-sm"
            placeholder="Mô tả ngắn (tùy chọn)"
            value={presetDesc}
            onChange={(e) => setPresetDesc(e.target.value)}
          />
          <button
            type="button"
            className="studio-btn-sm is-primary"
            disabled={savingPresets}
            onClick={() => void handleSaveNewPreset()}
          >
            <Save size={13} aria-hidden="true" />
            <span>{savingPresets ? 'Đang lưu...' : 'Lưu cấu hình hiện tại vào thư viện'}</span>
          </button>
        </div>

        {savedThemes.length === 0 ? (
          <div className="studio-section-hint">
            Chưa có bộ Custom Theme nào trong thư viện. Lưu bảng màu yêu thích để tái sử dụng nhanh cho nhiều mùa lễ hội.
          </div>
        ) : (
          <div className="studio-stack" style={{ gap: '0.5rem' }}>
            {savedThemes.map((preset) => {
              const previewTokens = resolveEffectiveTheme({
                themeId: preset.baseThemeId,
                customTheme: preset.overrides,
              });
              return (
                <div key={preset.id} className="studio-card">
                  <div className="studio-card-head">
                    <strong className="studio-card-title">{preset.name}</strong>
                    <span className="studio-swatch-row">
                      {[previewTokens.bg, previewTokens.primary, previewTokens.accent].map((c, idx) => (
                        <span
                          key={`${preset.id}-${idx}`}
                          className="studio-swatch-dot"
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </span>
                  </div>
                  {preset.description && (
                    <div className="studio-card-meta">{preset.description}</div>
                  )}
                  <div className="studio-card-actions">
                    <button
                      type="button"
                      className="studio-btn-xs is-primary"
                      onClick={() => handleApplySavedPreset(preset)}
                    >
                      Áp dụng
                    </button>
                    <button
                      type="button"
                      className="studio-btn-xs"
                      onClick={() => handleExportDtcgJson(preset)}
                      title="Xuất W3C DTCG JSON"
                    >
                      <Download size={12} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="studio-btn-xs"
                      disabled={savingPresets}
                      onClick={() => void handleDuplicatePreset(preset)}
                      title="Nhân bản"
                    >
                      <Copy size={12} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="studio-btn-xs is-danger"
                      disabled={savingPresets}
                      onClick={() => void handleDeletePreset(preset.id)}
                      title="Xóa"
                    >
                      <Trash2 size={12} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
