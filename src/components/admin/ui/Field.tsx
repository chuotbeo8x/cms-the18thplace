'use client';

import { useId, type ComponentProps, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { cx } from './cx';
import { controlClass, errorClass, hintClass, labelClass } from './styles';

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
    <div className={cx('flex min-w-0 flex-col gap-1.5', className)}>
      <label className={labelClass} htmlFor={id}>
        {label}
        {optional ? <span className="text-xs font-normal text-stone-500">{t('optional')}</span> : null}
      </label>
      {hint ? (
        <p className={hintClass} id={hintId}>
          {hint}
        </p>
      ) : null}
      {children({ id, describedBy, invalid: Boolean(error) })}
      {error ? (
        <p className={errorClass} id={errorId} role="alert">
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
      className={cx(controlClass, className)}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      {...rest}
    />
  );
}

export function TextArea({ invalid, describedBy, className, ...rest }: ComponentProps<'textarea'> & FieldControlProps) {
  return (
    <textarea
      className={cx(controlClass, 'min-h-24 resize-y leading-relaxed', className)}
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
      className={cx(controlClass, 'cursor-pointer pr-8', className)}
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
    <div className={cx('group relative', className)}>
      <input
        id={switchId}
        type="checkbox"
        role="switch"
        className="sr-only"
        checked={checked}
        aria-checked={checked}
        onChange={(event) => onCheckedChange(event.target.checked)}
        {...rest}
      />
      <label htmlFor={switchId} className="inline-flex min-h-10 cursor-pointer items-start gap-3 pt-2 group-has-disabled:cursor-not-allowed group-has-disabled:opacity-55">
        <span
          className="relative h-6 w-10 flex-none rounded-full bg-stone-300 transition-colors group-has-checked:bg-emerald-700 group-has-focus-visible:ring-3 group-has-focus-visible:ring-emerald-600/40"
          aria-hidden="true"
        >
          <span className="absolute top-[3px] left-[3px] size-[18px] rounded-full bg-white shadow-sm transition-transform group-has-checked:translate-x-4" />
        </span>
        <span>
          <span className="block text-sm font-medium text-stone-900">{label}</span>
          {hint ? <span className="block text-xs text-stone-500">{hint}</span> : null}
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
    <div className="flex items-center gap-2">
      <input
        type="color"
        className="size-10 flex-none cursor-pointer rounded-lg border border-stone-300 bg-white p-1"
        value={safeValue}
        aria-label={t('pickColor')}
        disabled={disabled}
        onChange={(event) => onValueChange(event.target.value)}
      />
      <input
        id={id}
        className={cx(controlClass, 'font-mono uppercase')}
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
    <fieldset className={cx('m-0 flex min-w-0 flex-col gap-1.5 border-0 p-0', className)} aria-describedby={hintId}>
      <legend className={cx(labelClass, 'mb-1.5 p-0')}>{label}</legend>
      {hint ? (
        <p className={hintClass} id={hintId}>
          {hint}
        </p>
      ) : null}
      <div className={layout === 'stack' ? 'flex flex-col gap-2' : 'flex flex-wrap gap-0.5 rounded-lg bg-stone-100 p-0.5'}>
        {options.map((option) => (
          <label key={option.value} className={cx('relative', layout === 'stack' ? 'block' : 'min-w-max flex-1')}>
            <input
              type="radio"
              className="peer absolute inset-0 m-0 cursor-pointer opacity-0"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => onValueChange(option.value)}
            />
            <span className={cx(
                'pointer-events-none flex text-sm transition peer-focus-visible:ring-3 peer-focus-visible:ring-emerald-600/40',
                layout === 'stack'
                  ? 'flex-col gap-0.5 rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-stone-900 peer-checked:border-emerald-700 peer-checked:bg-emerald-50 peer-checked:ring-1 peer-checked:ring-emerald-700'
                  : 'h-9 items-center justify-center rounded-md px-3 font-medium text-stone-600 peer-checked:bg-white peer-checked:text-stone-900 peer-checked:shadow-sm',
              )}>
              <span className="font-medium">{option.label}</span>
              {layout === 'stack' && option.description ? (
                <span className="text-xs text-stone-500">{option.description}</span>
              ) : null}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
