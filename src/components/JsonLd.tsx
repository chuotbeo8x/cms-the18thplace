import { serializeJsonLd } from '@/lib/seo';

/** Dữ liệu có cấu trúc cho Google (schema.org). Dựng dữ liệu bằng các hàm build*JsonLd trong src/lib/seo.ts. */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      // Nội dung đã thay dấu < trong serializeJsonLd nên không đóng được thẻ script.
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
