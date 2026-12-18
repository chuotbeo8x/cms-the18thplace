'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { ExternalLink, Plus, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  ButtonLink,
  Callout,
  ConfirmDialog,
  EmptyState,
  Field,
  FormGrid,
  FormSection,
  ImageInput,
  ListDetail,
  MarkdownEditor,
  PageHeader,
  Panel,
  QueryState,
  Select,
  TextArea,
  TextInput,
  cx,
  formActionsClass,
  formClass,
  formHeadClass,
  formTitleClass,
  hintClass,
  labelClass,
  useAdminErrorMessage,
  useToast,
} from '@/components/admin/ui';
import { adminSend } from '@/lib/admin-api';
import { can, canDeletePost, decidePostWrite } from '@/lib/admin-roles';
import { EditedBy } from './EditedBy';
import type { CmsPost, MergedSpace } from '@/lib/types';
import { useAdminWorkspace, useUnsavedChanges } from '../workspace/AdminWorkspace';

const NEW_POST_ID = '__new__';

type PostStatus = CmsPost['status'];

interface PostForm {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  category: string;
  coverImageUrl: string;
  bodyMarkdown: string;
  status: PostStatus;
  locationCode: string;
  attachedSpaceIds: string[];
  seoTitle: string;
  seoDescription: string;
}

function blankForm(): PostForm {
  return {
    id: '',
    title: '',
    slug: '',
    excerpt: '',
    category: '',
    coverImageUrl: '',
    bodyMarkdown: '',
    status: 'draft',
    locationCode: '',
    attachedSpaceIds: [],
    seoTitle: '',
    seoDescription: '',
  };
}

function formFromPost(post: CmsPost): PostForm {
  return {
    id: post.id,
    title: post.title,
    slug: post.slug,
    excerpt: post.excerpt,
    category: post.category,
    coverImageUrl: post.coverImageUrl,
    bodyMarkdown: post.bodyMarkdown,
    status: post.status,
    locationCode: post.locationCode,
    attachedSpaceIds: post.attachedSpaceIds,
    seoTitle: post.seoTitle,
    seoDescription: post.seoDescription,
  };
}

export function PostsPage() {
  const t = useTranslations('admin.posts');
  const { viewer, data, loading, error, reload, confirmLeave } = useAdminWorkspace();
  const errorMessage = useAdminErrorMessage();
  const canPublish = can(viewer.role, 'posts.publish');
  // Người đăng bài thấy bài nháp (chờ đăng) lên đầu danh sách.
  const posts = useMemo(() => {
    const list = data?.catalog.posts ?? [];
    return canPublish ? [...list].sort((a, b) => Number(a.status === 'published') - Number(b.status === 'published')) : list;
  }, [data, canPublish]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const currentId = selectedId ?? posts[0]?.id ?? NEW_POST_ID;
  const selected = posts.find((post) => post.id === currentId) ?? null;

  async function select(id: string) {
    if (id === currentId) return;
    if (await confirmLeave()) setSelectedId(id);
  }

  const items = posts.map((post) => ({
    id: post.id,
    title: post.title,
    searchText: `${post.title} ${post.category}`,
    meta: post.category || undefined,
    badge:
      post.status === 'published' ? (
        <Badge tone="success">{t('status.published')}</Badge>
      ) : canPublish ? (
        <Badge tone="warning">{t('status.awaiting')}</Badge>
      ) : (
        <Badge>{t('status.draft')}</Badge>
      ),
  }));

  const newButton = (
    <Button variant="primary" icon={<Plus size={16} aria-hidden="true" />} onClick={() => void select(NEW_POST_ID)}>
      {t('new')}
    </Button>
  );

  return (
    <>
      <PageHeader title={t('title')} description={t('description')} />
      <QueryState
        loading={loading && !data}
        error={!data && error ? errorMessage(error) : null}
        onRetry={() => void reload()}
        skeletonLines={6}
      >
        <ListDetail
          items={items}
          selectedId={currentId}
          onSelect={(id) => void select(id)}
          listLabel={t('listLabel')}
          listActions={newButton}
          emptyList={<EmptyState title={t('emptyTitle')} description={t('emptyDescription')} />}
        >
          <PostEditor
            key={currentId}
            post={selected}
            spaces={data?.catalog.spaces ?? []}
            locations={data?.catalog.locations.map((loc) => ({ value: loc.code, label: loc.name })) ?? []}
            onSaved={(id) => setSelectedId(id)}
            onDeleted={() => setSelectedId(null)}
          />
        </ListDetail>
      </QueryState>
    </>
  );
}

interface PostEditorProps {
  post: CmsPost | null;
  spaces: MergedSpace[];
  locations: { value: string; label: string }[];
  onSaved: (id: string) => void;
  onDeleted: () => void;
}

function PostEditor({ post, spaces, locations, onSaved, onDeleted }: PostEditorProps) {
  const t = useTranslations('admin.posts');
  const tCommon = useTranslations('common');
  const toast = useToast();
  const errorMessage = useAdminErrorMessage();
  const { viewer, reload } = useAdminWorkspace();
  const canPublish = can(viewer.role, 'posts.publish');
  // Người viết bài không sửa được bài đã đăng hay bài của người khác.
  const readOnly = Boolean(post) && decidePostWrite(viewer, post, 'draft') !== 'ok';
  const canDelete = !post || canDeletePost(viewer, post);
  const [saved, setSaved] = useState(() => (post ? formFromPost(post) : blankForm()));
  const [form, setForm] = useState(saved);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  useUnsavedChanges('post', dirty && !readOnly);

  const update = <K extends keyof PostForm>(key: K, value: PostForm[K]) => setForm((prev) => ({ ...prev, [key]: value }));
  const titleMissing = !form.title.trim();
  const bodyMissing = !form.bodyMarkdown.trim();

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (readOnly) return;
    if (titleMissing || bodyMissing) {
      setShowErrors(true);
      return;
    }
    setSaving(true);
    try {
      const isNew = !form.id;
      const result = await adminSend<{ post: CmsPost }>(
        isNew ? '/api/admin/posts' : `/api/admin/posts/${encodeURIComponent(form.id)}`,
        isNew ? 'POST' : 'PUT',
        form,
      );
      const next = formFromPost(result.post);
      setSaved(next);
      setForm(next);
      toast.success(t('saved'));
      await reload();
      onSaved(result.post.id);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!canDelete) return;
    setDeleting(true);
    try {
      await adminSend(`/api/admin/posts/${encodeURIComponent(form.id)}`, 'DELETE');
      setConfirmDelete(false);
      setSaved(form);
      toast.success(t('deleted'));
      await reload();
      onDeleted();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setDeleting(false);
    }
  }

  const statusOptions = [
    { value: 'draft', label: t('status.draft') },
    { value: 'published', label: t('status.published') },
  ];

  return (
    <Panel>
      <form className={formClass} onSubmit={handleSubmit} noValidate>
        <div className={formHeadClass}>
          <h2 className={formTitleClass}>{form.id ? t('editTitle') : t('newTitle')}</h2>
          {post && post.status === 'published' ? (
            <ButtonLink
              href={`/bai-viet/${encodeURIComponent(post.slug)}`}
              target="_blank"
              rel="noopener"
              variant="ghost"
              size="sm"
              icon={<ExternalLink size={16} aria-hidden="true" />}
            >
              {t('viewPost')}
            </ButtonLink>
          ) : null}
        </div>
        {post?.updatedBy ? (
          <EditedBy by={post.updatedBy} />
        ) : null}
        {readOnly ? <Callout tone="info" title={t('writer.readOnly')} /> : null}

        <FormSection title={t('sections.content')}>
          <Field label={t('fields.title')} error={showErrors && titleMissing ? t('errors.titleRequired') : undefined}>
            {(ids) => (
              <TextInput
                id={ids.id}
                describedBy={ids.describedBy}
                invalid={ids.invalid}
                disabled={readOnly}
                value={form.title}
                onChange={(event) => update('title', event.target.value)}
              />
            )}
          </Field>
          <Field label={t('fields.excerpt')} hint={t('fields.excerptHint')} optional>
            {(ids) => (
              <TextArea
                id={ids.id}
                describedBy={ids.describedBy}
                rows={3}
                disabled={readOnly}
                value={form.excerpt}
                onChange={(event) => update('excerpt', event.target.value)}
              />
            )}
          </Field>
          <Field label={t('fields.cover')} optional>
            {(ids) => (
              <ImageInput
                id={ids.id}
                describedBy={ids.describedBy}
                disabled={readOnly}
                value={form.coverImageUrl}
                onChange={(url) => update('coverImageUrl', url)}
                folder="posts"
              />
            )}
          </Field>
          <Field label={t('fields.body')} error={showErrors && bodyMissing ? t('errors.bodyRequired') : undefined}>
            {(ids) => (
              <MarkdownEditor
                id={ids.id}
                describedBy={ids.describedBy}
                invalid={ids.invalid}
                disabled={readOnly}
                value={form.bodyMarkdown}
                onChange={(value) => update('bodyMarkdown', value)}
                minRows={14}
              />
            )}
          </Field>
        </FormSection>

        <FormSection title={t('sections.publishing')}>
          <FormGrid>
            {canPublish ? (
              <Field label={t('fields.status')} hint={t('fields.statusHint')}>
                {(ids) => (
                  <Select
                    id={ids.id}
                    describedBy={ids.describedBy}
                    disabled={readOnly}
                    options={statusOptions}
                    value={form.status}
                    onChange={(event) => update('status', event.target.value === 'published' ? 'published' : 'draft')}
                  />
                )}
              </Field>
            ) : (
              <Callout tone="info" title={t('writer.draftOnly')} />
            )}
            <Field label={t('fields.category')} hint={t('fields.categoryHint')} optional>
              {(ids) => (
                <TextInput
                  id={ids.id}
                  describedBy={ids.describedBy}
                  disabled={readOnly}
                  value={form.category}
                  onChange={(event) => update('category', event.target.value)}
                />
              )}
            </Field>
            {locations.length > 1 ? (
              <Field label={t('fields.location')} optional>
                {(ids) => (
                  <Select
                    id={ids.id}
                    describedBy={ids.describedBy}
                    disabled={readOnly}
                    options={[{ value: '', label: t('fields.allLocations') }, ...locations]}
                    value={form.locationCode}
                    onChange={(event) => update('locationCode', event.target.value)}
                  />
                )}
              </Field>
            ) : null}
          </FormGrid>
          {spaces.length > 0 ? (
            <fieldset className="m-0 min-w-0 border-0 p-0" disabled={readOnly}>
              <legend className={cx(labelClass, 'mb-1.5 p-0')}>{t('fields.rooms')}</legend>
              <p className={hintClass}>{t('fields.roomsHint')}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {spaces.map((space) => {
                  const checked = form.attachedSpaceIds.includes(space.id);
                  return (
                    <label key={space.id} className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-stone-300 bg-white px-3 text-sm has-checked:border-emerald-700 has-checked:bg-emerald-50 [&>input]:size-4 [&>input]:accent-emerald-700">
                      <input
                        type="checkbox"
                        disabled={readOnly}
                        checked={checked}
                        onChange={(event) =>
                          update(
                            'attachedSpaceIds',
                            event.target.checked
                              ? [...form.attachedSpaceIds, space.id]
                              : form.attachedSpaceIds.filter((id) => id !== space.id),
                          )
                        }
                      />
                      <span>{space.displayName}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ) : null}
        </FormSection>

        <FormSection title={t('sections.search')} description={t('sections.searchHint')}>
          <FormGrid>
            <Field label={t('fields.slug')} hint={t('fields.slugHint')} optional>
              {(ids) => (
                <TextInput
                  id={ids.id}
                  describedBy={ids.describedBy}
                  disabled={readOnly}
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
                  disabled={readOnly}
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
                disabled={readOnly}
                value={form.seoDescription}
                onChange={(event) => update('seoDescription', event.target.value)}
              />
            )}
          </Field>
        </FormSection>

        <div className={formActionsClass}>
          <Button type="submit" variant="primary" loading={saving} disabled={readOnly || (!dirty && Boolean(form.id))}>
            {canPublish ? tCommon('actions.save') : t('writer.saveDraft')}
          </Button>
          {form.id && canDelete ? (
            <Button
              variant="danger"
              icon={<Trash2 size={16} aria-hidden="true" />}
              onClick={() => setConfirmDelete(true)}
              disabled={saving}
            >
              {tCommon('actions.delete')}
            </Button>
          ) : null}
        </div>
      </form>

      <ConfirmDialog
        open={confirmDelete}
        title={t('deleteTitle', { title: form.title || saved.title })}
        description={t('deleteDescription')}
        confirmLabel={t('deleteConfirm')}
        tone="danger"
        busy={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setConfirmDelete(false)}
      />
    </Panel>
  );
}
