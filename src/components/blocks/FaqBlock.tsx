import { FaqAccordionClient, type FaqItem } from './FaqAccordionClient';
import { arrProp, strProp, type BlockRenderProps } from './types';

export function FaqBlock({ block, isStudioPreview }: BlockRenderProps) {
  const { props, variant } = block;
  const title = strProp(props, 'title', 'Câu hỏi thường gặp');
  const subtitle = strProp(props, 'subtitle');
  const items = arrProp<FaqItem>(props, 'items')
    .filter((item) => item && typeof item.question === 'string' && item.question.trim().length > 0)
    .map((item, idx) => ({
      id: item.id || `faq_${idx}`,
      question: item.question.trim(),
      answer: typeof item.answer === 'string' ? item.answer.trim() : '',
    }));

  if (items.length === 0) {
    if (!isStudioPreview) return null;
    return (
      <section className="section-block">
        <div className="container">
          <h2 className="editorial-section-heading">{title}</h2>
          <div className="blk-empty-studio-note" style={{ marginTop: '0.75rem' }}>
            Chưa có câu hỏi FAQ nào — thêm câu hỏi ở bảng Thuộc tính bên phải.
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="section-block">
      <div className="container">
        {(title || subtitle) && (
          <div className="section-header">
            <div>
              {title && <h2 className="editorial-section-heading">{title}</h2>}
              {subtitle && <p className="section-subtitle">{subtitle}</p>}
            </div>
          </div>
        )}

        <FaqAccordionClient
          items={items}
          variant={variant === 'two_column' ? 'two_column' : 'accordion'}
        />
      </div>
    </section>
  );
}
