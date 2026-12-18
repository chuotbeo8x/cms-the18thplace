'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Copy, Eye, EyeOff, Lock, RotateCcw, SlidersHorizontal, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  ChoiceGroup,
  EmptyState,
  Field,
  ImageInput,
  MarkdownEditor,
  Select,
  Switch,
  TextArea,
  TextInput,
  rangeClass,
  type SelectOption,
} from '@/components/admin/ui';
import { BLOCK_REGISTRY, FEATURE_ICON_IDS } from '@/lib/blocks/registry';
import { sanitizeMapEmbedUrl, sanitizeVideoEmbedUrl } from '@/lib/blocks/schema';
import type { BlockPadding, BlockStyleTokens, BlockTone, BlockWidth, MergedLocation, PageBlock } from '@/lib/types';
import { BLOCK_FIELDS, type BlockFieldSpec, type BlockItemFieldSpec } from './block-fields';
import { LinkCheck } from './chrome-fields';
import { StudioColumn, studioStackClass } from './studio-ui';
import { InspectorShell } from './InspectorShell';
import { SortableNestedList } from './SortableNestedList';

interface BlockInspectorPanelProps {
  block: PageBlock | null;
  locations: MergedLocation[];
  onUpdateBlock: (instanceId: string, updater: (prev: PageBlock) => PageBlock) => void;
  onToggleEnabled: (instanceId: string) => void;
  onDuplicateBlock: (instanceId: string) => void;
  onDeleteBlock: (instanceId: string) => void;
  onResetBlockDefault: (instanceId: string) => void;
}

type InspectorTab = 'content' | 'style';
type ListItem = Record<string, unknown> & { id: string };

const BLOCK_TONES: BlockTone[] = ['inherit', 'surface_alt', 'accent_dark'];
const PADDINGS: BlockPadding[] = ['none', 'sm', 'md', 'lg'];
const WIDTHS: BlockWidth[] = ['narrow', 'normal', 'wide', 'full'];
const RATINGS = [5, 4, 3, 2, 1];

function getStr(props: Record<string, unknown>, key: string): string {
  return typeof props[key] === 'string' ? (props[key] as string) : '';
}

function getNum(props: Record<string, unknown>, key: string, fallback: number): number {
  const n = Number(props[key]);
  return props[key] !== undefined && props[key] !== '' && Number.isFinite(n) ? n : fallback;
}

function getBool(props: Record<string, unknown>, key: string, fallback: boolean): boolean {
  return typeof props[key] === 'boolean' ? (props[key] as boolean) : fallback;
}

function getItems(props: Record<string, unknown>, key: string): ListItem[] {
  return Array.isArray(props[key]) ? (props[key] as ListItem[]) : [];
}

function clamp(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

/**
 * Chữ của các khối nằm ở admin.blocks; khoá ghép theo loại khối nên đọc qua hàm này
 * (mỗi khoá đều có trong file ngôn ngữ, đã kiểm tra bằng test blockInspector).
 */
function useBlockText() {
  const t = useTranslations('admin.blocks');
  const text = (key: string, values?: Record<string, string | number>) =>
    t(key as never, values as never) as string;
  const has = (key: string) => t.has(key as never);
  return { text, has };
}

export function BlockInspectorPanel({
  block,
  locations,
  onUpdateBlock,
  onToggleEnabled,
  onDuplicateBlock,
  onDeleteBlock,
  onResetBlockDefault,
}: BlockInspectorPanelProps) {
  const t = useTranslations('admin.studio.inspector');
  const tAction = useTranslations('admin.studio.actions');
  const tTone = useTranslations('admin.studio.blockTone');
  const { text, has } = useBlockText();
  const [tab, setTab] = useState<InspectorTab>('content');

  if (!block) {
    return (
      <StudioColumn side="right" ariaLabel={t('aria')}>
        <div className="flex flex-col items-center gap-2 pt-6 text-stone-400">
          <SlidersHorizontal size={24} aria-hidden="true" />
          <EmptyState title={t('emptyTitle')} description={t('emptyText')} />
        </div>
      </StudioColumn>
    );
  }

  const current = block;
  const meta = BLOCK_REGISTRY[current.type];
  const props = current.props;
  const style: BlockStyleTokens = current.style ?? {};
  const blockName = text(`types.${current.type}.name`);

  function setProp(key: string, value: unknown) {
    onUpdateBlock(current.instanceId, (prev) => ({ ...prev, props: { ...prev.props, [key]: value } }));
  }

  function setStyleField<K extends keyof BlockStyleTokens>(key: K, value: BlockStyleTokens[K] | undefined) {
    onUpdateBlock(current.instanceId, (prev) => {
      const nextStyle: BlockStyleTokens = { ...(prev.style ?? {}) };
      if (value === undefined) delete nextStyle[key];
      else nextStyle[key] = value;
      return { ...prev, style: Object.keys(nextStyle).length > 0 ? nextStyle : undefined };
    });
  }

  function fieldLabel(key: string): string {
    const own = `types.${current.type}.fields.${key}`;
    return has(own) ? text(own) : text(`fields.${key}`);
  }

  function fieldHint(spec: BlockFieldSpec): string | undefined {
    const own = `types.${current.type}.hints.${spec.key}`;
    if (has(own)) return text(own);
    return spec.hint ? text(`hints.${spec.hint}`) : undefined;
  }

  function locationOptions(empty: 'allLocations' | 'firstLocation'): SelectOption[] {
    return [
      { value: '', label: text(`options.${empty}`) },
      ...locations.map((loc) => ({ value: loc.code.toUpperCase(), label: `${loc.name} (${loc.code.toUpperCase()})` })),
    ];
  }

  function renderField(spec: BlockFieldSpec) {
    if (spec.showIf && !spec.showIf(props)) return null;
    // Cặp ô và danh sách không có nhãn riêng: nhãn nằm ở từng ô bên trong.
    if (spec.kind === 'pair') {
      return (
        <div key={spec.key} className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(7rem,1fr))]">
          {spec.fields.map((inner) => renderField(inner))}
        </div>
      );
    }
    if (spec.kind === 'list') return renderList(spec);
    const label = fieldLabel(spec.key);
    const hint = fieldHint(spec);

    switch (spec.kind) {
      case 'text':
        return (
          <Field key={spec.key} label={label} hint={hint}>
            {(ids) => (
              <TextInput
                id={ids.id}
                describedBy={ids.describedBy}
                value={getStr(props, spec.key)}
                placeholder={spec.placeholder}
                onChange={(e) => setProp(spec.key, spec.upperCase ? e.target.value.toUpperCase() : e.target.value)}
              />
            )}
          </Field>
        );
      case 'textarea':
        return (
          <Field key={spec.key} label={label} hint={hint}>
            {(ids) => (
              <TextArea
                id={ids.id}
                describedBy={ids.describedBy}
                rows={spec.rows ?? 2}
                value={getStr(props, spec.key)}
                onChange={(e) => setProp(spec.key, e.target.value)}
              />
            )}
          </Field>
        );
      case 'markdown':
        return (
          <Field key={spec.key} label={label} hint={hint}>
            {(ids) => (
              <MarkdownEditor
                id={ids.id}
                describedBy={ids.describedBy}
                minRows={6}
                value={getStr(props, spec.key)}
                onChange={(value) => setProp(spec.key, value)}
              />
            )}
          </Field>
        );
      case 'image':
        return (
          <Field key={spec.key} label={label} hint={hint}>
            {(ids) => (
              <ImageInput
                id={ids.id}
                describedBy={ids.describedBy}
                folder="blocks"
                value={getStr(props, spec.key)}
                onChange={(url) => setProp(spec.key, url)}
              />
            )}
          </Field>
        );
      case 'date':
        return (
          <Field key={spec.key} label={label} hint={hint}>
            {(ids) => (
              <TextInput
                id={ids.id}
                describedBy={ids.describedBy}
                type="date"
                value={getStr(props, spec.key).slice(0, 10)}
                onChange={(e) => setProp(spec.key, e.target.value)}
              />
            )}
          </Field>
        );
      case 'number':
        return (
          <Field key={spec.key} label={label} hint={hint}>
            {(ids) => (
              <TextInput
                id={ids.id}
                describedBy={ids.describedBy}
                type="number"
                inputMode="numeric"
                min={spec.min}
                max={spec.max}
                value={getNum(props, spec.key, spec.fallback)}
                onChange={(e) => setProp(spec.key, clamp(Number(e.target.value), spec.min, spec.max, spec.fallback))}
              />
            )}
          </Field>
        );
      case 'range': {
        const value = getNum(props, spec.key, spec.fallback);
        return (
          <Field key={spec.key} label={`${label}: ${value}${spec.unit}`} hint={hint}>
            {(ids) => (
              <input
                id={ids.id}
                aria-describedby={ids.describedBy}
                className={rangeClass}
                type="range"
                min={spec.min}
                max={spec.max}
                step={spec.step ?? 1}
                value={value}
                onChange={(e) => setProp(spec.key, Number(e.target.value))}
              />
            )}
          </Field>
        );
      }
      case 'columns':
        return (
          <Field key={spec.key} label={label} hint={hint}>
            {(ids) => (
              <Select
                id={ids.id}
                describedBy={ids.describedBy}
                value={String(getNum(props, spec.key, spec.fallback))}
                options={spec.options.map((count) => ({ value: String(count), label: text('options.columns', { count }) }))}
                onChange={(e) => setProp(spec.key, Number(e.target.value))}
              />
            )}
          </Field>
        );
      case 'align':
        return (
          <ChoiceGroup
            key={spec.key}
            label={label}
            hint={hint}
            value={getStr(props, spec.key) === 'center' ? 'center' : 'left'}
            options={[
              { value: 'left', label: text('options.alignLeft') },
              { value: 'center', label: text('options.alignCenter') },
            ]}
            onValueChange={(value) => setProp(spec.key, value)}
          />
        );
      case 'switch': {
        const disabled = Boolean(spec.onlyVariant) && current.variant !== spec.onlyVariant;
        return (
          <Switch
            key={spec.key}
            label={label}
            hint={hint}
            checked={getBool(props, spec.key, spec.fallback)}
            disabled={disabled}
            onCheckedChange={(checked) => setProp(spec.key, checked)}
          />
        );
      }
      case 'location':
        return (
          <Field key={spec.key} label={label} hint={hint}>
            {(ids) => (
              <Select
                id={ids.id}
                describedBy={ids.describedBy}
                value={getStr(props, spec.key)}
                options={locationOptions(spec.empty)}
                onChange={(e) => setProp(spec.key, e.target.value)}
              />
            )}
          </Field>
        );
      case 'mapUrl': {
        const raw = getStr(props, spec.key);
        const rejected = Boolean(raw.trim()) && sanitizeMapEmbedUrl(raw) === '';
        const ok = !rejected && Boolean(sanitizeMapEmbedUrl(raw));
        return (
          <Field key={spec.key} label={label} hint={hint}>
            {(ids) => (
              <>
                <TextInput
                  id={ids.id}
                  describedBy={ids.describedBy}
                  inputMode="url"
                  value={raw}
                  onChange={(e) => setProp(spec.key, e.target.value)}
                />
                <LinkCheck state={rejected ? 'bad' : ok ? 'ok' : 'none'} bad={text('check.mapBad')} good={text('check.mapOk')} />
              </>
            )}
          </Field>
        );
      }
      case 'videoUrl': {
        const raw = getStr(props, spec.key);
        const safe = sanitizeVideoEmbedUrl(raw);
        const state = raw.trim() ? (safe ? 'ok' : 'bad') : 'none';
        return (
          <Field key={spec.key} label={label} hint={hint}>
            {(ids) => (
              <>
                <TextInput
                  id={ids.id}
                  describedBy={ids.describedBy}
                  inputMode="url"
                  value={raw}
                  onChange={(e) => setProp(spec.key, e.target.value)}
                />
                <LinkCheck state={state} bad={text('check.videoBad')} good={text('check.videoOk')} />
              </>
            )}
          </Field>
        );
      }
    }
  }

  function renderList(spec: Extract<BlockFieldSpec, { kind: 'list' }>) {
    const items = getItems(props, spec.key);
    const setItems = (next: ListItem[]) => setProp(spec.key, next);
    const updateItem = (index: number, key: string, value: unknown) => {
      const copy = [...items];
      copy[index] = { ...copy[index], [key]: value };
      setItems(copy);
    };
    const itemText = (key: string) => text(`types.${current.type}.items.${key}`);

    function renderItemField(field: BlockItemFieldSpec, item: ListItem, index: number) {
      const label = itemText(field.key);
      const value = typeof item[field.key] === 'string' ? (item[field.key] as string) : '';
      switch (field.kind) {
        case 'image':
          return (
            <Field key={field.key} label={label}>
              {(ids) => (
                <ImageInput
                  id={ids.id}
                  describedBy={ids.describedBy}
                  folder="blocks"
                  value={value}
                  onChange={(url) => updateItem(index, field.key, url)}
                />
              )}
            </Field>
          );
        case 'icon':
          return (
            <Field key={field.key} label={label}>
              {(ids) => (
                <Select
                  id={ids.id}
                  value={value || 'sparkles'}
                  options={FEATURE_ICON_IDS.map((icon) => ({ value: icon, label: text(`icons.${icon}`) }))}
                  onChange={(e) => updateItem(index, field.key, e.target.value)}
                />
              )}
            </Field>
          );
        case 'rating':
          return (
            <Field key={field.key} label={label}>
              {(ids) => (
                <Select
                  id={ids.id}
                  value={String(Number(item[field.key]) || 5)}
                  options={RATINGS.map((count) => ({ value: String(count), label: text('options.stars', { count }) }))}
                  onChange={(e) => updateItem(index, field.key, Number(e.target.value))}
                />
              )}
            </Field>
          );
        case 'textarea':
          return (
            <Field key={field.key} label={label}>
              {(ids) => (
                <TextArea
                  id={ids.id}
                  rows={field.rows ?? 2}
                  value={value}
                  onChange={(e) => updateItem(index, field.key, e.target.value)}
                />
              )}
            </Field>
          );
        case 'text':
          return (
            <Field key={field.key} label={label} hint={field.hint ? itemText(`${field.key}Hint`) : undefined}>
              {(ids) => (
                <TextInput
                  id={ids.id}
                  describedBy={ids.describedBy}
                  value={value}
                  onChange={(e) =>
                    updateItem(index, field.key, field.upperCase ? e.target.value.toUpperCase() : e.target.value)
                  }
                />
              )}
            </Field>
          );
      }
    }

    return (
      <SortableNestedList<ListItem>
        key={spec.key}
        listKey={`${spec.idPrefix}-${current.instanceId}`}
        items={items}
        addLabel={itemText('add')}
        onAdd={() =>
          setItems([
            ...items,
            {
              id: `${spec.idPrefix}_${Date.now().toString(36)}`,
              ...spec.newItem({ firstLocationCode: locations[0]?.code.toUpperCase() ?? '' }),
            },
          ])
        }
        onReorder={setItems}
        onDelete={(index) => setItems(items.filter((_, i) => i !== index))}
        renderFields={(item, index) => (
          <div className={studioStackClass}>{spec.items.map((field) => renderItemField(field, item, index))}</div>
        )}
      />
    );
  }

  const fields = BLOCK_FIELDS[current.type];

  return (
    <InspectorShell<InspectorTab>
      ariaLabel={t('aria')}
      title={blockName}
      description={text(`types.${current.type}.description`)}
      badge={meta.isLomBound ? <Badge tone="primary">{t('lomBadge')}</Badge> : null}
      actions={
        <>
          <Button
            size="sm"
            variant="ghost"
            iconOnly
            icon={current.enabled ? <Eye size={16} aria-hidden="true" /> : <EyeOff size={16} aria-hidden="true" />}
            onClick={() => onToggleEnabled(current.instanceId)}
          >
            {current.enabled ? tAction('hide') : tAction('show')}
          </Button>
          {meta.allowMultiple ? (
            <Button
              size="sm"
              variant="ghost"
              iconOnly
              icon={<Copy size={16} aria-hidden="true" />}
              onClick={() => onDuplicateBlock(current.instanceId)}
            >
              {tAction('duplicate')}
            </Button>
          ) : null}
          <Button
            size="sm"
            variant="ghost"
            iconOnly
            icon={<Trash2 size={16} aria-hidden="true" />}
            onClick={() => onDeleteBlock(current.instanceId)}
          >
            {tAction('remove')}
          </Button>
        </>
      }
      tabs={[
        { key: 'content', label: t('tabContent') },
        { key: 'style', label: t('tabStyle') },
      ]}
      activeTab={tab}
      onTabChange={setTab}
    >
      {tab === 'content' ? (
        <>
          {meta.isLomBound ? (
            <p className="flex items-start gap-2 rounded-lg bg-stone-100 p-3 text-xs text-stone-600 [&>svg]:mt-px [&>svg]:flex-none">
              <Lock size={16} aria-hidden="true" />
              <span>{t('lomNote')}</span>
            </p>
          ) : null}
          {fields.map((spec) => renderField(spec))}
        </>
      ) : (
        <>
          <ChoiceGroup
            label={t('variant')}
            layout="stack"
            value={current.variant}
            options={meta.variants.map((id) => ({ value: id, label: text(`types.${current.type}.variants.${id}`) }))}
            onValueChange={(variant) => onUpdateBlock(current.instanceId, (prev) => ({ ...prev, variant }))}
          />

          <ChoiceGroup
            label={tTone('label')}
            hint={tTone('hint')}
            value={style.tone ?? 'inherit'}
            options={BLOCK_TONES.map((value) => ({ value, label: tTone(value) }))}
            onValueChange={(tone) => setStyleField('tone', tone === 'inherit' ? undefined : tone)}
          />

          <Field label={t('paddingY.label')}>
            {(ids) => (
              <Select
                id={ids.id}
                value={style.paddingY ?? ''}
                options={[
                  { value: '', label: t('paddingY.default') },
                  ...PADDINGS.map((value) => ({ value, label: t(`paddingY.${value}`) })),
                ]}
                onChange={(e) => setStyleField('paddingY', e.target.value ? (e.target.value as BlockPadding) : undefined)}
              />
            )}
          </Field>

          <Field label={t('width.label')}>
            {(ids) => (
              <Select
                id={ids.id}
                value={style.containerWidth ?? ''}
                options={[
                  { value: '', label: t('width.default') },
                  ...WIDTHS.map((value) => ({ value, label: t(`width.${value}`) })),
                ]}
                onChange={(e) =>
                  setStyleField('containerWidth', e.target.value ? (e.target.value as BlockWidth) : undefined)
                }
              />
            )}
          </Field>

          <div className="border-t border-stone-200 pt-3">
            <Button
              size="sm"
              icon={<RotateCcw size={16} aria-hidden="true" />}
              onClick={() => onResetBlockDefault(current.instanceId)}
            >
              {t('reset')}
            </Button>
          </div>
        </>
      )}
    </InspectorShell>
  );
}
