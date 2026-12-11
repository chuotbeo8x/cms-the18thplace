'use client';

import { useMemo, useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { RotateCcw } from 'lucide-react';
import {
  Button,
  Callout,
  ChoiceGroup,
  ColorInput,
  Disclosure,
  Field,
  FormSection,
  Switch,
  type ChoiceOption,
} from '@/components/admin/ui';
import { isHexColor } from '@/lib/color';
import {
  BASE_PALETTES,
  CORNER_STYLES,
  DEFAULT_THEME_SETTINGS,
  findContrastIssues,
  fixThemeContrast,
  HEADING_FONTS,
  resolveTheme,
  SECTION_DENSITIES,
  TEXT_SIZES,
  THEME_NEUTRAL_COLOR_KEYS,
} from '@/lib/themes';
import type { ColorMode, ThemeNeutralColorKey, ThemeSettings } from '@/lib/types';

interface ThemeDesignPanelProps {
  theme: ThemeSettings;
  onChange: (next: ThemeSettings) => void;
}

const COLOR_MODES: ColorMode[] = ['light', 'dark'];

/**
 * Ô màu giữ chữ người dùng đang gõ dở, chỉ báo lên khi mã màu hợp lệ.
 * Khi màu đổi từ bên ngoài (hoàn tác, về mặc định) thì ô hiện màu mới.
 */
function ColorField({
  label,
  hint,
  value,
  onCommit,
}: {
  label: string;
  hint?: string;
  value: string;
  onCommit: (hex: string) => void;
}) {
  const t = useTranslations('admin.theme.design');
  const [draft, setDraft] = useState({ text: value, base: value });
  const text = draft.base === value ? draft.text : value;
  const invalid = text.length > 0 && !isHexColor(text);

  return (
    <Field label={label} hint={hint} error={invalid ? t('colorInvalid') : undefined}>
      {({ id, describedBy }) => (
        <ColorInput
          id={id}
          describedBy={describedBy}
          invalid={invalid}
          value={text}
          onValueChange={(next) => {
            const upper = next.toUpperCase();
            if (isHexColor(upper)) {
              setDraft({ text: upper, base: upper });
              onCommit(upper);
            } else {
              setDraft({ text: upper, base: value });
            }
          }}
        />
      )}
    </Field>
  );
}

/** Bảng chỉnh giao diện gốc: một màu thương hiệu và vài lựa chọn đơn giản. */
export function ThemeDesignPanel({ theme, onChange }: ThemeDesignPanelProps) {
  const t = useTranslations('admin.theme.design');
  const tokens = useMemo(() => resolveTheme(theme), [theme]);
  const format = useFormatter();
  const brandAdjusted = tokens.primary.toUpperCase() !== theme.brandColor.toUpperCase();
  const issues = useMemo(() => findContrastIssues(tokens), [tokens]);
  const usesCustomColors = Object.keys(theme.colors).length > 0;
  const basePalette = BASE_PALETTES[theme.colorMode];

  function setNeutralColor(key: ThemeNeutralColorKey, hex: string) {
    patch({ colors: { ...theme.colors, [key]: hex } });
  }

  function toggleCustomColors(on: boolean) {
    if (!on) {
      patch({ colors: {} });
      return;
    }
    const seeded: ThemeSettings['colors'] = {};
    for (const key of THEME_NEUTRAL_COLOR_KEYS) seeded[key] = basePalette[key];
    patch({ colors: seeded });
  }

  function patch(partial: Partial<ThemeSettings>) {
    onChange({ ...theme, ...partial });
  }

  function options<T extends string>(values: readonly T[], group: string): ChoiceOption<T>[] {
    return values.map((value) => ({ value, label: t(`${group}.${value}` as Parameters<typeof t>[0]) }));
  }

  return (
    <div className="studio-stack studio-theme-panel">
      <FormSection title={t('colorsTitle')} description={t('colorsText')}>
        <ColorField
          label={t('brandColor')}
          hint={t('brandColorHint')}
          value={theme.brandColor}
          onCommit={(brandColor) => patch({ brandColor })}
        />
        <Switch
          label={t('ownAccent')}
          hint={t('ownAccentHint')}
          checked={theme.accentColor !== null}
          onCheckedChange={(on) => patch({ accentColor: on ? tokens.primary : null })}
        />
        {theme.accentColor !== null ? (
          <ColorField
            label={t('accentColor')}
            value={theme.accentColor}
            onCommit={(accentColor) => patch({ accentColor })}
          />
        ) : null}
        <div className="studio-theme-sample" style={{ background: tokens.surface, color: tokens.ink }}>
          <span
            className="studio-theme-sample__button"
            style={{ background: tokens.primary, color: tokens.primaryInk }}
          >
            {t('sampleButton')}
          </span>
          <span className="studio-theme-sample__link" style={{ color: tokens.accent }}>
            {t('sampleLink')}
          </span>
        </div>
        {brandAdjusted ? <p className="aui-field__hint">{t('brandAdjusted')}</p> : null}
        {issues.length > 0 ? (
          <Callout
            tone="warning"
            title={t('contrast.title')}
            action={
              <Button variant="secondary" size="sm" onClick={() => onChange(fixThemeContrast(theme))}>
                {t('contrast.fix')}
              </Button>
            }
          >
            <p>{t('contrast.text')}</p>
            <ul>
              {issues.map((issue) => (
                <li key={`${issue.foreground}-${issue.background}`}>
                  {t('contrast.pair', {
                    foreground: t(`contrast.foreground.${issue.foreground}`),
                    background: t(`contrast.background.${issue.background}`),
                    ratio: format.number(issue.ratio, { maximumFractionDigits: 1 }),
                  })}
                </li>
              ))}
            </ul>
          </Callout>
        ) : null}
        <Disclosure title={t('advanced.title')} description={t('advanced.text')} defaultOpen={usesCustomColors}>
          <Switch
            label={t('advanced.custom')}
            hint={t('advanced.customHint')}
            checked={usesCustomColors}
            onCheckedChange={toggleCustomColors}
          />
          {usesCustomColors ? (
            <>
              {THEME_NEUTRAL_COLOR_KEYS.map((key) => (
                <ColorField
                  key={key}
                  label={t(`neutral.${key}`)}
                  hint={key === 'surfaceAlt' ? t('neutral.surfaceAltHint') : undefined}
                  value={theme.colors[key] ?? basePalette[key]}
                  onCommit={(hex) => setNeutralColor(key, hex)}
                />
              ))}
              <p className="aui-field__hint">{t('advanced.modeHint')}</p>
            </>
          ) : null}
        </Disclosure>
      </FormSection>

      <FormSection title={t('styleTitle')}>
        <ChoiceGroup
          label={t('colorMode.label')}
          value={theme.colorMode}
          options={options(COLOR_MODES, 'colorMode')}
          onValueChange={(colorMode) => patch({ colorMode, colors: {} })}
        />
        <ChoiceGroup
          label={t('headingFont.label')}
          hint={t('headingFont.hint')}
          value={theme.headingFont}
          options={options(HEADING_FONTS, 'headingFont')}
          onValueChange={(headingFont) => patch({ headingFont })}
        />
        <ChoiceGroup
          label={t('textSize.label')}
          value={theme.textSize}
          options={options(TEXT_SIZES, 'textSize')}
          onValueChange={(textSize) => patch({ textSize })}
        />
        <ChoiceGroup
          label={t('corners.label')}
          value={theme.corners}
          options={options(CORNER_STYLES, 'corners')}
          onValueChange={(corners) => patch({ corners })}
        />
        <ChoiceGroup
          label={t('density.label')}
          hint={t('density.hint')}
          value={theme.density}
          options={options(SECTION_DENSITIES, 'density')}
          onValueChange={(density) => patch({ density })}
        />
      </FormSection>

      <Button
        variant="ghost"
        size="sm"
        icon={<RotateCcw size={16} aria-hidden="true" />}
        onClick={() => onChange({ ...DEFAULT_THEME_SETTINGS, colors: {} })}
      >
        {t('reset')}
      </Button>
    </div>
  );
}
