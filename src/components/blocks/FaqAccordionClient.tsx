'use client';

import { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { focusRingClass, mutedClass, surfaceClass } from '@/components/site-ui';
import { cx } from '@/lib/cx';

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

interface FaqAccordionClientProps {
  items: FaqItem[];
  variant: 'accordion' | 'two_column';
}

export function FaqAccordionClient({ items, variant }: FaqAccordionClientProps) {
  const baseId = useId();
  const [openId, setOpenId] = useState<string | null>(items[0]?.id ?? null);

  if (variant === 'two_column') {
    return (
      <div className="grid gap-5 md:grid-cols-2">
        {items.map((item) => (
          <article key={item.id} className={cx(surfaceClass, 'rounded-xl p-6')}>
            <h3 className="mb-2 font-heading text-lg font-medium text-base-900 dark:text-base-50">{item.question}</h3>
            <p className={cx('text-sm', mutedClass)}>{item.answer}</p>
          </article>
        ))}
      </div>
    );
  }

  return (
    <div className="flex max-w-4xl flex-col gap-3">
      {items.map((item) => {
        const isOpen = openId === item.id;
        const btnId = `${baseId}-btn-${item.id}`;
        const panelId = `${baseId}-panel-${item.id}`;

        return (
          <div
            key={item.id}
            className={cx(surfaceClass, 'overflow-hidden rounded-xl transition-colors', isOpen && 'border-brand-700 dark:border-brand-300')}
          >
            <h3>
              <button
                id={btnId}
                type="button"
                className={cx(
                  'flex min-h-14 w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left font-semibold text-base-900 dark:text-base-50',
                  focusRingClass,
                )}
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenId((prev) => (prev === item.id ? null : item.id))}
              >
                <span>{item.question}</span>
                <ChevronDown
                  size={18}
                  aria-hidden="true"
                  className={cx(
                    'flex-none transition-transform',
                    isOpen ? 'rotate-180 text-brand-800 dark:text-brand-300' : 'text-base-500',
                  )}
                />
              </button>
            </h3>
            <div
              id={panelId}
              role="region"
              aria-labelledby={btnId}
              hidden={!isOpen}
              className={cx('px-5 pb-5 text-sm leading-relaxed', mutedClass)}
            >
              <p>{item.answer}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
