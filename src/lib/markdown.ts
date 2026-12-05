import { sanitizeUrl } from './format';

export type InlineSegment =
  | { type: 'text'; text: string }
  | { type: 'strong'; text: string }
  | { type: 'em'; text: string }
  | { type: 'link'; text: string; href: string };

export type MarkdownBlock =
  | { type: 'h2'; segments: InlineSegment[] }
  | { type: 'h3'; segments: InlineSegment[] }
  | { type: 'p'; segments: InlineSegment[] }
  | { type: 'blockquote'; segments: InlineSegment[] }
  | { type: 'ul'; items: InlineSegment[][] }
  | { type: 'ol'; items: InlineSegment[][] }
  | { type: 'image'; alt: string; src: string };

export function parseInlineSegments(line: string): InlineSegment[] {
  const segments: InlineSegment[] = [];
  const tokenRe = /\*\*([^*]+)\*\*|\*([^*]+)\*|\[([^\]]+)\]\(([^)]+)\)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRe.exec(line)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', text: line.slice(lastIndex, match.index) });
    }
    if (match[1] !== undefined) {
      segments.push({ type: 'strong', text: match[1] });
    } else if (match[2] !== undefined) {
      segments.push({ type: 'em', text: match[2] });
    } else if (match[3] !== undefined && match[4] !== undefined) {
      const safeHref = sanitizeUrl(match[4]);
      if (safeHref) {
        segments.push({ type: 'link', text: match[3], href: safeHref });
      } else {
        segments.push({ type: 'text', text: match[3] });
      }
    }
    lastIndex = tokenRe.lastIndex;
  }

  if (lastIndex < line.length) {
    segments.push({ type: 'text', text: line.slice(lastIndex) });
  }
  return segments.length > 0 ? segments : [{ type: 'text', text: line }];
}

export function parseSafeMarkdown(markdown: string): MarkdownBlock[] {
  const lines = (markdown || '').replace(/\r\n?/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i].trim();
    if (!raw) {
      i++;
      continue;
    }

    const imageMatch = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(raw);
    if (imageMatch) {
      const safeSrc = sanitizeUrl(imageMatch[2]);
      if (safeSrc) {
        blocks.push({ type: 'image', alt: imageMatch[1].trim(), src: safeSrc });
      }
      i++;
      continue;
    }

    if (raw.startsWith('### ')) {
      blocks.push({ type: 'h3', segments: parseInlineSegments(raw.slice(4).trim()) });
      i++;
      continue;
    }

    if (raw.startsWith('## ') || raw.startsWith('# ')) {
      const text = raw.startsWith('## ') ? raw.slice(3).trim() : raw.slice(2).trim();
      blocks.push({ type: 'h2', segments: parseInlineSegments(text) });
      i++;
      continue;
    }

    if (raw.startsWith('> ')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        quoteLines.push(lines[i].trim().slice(2).trim());
        i++;
      }
      blocks.push({ type: 'blockquote', segments: parseInlineSegments(quoteLines.join(' ')) });
      continue;
    }

    if (/^[-*]\s+/.test(raw)) {
      const items: InlineSegment[][] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(parseInlineSegments(lines[i].trim().replace(/^[-*]\s+/, '')));
        i++;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    if (/^\d+\.\s+/.test(raw)) {
      const items: InlineSegment[][] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(parseInlineSegments(lines[i].trim().replace(/^\d+\.\s+/, '')));
        i++;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trim().startsWith('#') &&
      !lines[i].trim().startsWith('> ') &&
      !/^[-*]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !/^!\[([^\]]*)\]\(([^)]+)\)$/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }
    if (paraLines.length > 0) {
      blocks.push({ type: 'p', segments: parseInlineSegments(paraLines.join(' ')) });
    }
  }

  return blocks;
}
