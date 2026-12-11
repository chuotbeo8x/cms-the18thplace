'use client';

import { useId, type ComponentProps, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { cx } from './cx';

export interface FieldProps {
  label: ReactNode;
  /** Một câu gợi ý ngắn dưới nhãn. */
  hint?: ReactNode;
  error?: ReactNode;
  /** Ô không bắt buộc thì ghi "Tuỳ chọn" thay vì gắn sao cho ô bắt buộc. */
  optional?: boolean;
  /** Nhận id ô nhập để nhãn, gợi ý, lỗi gắn đúng ô. */
  children: (ids: { id: string; describedBy?: string; invalid: boolean }) => ReactNode;
  className?: string;
}

/** Khung chung cho mọi ô nhập: nhãn ở trên, gợi ý, lỗi ngay dưới ô. */
export function Field({ label, hint, error, optional, children, className }: FieldProps) {
  const t = useTranslations('admin.ui');
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;
  return (
    <div className={cx('aui-field', className)}>
      <label className="aui-field__label" htmlFor={id}>
        {label}
        {optional ? <span className="aui-field__optional">{t('optional')}</span> : null}
      </label>
      {hint ? (
        <p className="aui-field__hint" id={hintId}>
          {hint}
        </p>
      ) : null}
      {children({ id, describedBy, invalid: Boolean(error) })}
      {error ? (
        <p className="aui-field__error" id={errorId} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

type FieldControlProps = { invalid?: boolean; describedBy?: string };

export function TextInput({ invalid, describedBy, className, ...rest }: ComponentProps<'input'> & FieldControlProps) {
  return (
    <input
      className={cx('aui-input', className)}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      {...rest}
    />
  );
}

export function TextArea({ invalid, describedBy, className, ...rest }: ComponentProps<'textarea'> & FieldControlProps) {
  return (
    <textarea
      className={cx('aui-input', 'aui-textarea', className)}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      {...rest}
    />
  );
}

export interface SelectOption {
  value: string;
  label: string;
}

export function Select({
  options,
  invalid,
  describedBy,
  className,
  ...rest
}: Omit<ComponentProps<'select'>, 'children'> & FieldControlProps & { options: SelectOption[] }) {
  return (
    <select
      className={cx('aui-input', 'aui-select', className)}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      {...rest}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

export interface SwitchProps extends Omit<ComponentProps<'input'>, 'type' | 'onChange'> {
  label: ReactNode;
  hint?: ReactNode;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}

/** Công tắc bật/tắt, nhãn bấm được, dùng được bằng phím cách. */
export function Switch({ label, hint, checked, onCheckedChange, className, id, ...rest }: SwitchProps) {
  const autoId = useId();
  const switchId = id ?? autoId;
  return (
    <div className={cx('aui-switch', className)}>
      <input
        id={switchId}
        type="checkbox"
        role="switch"
        className="aui-switch__input"
        checked={checked}
        aria-checked={checked}
        onChange={(event) => onCheckedChange(event.target.checked)}
        {...rest}
      />
      <label htmlFor={switchId} className="aui-switch__label">
        <span className="aui-switch__track" aria-hidden="true">
          <span className="aui-switch__thumb" />
        </span>
        <span>
          <span className="aui-switch__text">{label}</span>
          {hint ? <span className="aui-switch__hint">{hint}</span> : null}
        </span>
      </label>
    </div>
  );
}

export interface ColorInputProps extends FieldControlProps {
  id?: string;
  value: string;
  onValueChange: (value: string) => void;
  disabled?: boolean;
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

/** Ô chọn màu: bảng màu của trình duyệt cạnh ô gõ mã màu. */
export function ColorInput({ id, value, onValueChange, invalid, describedBy, disabled }: ColorInputProps) {
  const t = useTranslations('admin.ui');
  const safeValue = HEX_COLOR_RE.test(value) ? value : '#000000';
  return (
    <div className="aui-color">
      <input
        type="color"
        className="aui-color__swatch"
        value={safeValue}
        aria-label={t('pickColor')}
        disabled={disabled}
        onChange={(event) => onValueChange(event.target.value)}
      />
      <input
        id={id}
        className="aui-input aui-color__text"
        value={value}
        spellCheck={false}
        maxLength={7}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onChange={(event) => onValueChange(event.target.value.trim())}
      />
    </div>
  );
}

export interface ChoiceOption<T extends string> {
  value: T;
  label: string;
  /** Một câu giải thích dưới tên lựa chọn; chỉ hiện khi xếp dọc. */
  description?: string;
}

export interface ChoiceGroupProps<T extends string> {
  label: ReactNode;
  hint?: ReactNode;
  value: T;
  options: ChoiceOption<T>[];
  onValueChange: (value: T) => void;
  className?: string;
  /** row: các nút nằm ngang (2 đến 4 lựa chọn ngắn). stack: xếp dọc, hợp với tên dài hoặc có giải thích. */
  layout?: 'row' | 'stack';
}

/** Nhóm nút chọn một trong vài lựa chọn ngắn (2 đến 4), dùng thay ô chọn thả xuống. */
export function ChoiceGroup<T extends string>({
  label,
  hint,
  value,
  options,
  onValueChange,
  className,
  layout = 'row',
}: ChoiceGroupProps<T>) {
  const name = useId();
  const hintId = hint ? `${name}-hint` : undefined;
  return (
    <fieldset className={cx('aui-choice', layout === 'stack' && 'aui-choice--stack', className)} aria-describedby={hintId}>
      <legend className="aui-field__label">{label}</legend>
      {hint ? (
        <p className="aui-field__hint" id={hintId}>
          {hint}
        </p>
      ) : null}
      <div className="aui-choice__options">
        {options.map((option) => (
          <label key={option.value} className="aui-choice__option">
            <input
              type="radio"
              className="aui-choice__input"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => onValueChange(option.value)}
            />
            <span className="aui-choice__text">
              <span className="aui-choice__label">{option.label}</span>
              {layout === 'stack' && option.description ? (
                <span className="aui-choice__description">{option.description}</span>
              ) : null}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
