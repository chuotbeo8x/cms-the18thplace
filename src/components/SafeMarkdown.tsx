import React from 'react';
import { parseSafeMarkdown, type InlineSegment } from '@/lib/markdown';

function renderInline(segments: InlineSegment[]) {
  return segments.map((seg, idx) => {
    if (seg.type === 'strong') return <strong key={idx}>{seg.text}</strong>;
    if (seg.type === 'em') return <em key={idx}>{seg.text}</em>;
    if (seg.type === 'link') {
      const external = /^https?:\/\//i.test(seg.href);
      return (
        <a
          key={idx}
          href={seg.href}
          target={external ? '_blank' : undefined}
          rel={external ? 'noopener noreferrer' : undefined}
        >
          {seg.text}
        </a>
      );
    }
    return <React.Fragment key={idx}>{seg.text}</React.Fragment>;
  });
}

export function SafeMarkdown({ markdown }: { markdown: string }) {
  const blocks = parseSafeMarkdown(markdown);
  if (blocks.length === 0) return null;

  return (
    <div className="prose">
      {blocks.map((block, idx) => {
        if (block.type === 'h2') return <h2 key={idx}>{renderInline(block.segments)}</h2>;
        if (block.type === 'h3') return <h3 key={idx}>{renderInline(block.segments)}</h3>;
        if (block.type === 'blockquote') {
          return <blockquote key={idx}>{renderInline(block.segments)}</blockquote>;
        }
        if (block.type === 'ul') {
          return (
            <ul key={idx}>
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx}>{renderInline(item)}</li>
              ))}
            </ul>
          );
        }
        if (block.type === 'ol') {
          return (
            <ol key={idx}>
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx}>{renderInline(item)}</li>
              ))}
            </ol>
          );
        }
        if (block.type === 'image') {
          return (
            <figure key={idx} style={{ margin: '1.25rem 0' }}>
              <img
                src={block.src}
                alt={block.alt || 'Hình ảnh minh họa'}
                style={{ borderRadius: 'var(--theme-radius-md)', width: '100%', height: 'auto' }}
              />
            </figure>
          );
        }
        return <p key={idx}>{renderInline(block.segments)}</p>;
      })}
    </div>
  );
}
