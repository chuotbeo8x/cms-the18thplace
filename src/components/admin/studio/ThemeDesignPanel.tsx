'use client';

import { useId } from 'react';
import { useTranslations } from 'next-intl';
import { Check, RotateCcw } from 'lucide-react';
import {
  Button,
  ChoiceGroup,
  FormSection,
  cx,
  focusRing,
  hintClass,
  labelClass,
  type ChoiceOption,
} from '@/components/admin/ui';
import {
  CORNER_STYLES,
  DEFAULT_THEME_SETTINGS,
  HEADING_FONTS,
  SECTION_DENSITIES,
  TEXT_SIZES,
  THEME_HUES,
  THEME_NEUTRALS,
  tailwindColor,
} from '@/lib/themes';
import type { ColorMode, ThemeHue, ThemeNeutral, ThemeSettings } from '@/lib/types';
import { studioStackClass } from './studio-ui';

interface ThemeDesignPanelProps {
  theme: ThemeSettings;
  onChange: (next: ThemeSettings) => void;
}

const COLOR_MODES: ColorMode[] = ['light', 'dark'];

interface Swatch<T extends string> {
  value: T;
  label: string;
  color: string;
}

/** Hàng ô màu để chọn một dải màu Tailwind. Một ô "trống" tuỳ chọn đứng đầu. */
function SwatchPicker<T extends string>({
  label,
  hint,
  value,
  swatches,
  empty,
  onValueChange,
}: {
  label: string;
  hint?: string;
  value: T | null;
  swatches: Swatch<T>[];
  empty?: string;
  onValueChange: (next: T | null) => void;
}) {
  const labelId = useId();
  const hintId = useId();
  const tileClass = (selected: boolean) =>
    cx(
      'relative flex size-8 items-center justify-center rounded-full ring-1 ring-black/10 transition',
      focusRing,
      selected && 'ring-2 ring-stone-900 ring-offset-2',
    );

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <span id={labelId} className={labelClass}>
        {label}
      </span>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        aria-describedby={hint ? hintId : undefined}
        className="flex flex-wrap gap-2"
      >
        {empty ? (
          <button
            type="button"
            role="radio"
            aria-checked={value === null}
            aria-label={empty}
            title={empty}
            className={cx(tileClass(value === null), 'bg-white text-stone-400')}
            onClick={() => onValueChange(null)}
          >
            <span className="h-px w-5 rotate-45 bg-current" aria-hidden="true" />
          </button>
        ) : null}
        {swatches.map((swatch) => {
          const selected = swatch.value === value;
          return (
            <button
              key={swatch.value}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={swatch.label}
              title={swatch.label}
              className={tileClass(selected)}
              style={{ background: swatch.color }}
              onClick={() => onValueChange(swatch.value)}
            >
              {selected ? <Check size={16} className="text-white drop-shadow" aria-hidden="true" /> : null}
            </button>
          );
        })}
      </div>
      {hint ? (
        <p id={hintId} className={hintClass}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** Bảng chỉnh giao diện: màu lấy từ bảng màu Tailwind và vài lựa chọn đơn giản. */
export function ThemeDesignPanel({ theme, onChange }: ThemeDesignPanelProps) {
  const t = useTranslations('admin.theme.design');
  const dark = theme.colorMode === 'dark';
  const accent = theme.accentColor ?? theme.brandColor;

  function patch(partial: Partial<ThemeSettings>) {
    onChange({ ...theme, ...partial });
  }

  function options<T extends string>(values: readonly T[], group: string): ChoiceOption<T>[] {
    return values.map((value) => ({ value, label: t(`${group}.${value}` as Parameters<typeof t>[0]) }));
  }

  const hueSwatches: Swatch<ThemeHue>[] = THEME_HUES.map((hue) => ({
    value: hue,
    label: t(`hue.${hue}`),
    color: tailwindColor(hue, 600),
  }));
  const neutralSwatches: Swatch<ThemeNeutral>[] = THEME_NEUTRALS.map((neutral) => ({
    value: neutral,
    label: t(`neutral.${neutral}`),
    color: tailwindColor(neutral, 400),
  }));

  return (
    <div className={studioStackClass}>
      <FormSection title={t('colorsTitle')} description={t('colorsText')}>
        <SwatchPicker
          label={t('brandColor')}
          hint={t('brandColorHint')}
          value={theme.brandColor}
          swatches={hueSwatches}
          onValueChange={(brandColor) => brandColor && patch({ brandColor })}
        />
        <SwatchPicker
          label={t('accentColor')}
          hint={t('accentColorHint')}
          value={theme.accentColor}
          swatches={hueSwatches}
          empty={t('accentSame')}
          onValueChange={(accentColor) => patch({ accentColor })}
        />
        <SwatchPicker
          label={t('neutralColor')}
          hint={t('neutralColorHint')}
          value={theme.neutralColor}
          swatches={neutralSwatches}
          onValueChange={(neutralColor) => neutralColor && patch({ neutralColor })}
        />
        <div
          className="flex flex-wrap items-center gap-3 rounded-lg p-4 ring-1 ring-black/10"
          style={{
            background: tailwindColor(theme.neutralColor, dark ? 900 : 50),
            color: tailwindColor(theme.neutralColor, dark ? 50 : 900),
          }}
          aria-hidden="true"
        >
          <span
            className="rounded-md px-3 py-1.5 text-sm font-medium"
            style={{
              background: tailwindColor(theme.brandColor, dark ? 300 : 800),
              color: tailwindColor(theme.brandColor, dark ? 950 : 50),
            }}
          >
            {t('sampleButton')}
          </span>
          <span
            className="text-sm font-medium underline underline-offset-4"
            style={{ color: tailwindColor(accent, dark ? 300 : 700) }}
          >
            {t('sampleLink')}
          </span>
        </div>
      </FormSection>

      <FormSection title={t('styleTitle')}>
        <ChoiceGroup
          label={t('colorMode.label')}
          value={theme.colorMode}
          options={options(COLOR_MODES, 'colorMode')}
          onValueChange={(colorMode) => patch({ colorMode })}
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
        onClick={() => onChange({ ...DEFAULT_THEME_SETTINGS })}
      >
        {t('reset')}
      </Button>
    </div>
  );
}
