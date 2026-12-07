'use client';

import { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';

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
      <div className="blk-faq-grid">
        {items.map((item) => (
          <article key={item.id} className="blk-faq-card">
            <h3 className="blk-faq-card-q">{item.question}</h3>
            <p className="blk-faq-card-a">{item.answer}</p>
          </article>
        ))}
      </div>
    );
  }

  return (
    <div className="blk-faq-accordion">
      {items.map((item) => {
        const isOpen = openId === item.id;
        const btnId = `${baseId}-btn-${item.id}`;
        const panelId = `${baseId}-panel-${item.id}`;

        return (
          <div key={item.id} className={`blk-faq-item${isOpen ? ' is-open' : ''}`}>
            <h3 className="blk-faq-heading">
              <button
                id={btnId}
                type="button"
                className="blk-faq-trigger"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenId((prev) => (prev === item.id ? null : item.id))}
              >
                <span>{item.question}</span>
                <ChevronDown
                  size={18}
                  aria-hidden="true"
                  className="blk-faq-chevron"
                />
              </button>
            </h3>
            <div
              id={panelId}
              role="region"
              aria-labelledby={btnId}
              hidden={!isOpen}
              className="blk-faq-panel"
            >
              <p>{item.answer}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
