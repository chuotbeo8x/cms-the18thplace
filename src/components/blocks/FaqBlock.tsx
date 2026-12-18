import { SectionHeading, StudioEmptyNote } from '@/components/SiteSection';
import { blockFrame } from '@/components/site-ui';
import { FaqAccordionClient, type FaqItem } from './FaqAccordionClient';
import { arrProp, strProp, type BlockRenderProps } from './types';

export function FaqBlock({ block, theme, isStudioPreview }: BlockRenderProps) {
  const { props, variant } = block;
  const frame = blockFrame(block, theme);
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
      <section className={frame.section}>
        <div className={frame.container}>
          <SectionHeading title={title} />
          <StudioEmptyNote>Chưa có câu hỏi FAQ nào — thêm câu hỏi ở bảng Thuộc tính bên phải.</StudioEmptyNote>
        </div>
      </section>
    );
  }

  return (
    <section className={frame.section}>
      <div className={frame.container}>
        <SectionHeading title={title} subtitle={subtitle} />

        <FaqAccordionClient
          items={items}
          variant={variant === 'two_column' ? 'two_column' : 'accordion'}
        />
      </div>
    </section>
  );
}
