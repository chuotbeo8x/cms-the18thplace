import { describe, expect, it } from 'vitest';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextIntlClientProvider } from 'next-intl';
import { ToastProvider } from '@/components/admin/ui';
import { BlockInspectorPanel } from '@/components/admin/studio/BlockInspectorPanel';
import { BLOCK_FIELDS, flattenBlockFields } from '@/components/admin/studio/block-fields';
import { FooterInspectorPanel } from '@/components/admin/studio/FooterInspectorPanel';
import { HeaderInspectorPanel } from '@/components/admin/studio/HeaderInspectorPanel';
import { ThemeVersionsPanel } from '@/components/admin/studio/ThemeVersionsPanel';
import { defaultCmsState } from '@/lib/cms-store';
import { designFromSite, MAX_THEME_VERSIONS } from '@/lib/theme-versions';
import { BUILTIN_THEME_PACKAGES } from '@/theme-packages';
import { BLOCK_CATEGORIES, BLOCK_REGISTRY, createBlockInstance, FEATURE_ICON_IDS } from '@/lib/blocks/registry';
import {
  defaultFooterConfig,
  defaultHeaderConfig,
  FOOTER_LAYOUT_IDS,
  HEADER_LAYOUT_IDS,
  HEADER_SURFACE_MODES,
} from '@/lib/chrome-config';
import type { BlockType, ThemeVersion } from '@/lib/types';
import enAdmin from '@/locales/en/admin.json';
import enCommon from '@/locales/en/common.json';
import viAdmin from '@/locales/vi/admin.json';
import viCommon from '@/locales/vi/common.json';

const LOCALES = { vi: viAdmin, en: enAdmin } as const;
const BLOCK_TYPES = Object.keys(BLOCK_REGISTRY) as BlockType[];
/** Chữ kỹ thuật hoặc tiếng Anh không được lộ ra màn hình admin tiếng Việt. */
const BANNED_WORDS = /\b(Hero|CTA|Snapshot|Draft|OKLCH|Header|Footer|Sticky|Overlay|Wordmark)\b/;

function lookup(messages: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>(
    (node, part) => (node && typeof node === 'object' ? (node as Record<string, unknown>)[part] : undefined),
    messages,
  );
}

function hasText(messages: unknown, path: string): boolean {
  const value = lookup(messages, path);
  return typeof value === 'string' && value.trim().length > 0;
}

/** Vẽ ra HTML; thiếu chữ trong file ngôn ngữ thì báo lỗi ngay thay vì in ra tên key. */
function render(node: ReactNode, locale: 'vi' | 'en' = 'vi') {
  const messages = locale === 'vi' ? { common: viCommon, admin: viAdmin } : { common: enCommon, admin: enAdmin };
  return renderToStaticMarkup(
    <NextIntlClientProvider
      locale={locale}
      messages={messages}
      timeZone="Asia/Ho_Chi_Minh"
      onError={(error) => {
        throw error;
      }}
    >
      <ToastProvider>{node}</ToastProvider>
    </NextIntlClientProvider>,
  );
}

const noop = () => {};

describe('Chữ của các loại khối', () => {
  for (const [locale, admin] of Object.entries(LOCALES)) {
    it(`${locale}: mọi loại khối có tên, mô tả và tên từng kiểu`, () => {
      for (const type of BLOCK_TYPES) {
        expect(hasText(admin, `blocks.types.${type}.name`), `${type}.name`).toBe(true);
        expect(hasText(admin, `blocks.types.${type}.description`), `${type}.description`).toBe(true);
        for (const variant of BLOCK_REGISTRY[type].variants) {
          expect(hasText(admin, `blocks.types.${type}.variants.${variant}`), `${type}.variants.${variant}`).toBe(true);
        }
      }
      for (const category of BLOCK_CATEGORIES) {
        expect(hasText(admin, `blocks.categories.${category}`), category).toBe(true);
      }
      for (const icon of FEATURE_ICON_IDS) {
        expect(hasText(admin, `blocks.icons.${icon}`), icon).toBe(true);
      }
    });

    it(`${locale}: mọi ô sửa của khối có nhãn, mục trong danh sách cũng vậy`, () => {
      for (const type of BLOCK_TYPES) {
        for (const spec of flattenBlockFields(BLOCK_FIELDS[type])) {
          if (spec.kind === 'list') {
            for (const item of spec.items) {
              expect(hasText(admin, `blocks.types.${type}.items.${item.key}`), `${type}.items.${item.key}`).toBe(true);
            }
            continue;
          }
          const labelled =
            hasText(admin, `blocks.types.${type}.fields.${spec.key}`) || hasText(admin, `blocks.fields.${spec.key}`);
          expect(labelled, `${type}.${spec.key}`).toBe(true);
        }
      }
    });
  }

  it('tiếng Việt không còn chữ kỹ thuật như Hero, CTA, Draft', () => {
    const offenders: string[] = [];
    const walk = (node: unknown, path: string) => {
      if (typeof node === 'string') {
        if (BANNED_WORDS.test(node)) offenders.push(`${path}: ${node}`);
      } else if (node && typeof node === 'object') {
        for (const [key, value] of Object.entries(node)) walk(value, path ? `${path}.${key}` : key);
      }
    };
    walk({ blocks: viAdmin.blocks, studio: viAdmin.studio }, '');
    expect(offenders).toEqual([]);
  });
});

describe('Cột phải của Studio', () => {
  it('vẽ được bảng sửa nội dung cho cả 16 loại khối, bằng cả hai ngôn ngữ', () => {
    expect(BLOCK_TYPES).toHaveLength(16);
    for (const type of BLOCK_TYPES) {
      const block = createBlockInstance(type, { siteConfig: { brandName: 'Nhà Thử' } });
      for (const locale of ['vi', 'en'] as const) {
        const html = render(
          <BlockInspectorPanel
            block={block}
            locations={[]}
            onUpdateBlock={noop}
            onToggleEnabled={noop}
            onDuplicateBlock={noop}
            onDeleteBlock={noop}
            onResetBlockDefault={noop}
          />,
          locale,
        );
        expect(html, type).toContain('studio-col-right');
        expect(html).not.toMatch(/admin\.(blocks|studio)\./);
      }
    }
  });

  it('chưa chọn khối thì hiện lời nhắc chọn khối', () => {
    const html = render(
      <BlockInspectorPanel
        block={null}
        locations={[]}
        onUpdateBlock={noop}
        onToggleEnabled={noop}
        onDuplicateBlock={noop}
        onDeleteBlock={noop}
        onResetBlockDefault={noop}
      />,
    );
    expect(html).toContain(viAdmin.studio.inspector.emptyTitle);
  });

  it('đầu trang và chân trang vẽ được và dùng lời thường', () => {
    for (const locale of ['vi', 'en'] as const) {
      const header = render(
        <HeaderInspectorPanel
          headerConfig={defaultHeaderConfig({ brandName: 'Nhà Thử' })}
          onChangeHeaderConfig={noop}
          onResetDefault={noop}
        />,
        locale,
      );
      const footer = render(
        <FooterInspectorPanel
          footerConfig={defaultFooterConfig({ brandName: 'Nhà Thử' })}
          onChangeFooterConfig={noop}
          onResetDefault={noop}
        />,
        locale,
      );
      if (locale === 'vi') {
        expect(header).toContain(viAdmin.studio.header.layouts.editorial_3col.name);
        expect(footer).toContain(viAdmin.studio.footer.layouts.multi_column.name);
        expect(header).not.toMatch(BANNED_WORDS);
        expect(footer).not.toMatch(BANNED_WORDS);
      }
    }
  });

  it('mọi kiểu bố cục và màu nền đầu/chân trang có tên trong cả hai ngôn ngữ', () => {
    for (const admin of Object.values(LOCALES)) {
      for (const id of HEADER_LAYOUT_IDS) {
        expect(hasText(admin, `studio.header.layouts.${id}.name`), id).toBe(true);
        expect(hasText(admin, `studio.header.layouts.${id}.description`), id).toBe(true);
      }
      for (const id of FOOTER_LAYOUT_IDS) {
        expect(hasText(admin, `studio.footer.layouts.${id}.name`), id).toBe(true);
        expect(hasText(admin, `studio.footer.layouts.${id}.description`), id).toBe(true);
      }
      for (const mode of HEADER_SURFACE_MODES) {
        expect(hasText(admin, `studio.header.surface.${mode}`), mode).toBe(true);
      }
    }
  });
});

describe('Danh sách giao diện', () => {
  const site = defaultCmsState().siteConfig;
  const design = designFromSite(site);
  function version(id: string, name: string): ThemeVersion {
    return { id, name, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-10T00:00:00.000Z', design };
  }
  const asyncFalse = async () => false;

  function panel(versions: ThemeVersion[], locale: 'vi' | 'en') {
    return render(
      <ThemeVersionsPanel
        versions={versions}
        activeId="main"
        editingId="spring"
        packages={BUILTIN_THEME_PACKAGES}
        siteConfig={site}
        busy={false}
        onEdit={noop}
        onActivate={noop}
        onRename={asyncFalse}
        onDuplicate={noop}
        onExport={noop}
        onDelete={noop}
        onCreate={asyncFalse}
      />,
      locale,
    );
  }

  it('hiện tên, nhãn đang dùng và đang sửa, không lộ tên key', () => {
    for (const locale of ['vi', 'en'] as const) {
      const html = panel([version('main', 'Giao diện chính'), version('spring', 'Mùa xuân')], locale);
      const admin = LOCALES[locale];
      expect(html).toContain('Giao diện chính');
      expect(html).toContain('Mùa xuân');
      expect(html).toContain(admin.studio.versions.active);
      expect(html).toContain(admin.studio.versions.editing);
      expect(html).toContain(admin.studio.versions.use);
      expect(html).not.toMatch(/studio\.versions\./);
      if (locale === 'vi') expect(html).not.toMatch(BANNED_WORDS);
    }
  });

  it('đủ 20 giao diện thì báo đã đủ và khoá nút tạo mới', () => {
    const many = Array.from({ length: MAX_THEME_VERSIONS }, (_, i) => version(i === 0 ? 'main' : `v${i}`, `Bản ${i}`));
    const html = panel(many, 'vi');
    expect(html).toContain(`Đã đủ ${MAX_THEME_VERSIONS} giao diện`);
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>[\s\S]*?Tạo giao diện mới/);
  });
});
