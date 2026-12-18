'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Field, Switch, TextArea, TextInput } from '@/components/admin/ui';
import { sanitizeLinkHref } from '@/lib/chrome-config';
import { studioGroupTitleClass, studioStackClass } from './studio-ui';

/** Một nhóm ô trong cột phải, có tiêu đề nhỏ. */
export function InspectorGroup({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-3 [section+&]:border-t [section+&]:border-stone-200 [section+&]:pt-3">
      {title ? <h3 className={studioGroupTitleClass}>{title}</h3> : null}
      <div className={studioStackClass}>{children}</div>
    </section>
  );
}

/** Dòng báo đường dẫn đúng hay chưa, kèm biểu tượng để không chỉ dựa vào màu. */
export function LinkCheck({ state, bad, good }: { state: 'ok' | 'bad' | 'none'; bad: string; good?: string }) {
  if (state === 'none') return null;
  if (state === 'bad') {
    return (
      <p className="flex items-start gap-1.5 text-xs text-amber-800 [&>svg]:mt-px [&>svg]:flex-none">
        <AlertTriangle size={16} aria-hidden="true" />
        <span>{bad}</span>
      </p>
    );
  }
  if (!good) return null;
  return (
    <p className="flex items-start gap-1.5 text-xs text-green-700 [&>svg]:mt-px [&>svg]:flex-none">
      <CheckCircle2 size={16} aria-hidden="true" />
      <span>{good}</span>
    </p>
  );
}

export function TextField({
  label,
  value,
  onChange,
  hint,
  placeholder,
  multiline = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  placeholder?: string;
  multiline?: boolean;
}) {
  return (
    <Field label={label} hint={hint}>
      {(ids) =>
        multiline ? (
          <TextArea
            id={ids.id}
            describedBy={ids.describedBy}
            rows={3}
            value={value}
            placeholder={placeholder}
            onChange={(e) => onChange(e.target.value)}
          />
        ) : (
          <TextInput
            id={ids.id}
            describedBy={ids.describedBy}
            value={value}
            placeholder={placeholder}
            onChange={(e) => onChange(e.target.value)}
          />
        )
      }
    </Field>
  );
}

/** Ô "Dẫn đến" dùng chung cho menu, nút và liên kết: báo ngay khi địa chỉ không dùng được. */
export function HrefField({
  label,
  value,
  onChange,
}: {
  label?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const t = useTranslations('admin.studio.chrome');
  const state = value.trim() ? (sanitizeLinkHref(value, '') ? 'ok' : 'bad') : 'none';
  return (
    <div className={studioStackClass}>
      <TextField label={label ?? t('linkHref')} hint={t('linkHrefHint')} value={value} onChange={onChange} />
      <LinkCheck state={state} bad={t('linkBad')} />
    </div>
  );
}

interface EditableLink {
  label: string;
  href: string;
  openInNewTab?: boolean;
}

/** Chữ hiển thị, đường dẫn và tuỳ chọn mở thẻ mới của một mục menu hoặc liên kết. */
export function LinkItemFields<T extends EditableLink>({
  item,
  onChange,
}: {
  item: T;
  onChange: (patch: Partial<T>) => void;
}) {
  const t = useTranslations('admin.studio.chrome');
  return (
    <div className={studioStackClass}>
      <TextField
        label={t('linkLabel')}
        value={item.label}
        onChange={(label) => onChange({ label } as Partial<T>)}
      />
      <HrefField value={item.href} onChange={(href) => onChange({ href } as Partial<T>)} />
      <Switch
        label={t('newTab')}
        checked={Boolean(item.openInNewTab)}
        onCheckedChange={(openInNewTab) => onChange({ openInNewTab } as Partial<T>)}
      />
    </div>
  );
}

export function makeChromeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
}
