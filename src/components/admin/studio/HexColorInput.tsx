'use client';

import { useState } from 'react';
import { sanitizeHexColor } from '@/lib/themes';

interface HexColorInputProps {
  id?: string;
  value: string;
  pickerFallback?: string;
  allowEmpty?: boolean;
  placeholder?: string;
  ariaLabel: string;
  onCommit: (nextHex: string) => void;
}

export function HexColorInput({
  id,
  value,
  pickerFallback = '#F8F5EF',
  allowEmpty = false,
  placeholder = '#RRGGBB',
  ariaLabel,
  onCommit,
}: HexColorInputProps) {
  const [isFocused, setIsFocused] = useState(false);
  const [draft, setDraft] = useState(value);

  const displayed = isFocused ? draft : value;
  const pickerValue = sanitizeHexColor(value, pickerFallback);

  return (
    <div className="studio-color-inputs">
      <input
        id={id}
        type="color"
        className="studio-color-picker"
        value={pickerValue}
        onChange={(e) => {
          const upper = e.target.value.toUpperCase();
          setDraft(upper);
          onCommit(upper);
        }}
      />
      <input
        type="text"
        className="studio-input-sm tabular-nums"
        maxLength={7}
        placeholder={placeholder}
        aria-label={ariaLabel}
        value={displayed}
        onFocus={() => {
          setDraft(value);
          setIsFocused(true);
        }}
        onChange={(e) => {
          const raw = e.target.value.toUpperCase();
          setDraft(raw);
          const trimmed = raw.trim();
          if (allowEmpty && trimmed === '') {
            onCommit('');
            return;
          }
          const clean = sanitizeHexColor(trimmed, '');
          if (clean) {
            onCommit(clean);
          }
        }}
        onBlur={() => {
          const trimmed = draft.trim().toUpperCase();
          if (allowEmpty && trimmed === '') {
            onCommit('');
          } else {
            const clean = sanitizeHexColor(trimmed, '');
            if (clean) {
              onCommit(clean);
            }
          }
          setIsFocused(false);
        }}
      />
    </div>
  );
}
