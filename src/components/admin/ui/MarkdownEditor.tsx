'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { SafeMarkdown } from '@/components/SafeMarkdown';
import { cx } from './cx';
import { controlClass, focusRing } from './styles';

export interface MarkdownEditorProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  describedBy?: string;
  invalid?: boolean;
  required?: boolean;
  disabled?: boolean;
  minRows?: number;
}

/** Ô soạn bài có hai thẻ Viết / Xem trước. Dùng chung cho phòng, bài viết và khối nội dung. */
export function MarkdownEditor({
  id,
  value,
  onChange,
  describedBy,
  invalid,
  required,
  disabled = false,
  minRows = 10,
}: MarkdownEditorProps) {
  const t = useTranslations('admin.ui');
  const [mode, setMode] = useState<'write' | 'preview'>('write');
  const tabs = [
    { key: 'write' as const, label: t('write') },
    { key: 'preview' as const, label: t('preview') },
  ];
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-0.5 self-start rounded-lg bg-stone-100 p-0.5" role="tablist">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={mode === tab.key}
            className={cx(
              'h-8 rounded-md px-3 text-sm font-medium transition ' + focusRing,
              mode === tab.key ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600 hover:text-stone-900',
            )}
            onClick={() => setMode(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {mode === 'write' ? (
        <textarea
          id={id}
          className={cx(controlClass, 'min-h-48 resize-y font-mono leading-relaxed')}
          rows={minRows}
          value={value}
          required={required}
          disabled={disabled}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <div className="min-h-48 rounded-lg border border-stone-200 bg-white p-4">
          {value.trim() ? <SafeMarkdown markdown={value} /> : <p className="text-sm text-stone-500">{t('previewEmpty')}</p>}
        </div>
      )}
      <p className="text-xs text-stone-500">{t('markdownHelp')}</p>
    </div>
  );
}
