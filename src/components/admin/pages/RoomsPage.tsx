'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { ExternalLink, Lock, RefreshCw } from 'lucide-react';
import {
  Badge,
  Button,
  ButtonLink,
  Field,
  FormGrid,
  FormSection,
  ImageGallery,
  ListDetail,
  MarkdownEditor,
  PageHeader,
  Panel,
  QueryState,
  Switch,
  TextArea,
  TextInput,
  footnoteClass,
  formActionsClass,
  formClass,
  formHeadClass,
  formTitleClass,
  useAdminErrorMessage,
  useToast,
} from '@/components/admin/ui';
import { adminSend } from '@/lib/admin-api';
import { formatCurrency } from '@/lib/format';
import type { MergedSpace, RoomEditorialProfile } from '@/lib/types';
import { EditedBy } from './EditedBy';
import { useAdminWorkspace, useUnsavedChanges } from '../workspace/AdminWorkspace';

interface RoomForm {
  customTitle: string;
  slug: string;
  subtitle: string;
  editorialMarkdown: string;
  highlightsText: string;
  galleryUrls: string[];
  videoUrl: string;
  seoTitle: string;
  seoDescription: string;
  featured: boolean;
  sortOrder: string;
}

const DEFAULT_SORT_ORDER = 100;

function formFromSpace(space: MergedSpace, profileOverride?: RoomEditorialProfile | null): RoomForm {
  const editorial = profileOverride ?? space.editorial;
  return {
    customTitle: editorial?.customTitle ?? '',
    slug: editorial?.slug ?? '',
    subtitle: editorial?.subtitle ?? '',
    editorialMarkdown: editorial?.editorialMarkdown ?? space.description ?? '',
    highlightsText: (editorial?.highlights ?? []).join('\n'),
    galleryUrls: editorial?.galleryUrls ?? space.galleryUrls,
    videoUrl: editorial?.videoUrl ?? '',
    seoTitle: editorial?.seoTitle ?? '',
    seoDescription: editorial?.seoDescription ?? '',
    featured: editorial?.featured ?? false,
    sortOrder: String(editorial?.sortOrder ?? DEFAULT_SORT_ORDER),
  };
}

function splitLines(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

export function RoomsPage() {
  const t = useTranslations('admin.rooms');
  const { data, loading, error, reload, confirmLeave } = useAdminWorkspace();
  const errorMessage = useAdminErrorMessage();
  const spaces = useMemo(() => data?.catalog.spaces ?? [], [data]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = spaces.find((space) => space.id === selectedId) ?? spaces[0] ?? null;

  async function selectRoom(id: string) {
    if (id === selected?.id) return;
    if (await confirmLeave()) setSelectedId(id);
  }

  async function handleReload() {
    if (!(await confirmLeave())) return;
    if (selected && !selectedId) setSelectedId(selected.id);
    await reload();
  }

  const items = spaces.map((space) => ({
    id: space.id,
    title: space.displayName,
    searchText: `${space.displayName} ${space.code}`,
    meta: t('listMeta', {
      price: formatCurrency(space.nightlyRate, space.currency),
      guests: space.capacity,
    }),
    badge: space.hasEditorialProfile ? (
      <Badge tone="success">{t('hasContent')}</Badge>
    ) : (
      <Badge>{t('noContent')}</Badge>
    ),
  }));

  return (
    <>
      <PageHeader
        title={t('title')}
        description={
          <span className="inline-flex items-center gap-2">
            <Lock size={16} aria-hidden="true" />
            {t('lockNotice')}
          </span>
        }
        actions={
          <Button
            variant="secondary"
            loading={loading && Boolean(data)}
            icon={<RefreshCw size={16} aria-hidden="true" />}
            onClick={() => void handleReload()}
          >
            {t('reload')}
          </Button>
        }
      />
      <QueryState
        loading={loading && !data}
        error={!data && error ? errorMessage(error) : null}
        onRetry={() => void reload()}
        empty={spaces.length === 0}
        emptyTitle={t('emptyTitle')}
        emptyDescription={t('emptyDescription')}
        skeletonLines={6}
      >
        <ListDetail
          items={items}
          selectedId={selected?.id ?? null}
          onSelect={(id) => void selectRoom(id)}
          listLabel={t('listLabel')}
        >
          {selected ? (
            <RoomEditor key={selected.id} space={selected} onPinSelection={() => setSelectedId(selected.id)} />
          ) : null}
          {data && data.catalog.archivedProfiles.length > 0 ? (
            <p className={footnoteClass}>{t('archivedNote', { count: data.catalog.archivedProfiles.length })}</p>
          ) : null}
        </ListDetail>
      </QueryState>
    </>
  );
}

function RoomEditor({ space, onPinSelection }: { space: MergedSpace; onPinSelection: () => void }) {
  const t = useTranslations('admin.rooms');
  const tCommon = useTranslations('common');
  const toast = useToast();
  const errorMessage = useAdminErrorMessage();
  const { reload } = useAdminWorkspace();
  const [saved, setSaved] = useState(() => formFromSpace(space));
  const [form, setForm] = useState(saved);
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  useUnsavedChanges('room', dirty);

  const update = <K extends keyof RoomForm>(key: K, value: RoomForm[K]) => setForm((prev) => ({ ...prev, [key]: value }));

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const parsedOrder = Number(form.sortOrder);
      const sortOrder = form.sortOrder.trim() !== '' && Number.isFinite(parsedOrder) ? parsedOrder : DEFAULT_SORT_ORDER;
      const result = await adminSend<{ profile: RoomEditorialProfile }>(
        `/api/admin/rooms/${encodeURIComponent(space.id)}`,
        'PUT',
        {
          customTitle: form.customTitle,
          slug: form.slug,
          subtitle: form.subtitle,
          editorialMarkdown: form.editorialMarkdown,
          highlights: splitLines(form.highlightsText),
          galleryUrls: form.galleryUrls,
          videoUrl: form.videoUrl,
          seoTitle: form.seoTitle,
          seoDescription: form.seoDescription,
          featured: form.featured,
          sortOrder,
        },
      );
      const synced = formFromSpace(space, result.profile);
      setSaved(synced);
      setForm(synced);
      onPinSelection();
      toast.success(t('saved', { name: result.profile.customTitle || space.displayName }));
      await reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel>
      <form className={formClass} onSubmit={handleSubmit}>
        <div className={formHeadClass}>
          <h2 className={formTitleClass}>{space.displayName}</h2>
          <ButtonLink
            href={`/phong/${encodeURIComponent(space.slug)}`}
            target="_blank"
            rel="noopener"
            variant="ghost"
            size="sm"
            icon={<ExternalLink size={16} aria-hidden="true" />}
          >
            {t('viewRoom')}
          </ButtonLink>
        </div>
        {space.editorial?.updatedBy ? <EditedBy by={space.editorial.updatedBy} /> : null}

        <dl className="m-0 grid gap-3 rounded-lg bg-stone-100 p-4 [grid-template-columns:repeat(auto-fit,minmax(10rem,1fr))] [&_dd]:font-semibold [&_dd]:tabular-nums [&_dt]:text-xs [&_dt]:text-stone-500">
          <div>
            <dt>{t('facts.code')}</dt>
            <dd>{space.code}</dd>
          </div>
          <div>
            <dt>{t('facts.price')}</dt>
            <dd>
              {t('facts.priceValue', {
                weekday: formatCurrency(space.nightlyRate, space.currency),
                weekend: formatCurrency(space.weekendRate, space.currency),
              })}
            </dd>
          </div>
          <div>
            <dt>{t('facts.guests')}</dt>
            <dd>{t('facts.guestsValue', { max: space.capacity, included: space.includedGuests })}</dd>
          </div>
          <div>
            <dt>{t('facts.fees')}</dt>
            <dd>
              {t('facts.feesValue', {
                extra: formatCurrency(space.extraGuestFee, space.currency),
                cleaning: formatCurrency(space.cleaningFee, space.currency),
              })}
            </dd>
          </div>
        </dl>

        <FormSection title={t('sections.intro')}>
          <FormGrid>
            <Field label={t('fields.title')} hint={t('fields.titleHint')} optional>
              {(ids) => (
                <TextInput
                  id={ids.id}
                  describedBy={ids.describedBy}
                  placeholder={space.name}
                  value={form.customTitle}
                  onChange={(event) => update('customTitle', event.target.value)}
                />
              )}
            </Field>
            <Field label={t('fields.subtitle')} optional>
              {(ids) => (
                <TextInput
                  id={ids.id}
                  describedBy={ids.describedBy}
                  value={form.subtitle}
                  onChange={(event) => update('subtitle', event.target.value)}
                />
              )}
            </Field>
          </FormGrid>
          <Field label={t('fields.highlights')} hint={t('fields.highlightsHint')} optional>
            {(ids) => (
              <TextArea
                id={ids.id}
                describedBy={ids.describedBy}
                rows={4}
                value={form.highlightsText}
                onChange={(event) => update('highlightsText', event.target.value)}
              />
            )}
          </Field>
          <Field label={t('fields.description')}>
            {(ids) => (
              <MarkdownEditor
                id={ids.id}
                describedBy={ids.describedBy}
                value={form.editorialMarkdown}
                onChange={(value) => update('editorialMarkdown', value)}
              />
            )}
          </Field>
        </FormSection>

        <FormSection title={t('sections.photos')} description={t('sections.photosHint')}>
          <ImageGallery value={form.galleryUrls} onChange={(urls) => update('galleryUrls', urls)} folder="rooms" />
          <Field label={t('fields.video')} hint={t('fields.videoHint')} optional>
            {(ids) => (
              <TextInput
                id={ids.id}
                describedBy={ids.describedBy}
                type="url"
                inputMode="url"
                value={form.videoUrl}
                onChange={(event) => update('videoUrl', event.target.value)}
              />
            )}
          </Field>
        </FormSection>

        <FormSection title={t('sections.listing')}>
          <Switch
            label={t('fields.featured')}
            hint={t('fields.featuredHint')}
            checked={form.featured}
            onCheckedChange={(checked) => update('featured', checked)}
          />
          <Field label={t('fields.sortOrder')} hint={t('fields.sortOrderHint')}>
            {(ids) => (
              <TextInput
                id={ids.id}
                describedBy={ids.describedBy}
                type="number"
                inputMode="numeric"
                value={form.sortOrder}
                onChange={(event) => update('sortOrder', event.target.value)}
              />
            )}
          </Field>
        </FormSection>

        <FormSection title={t('sections.search')} description={t('sections.searchHint')}>
          <FormGrid>
            <Field label={t('fields.slug')} hint={t('fields.slugHint')} optional>
              {(ids) => (
                <TextInput
                  id={ids.id}
                  describedBy={ids.describedBy}
                  placeholder={space.slug}
                  value={form.slug}
                  onChange={(event) => update('slug', event.target.value)}
                />
              )}
            </Field>
            <Field label={t('fields.seoTitle')} optional>
              {(ids) => (
                <TextInput
                  id={ids.id}
                  describedBy={ids.describedBy}
                  value={form.seoTitle}
                  onChange={(event) => update('seoTitle', event.target.value)}
                />
              )}
            </Field>
          </FormGrid>
          <Field label={t('fields.seoDescription')} optional>
            {(ids) => (
              <TextArea
                id={ids.id}
                describedBy={ids.describedBy}
                rows={3}
                value={form.seoDescription}
                onChange={(event) => update('seoDescription', event.target.value)}
              />
            )}
          </Field>
        </FormSection>

        <div className={formActionsClass}>
          <Button type="submit" variant="primary" loading={saving} disabled={!dirty}>
            {tCommon('actions.save')}
          </Button>
          {dirty ? (
            <Button variant="ghost" onClick={() => setForm(saved)} disabled={saving}>
              {t('discard')}
            </Button>
          ) : null}
        </div>
      </form>
    </Panel>
  );
}

