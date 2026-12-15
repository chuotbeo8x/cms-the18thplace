'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { SafeMarkdown } from '@/components/SafeMarkdown';
import { cx } from './cx';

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
    <div className="aui-md">
      <div className="aui-md__tabs" role="tablist">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={mode === tab.key}
            className={cx('aui-md__tab', mode === tab.key && 'is-active')}
            onClick={() => setMode(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {mode === 'write' ? (
        <textarea
          id={id}
          className="aui-input aui-textarea aui-md__input"
          rows={minRows}
          value={value}
          required={required}
          disabled={disabled}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <div className="aui-md__preview">
          {value.trim() ? <SafeMarkdown markdown={value} /> : <p className="aui-md__empty">{t('previewEmpty')}</p>}
        </div>
      )}
      <p className="aui-md__help">{t('markdownHelp')}</p>
    </div>
  );
}
