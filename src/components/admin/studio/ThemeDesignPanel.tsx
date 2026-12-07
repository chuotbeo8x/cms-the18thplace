'use client';

import { useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  Palette,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Upload,
  AlertTriangle,
} from 'lucide-react';
import {
  computeContrastRatio,
  isWcagAaPass,
  pickReadableInk,
  resolveEffectiveTheme,
  sanitizeThemeId,
  sanitizeThemeOverrides,
  THEME_PRESETS,
} from '@/lib/themes';
import type {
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

const COLOR_FIELDS: Array<{
  key:
    | 'primary'
    | 'primaryInk'
    | 'accent'
    | 'bg'
    | 'surface'
    | 'surfaceAlt'
    | 'ink'
    | 'muted'
    | 'border';
  label: string;
}> = [
  { key: 'primary', label: 'Màu chủ đạo (Primary)' },
  { key: 'primaryInk', label: 'Chữ trên nút chính (Primary Ink)' },
  { key: 'accent', label: 'Màu điểm nhấn phụ (Accent)' },
  { key: 'bg', label: 'Màu nền trang (Background)' },
  { key: 'surface', label: 'Màu thẻ nổi (Surface)' },
  { key: 'surfaceAlt', label: 'Màu nền phụ (Surface Alt)' },
  { key: 'ink', label: 'Màu chữ chính (Ink)' },
  { key: 'muted', label: 'Màu chữ phụ (Muted)' },
  { key: 'border', label: 'Màu viền (Border)' },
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

  const [presetName, setPresetName] = useState('');
  const [presetDesc, setPresetDesc] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const [importJsonText, setImportJsonText] = useState('');

  function commitTheme(nextThemeId: ThemeId, nextOverrides: ThemeOverrides) {
    if (isLocationScope) {
      onChangeLocationTheme(locCode, {
        locationCode: locCode,
        themeId: nextThemeId,
        custom: nextOverrides,
        ...(locOverride?.blocks ? { blocks: locOverride.blocks } : {}),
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
    if (locOverride?.blocks && locOverride.blocks.length > 0) {
      // Keep custom blocks, reset theme to global
      onChangeLocationTheme(locCode, {
        locationCode: locCode,
        themeId: siteConfig.themeId,
        custom: {},
        blocks: locOverride.blocks,
      });
    } else {
      onChangeLocationTheme(locCode, null);
    }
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

  function handleExportJson(target?: SavedThemePreset) {
    const payload = target
      ? {
          schema: 'lom-cms-theme-v1',
          name: target.name,
          description: target.description,
          baseThemeId: target.baseThemeId,
          overrides: target.overrides,
        }
      : {
          schema: 'lom-cms-theme-v1',
          name: `Custom ${THEME_PRESETS[activeThemeId].name}`,
          description: 'Xuất từ CMS Visual Theme Studio',
          baseThemeId: activeThemeId,
          overrides: sanitizeThemeOverrides(activeOverrides),
        };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(payload.name || 'custom-theme').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  async function handleApplyImportedJson(rawText: string, alsoSaveToLibrary: boolean) {
    try {
      const parsed: unknown = JSON.parse(rawText);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        onNotice({
          tone: 'err',
          text: 'Dữ liệu JSON phải là một đối tượng (object) cấu hình Theme hợp lệ.',
        });
        return;
      }
      const obj = parsed as Record<string, unknown>;
      const rawBase = obj.baseThemeId ?? obj.themeId;
      const hasValidBase =
        rawBase === 'boutique' || rawBase === 'homestay' || rawBase === 'minimal';
      const overrides = sanitizeThemeOverrides(obj.overrides ?? obj.customTheme ?? obj);

      if (!hasValidBase && Object.keys(overrides).length === 0) {
        onNotice({
          tone: 'err',
          text: 'JSON không chứa trường theme hợp lệ (baseThemeId/themeId hoặc overrides màu/font).',
        });
        return;
      }

      const baseThemeId = sanitizeThemeId(rawBase, activeThemeId);
      commitTheme(baseThemeId, overrides);

      if (alsoSaveToLibrary) {
        const name =
          typeof obj.name === 'string' && obj.name.trim()
            ? obj.name.trim().slice(0, 80)
            : `Theme nhập JSON (${new Date().toLocaleDateString('vi-VN')})`;
        const desc = typeof obj.description === 'string' ? obj.description.trim().slice(0, 240) : '';
        const newPreset: SavedThemePreset = {
          id: makePresetId(),
          name,
          description: desc,
          baseThemeId,
          overrides,
          updatedAt: new Date().toISOString(),
        };
        await onSavePresets([newPreset, ...savedThemes]);
      }

      setImportJsonText('');
      setImportOpen(false);
      onNotice({ tone: 'ok', text: 'Đã nhập cấu hình Custom Theme từ JSON thành công.' });
    } catch {
      onNotice({ tone: 'err', text: 'Chuỗi JSON không hợp lệ. Vui lòng kiểm tra lại định dạng.' });
    }
  }

  const primaryBtnRatio = computeContrastRatio(effectiveTheme.primary, effectiveTheme.primaryInk);
  const primaryBtnPass = isWcagAaPass(effectiveTheme.primary, effectiveTheme.primaryInk);
  const bodyInkRatio = computeContrastRatio(effectiveTheme.bg, effectiveTheme.ink);
  const bodyInkPass = isWcagAaPass(effectiveTheme.bg, effectiveTheme.ink);
  const surfaceInkRatio = computeContrastRatio(effectiveTheme.surface, effectiveTheme.ink);
  const surfaceInkPass = isWcagAaPass(effectiveTheme.surface, effectiveTheme.ink);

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

      {/* 1. 3 Base Theme Presets */}
      <div className="studio-group">
        <div className="studio-group-title">
          <Palette size={14} aria-hidden="true" />
          <span>1. Bộ giao diện nền (Multiple Theme)</span>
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
                  <strong>{preset.name}</strong>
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

      {/* 2. 9 Hex Colors + WCAG AA */}
      <div className="studio-group">
        <div className="studio-group-head">
          <span className="studio-group-title">2. Bảng 9 màu Hex &amp; Tương phản WCAG AA</span>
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
              <span>Tự chọn chữ tương phản</span>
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
              <span>Tự chọn chữ tương phản</span>
            </button>
          </div>

          <div className="studio-wcag-row">
            <span className={`studio-wcag-badge ${surfaceInkPass ? 'is-pass' : 'is-warn'}`}>
              {surfaceInkPass ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />}
              <span>Chữ trên thẻ: {surfaceInkRatio}:1 {surfaceInkPass ? 'AA Đạt' : 'Chưa đạt AA'}</span>
            </span>
          </div>
        </div>

        <div className="studio-color-list">
          {COLOR_FIELDS.map(({ key, label }) => {
            const val = effectiveTheme[key];
            return (
              <div key={key} className="studio-color-item">
                <label htmlFor={`studio-color-${key}`} className="studio-color-label">
                  {label}
                </label>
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

      {/* 3. Typography, Radius, Shadow, Density, Header, Footer */}
      <div className="studio-group">
        <div className="studio-group-title">3. Chữ, Bo góc, Đổ bóng &amp; Bố cục</div>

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
              Kiểu thanh đầu trang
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
              Kiểu chân trang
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

      {/* 4. Saved Custom Themes Library + Import/Export JSON */}
      <div className="studio-group">
        <div className="studio-group-head">
          <span className="studio-group-title">4. Thư viện Custom Theme đã lưu</span>
          <div style={{ display: 'flex', gap: '0.3rem' }}>
            <button
              type="button"
              className="studio-btn-xs"
              onClick={() => handleExportJson()}
              title="Xuất JSON bộ màu hiện tại"
            >
              <Download size={12} aria-hidden="true" />
              <span>Xuất JSON</span>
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
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="studio-label">Nhập tệp hoặc dán chuỗi JSON Theme</span>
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
              placeholder='{"name": "Đà Lạt Mùa Thu", "baseThemeId": "boutique", "overrides": {"primary": "#2D4A3E"}}'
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
                      onClick={() => handleExportJson(preset)}
                      title="Xuất JSON"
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
