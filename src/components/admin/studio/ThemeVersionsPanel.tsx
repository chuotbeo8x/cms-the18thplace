'use client';

import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { Copy, Download, ExternalLink, Pencil, Plus, Trash2, Type } from 'lucide-react';
import {
  Badge,
  Button,
  ButtonLink,
  Callout,
  ChoiceGroup,
  Field,
  Menu,
  Select,
  TextInput,
  controlClass,
  cx,
  useAdminErrorMessage,
} from '@/components/admin/ui';
import { AdminApiError } from '@/lib/admin-api';
import {
  isExternalImage,
  MAX_THEME_PACKAGE_BYTES,
  MAX_THEME_VERSION_NAME_LENGTH,
  MAX_THEME_VERSIONS,
  parseThemePackageText,
  THEME_PACKAGE_FILE_EXTENSION,
} from '@/lib/theme-versions';
import type { BuiltinThemePackage, SiteConfig, ThemePackage, ThemeVersion } from '@/lib/types';
import { BrandDot, studioCardClass, studioHintClass, studioStackClass } from './studio-ui';

export type CreateVersionSource = 'base' | 'version' | 'package' | 'file';

export interface CreateVersionRequest {
  source: CreateVersionSource;
  name: string;
  sourceId?: string;
  package?: ThemePackage;
}

interface ThemeVersionsPanelProps {
  versions: ThemeVersion[];
  activeId: string;
  editingId: string;
  packages: BuiltinThemePackage[];
  siteConfig: SiteConfig;
  busy: boolean;
  onEdit: (id: string) => void;
  onActivate: (id: string) => void;
  onRename: (id: string, name: string) => Promise<boolean>;
  onDuplicate: (id: string) => void;
  onExport: (id: string) => void;
  onDelete: (id: string) => void;
  onCreate: (request: CreateVersionRequest) => Promise<boolean>;
}

export function versionPreviewHref(id: string): string {
  return `/?preview=version&id=${encodeURIComponent(id)}`;
}

/** Danh sách giao diện của web: sửa, xem thử, dùng, đổi tên, nhân bản, xuất gói, xoá; tạo mới. */
export function ThemeVersionsPanel(props: ThemeVersionsPanelProps) {
  const { versions, activeId, busy } = props;
  const t = useTranslations('admin.studio.versions');
  const full = versions.length >= MAX_THEME_VERSIONS;
  const [creating, setCreating] = useState(false);

  return (
    <div className={studioStackClass} aria-label={t('aria')}>
      <p className={studioHintClass}>{t('intro')}</p>

      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-stone-500 tabular-nums">
          {t('count', { count: versions.length, max: MAX_THEME_VERSIONS })}
        </span>
        <Button
          size="sm"
          icon={<Plus size={16} aria-hidden="true" />}
          disabled={busy || full}
          aria-expanded={creating}
          onClick={() => setCreating((v) => !v)}
        >
          {t('create.open')}
        </Button>
      </div>
      {full ? <Callout tone="warning" title={t('full', { max: MAX_THEME_VERSIONS })} /> : null}

      {creating && !full ? (
        <CreateVersionForm {...props} onDone={() => setCreating(false)} />
      ) : null}

      <ul className="flex flex-col gap-2">
        {versions.map((version) => (
          <li key={version.id}>
            <VersionCard {...props} version={version} isActive={version.id === activeId} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function VersionCard({
  version,
  isActive,
  editingId,
  busy,
  onEdit,
  onActivate,
  onRename,
  onDuplicate,
  onExport,
  onDelete,
}: ThemeVersionsPanelProps & { version: ThemeVersion; isActive: boolean }) {
  const t = useTranslations('admin.studio.versions');
  const tHistory = useTranslations('admin.studio.history');
  const tCommon = useTranslations('common');
  const format = useFormatter();
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(version.name);
  const isEditing = version.id === editingId;
  const updatedAt = Date.parse(version.updatedAt);

  async function submitRename() {
    const ok = await onRename(version.id, name);
    if (ok) setRenaming(false);
  }

  return (
    <article className={cx(studioCardClass, isEditing && 'border-emerald-700 ring-1 ring-emerald-700')}>
      <div className="flex min-w-0 items-center gap-2">
        <BrandDot color={version.design.theme.brandColor} />
        <h3 className="min-w-0 flex-1 truncate text-sm font-semibold text-stone-900">{version.name}</h3>
        <Menu
          label={t('more', { name: version.name })}
          iconOnly
          size="sm"
          variant="ghost"
          items={[
            {
              key: 'rename',
              label: t('rename'),
              icon: <Type size={16} aria-hidden="true" />,
              disabled: busy,
              onSelect: () => {
                setName(version.name);
                setRenaming(true);
              },
            },
            {
              key: 'duplicate',
              label: t('duplicate'),
              icon: <Copy size={16} aria-hidden="true" />,
              disabled: busy,
              onSelect: () => onDuplicate(version.id),
            },
            {
              key: 'export',
              label: t('export'),
              icon: <Download size={16} aria-hidden="true" />,
              onSelect: () => onExport(version.id),
            },
            {
              key: 'delete',
              label: t('delete'),
              icon: <Trash2 size={16} aria-hidden="true" />,
              danger: true,
              disabled: busy || isActive,
              onSelect: () => onDelete(version.id),
            },
          ]}
        />
      </div>

      <div className="flex flex-wrap gap-1">
        {isActive ? <Badge tone="success">{t('active')}</Badge> : null}
        {isEditing ? <Badge tone="primary">{t('editing')}</Badge> : null}
      </div>

      <p className="text-xs text-stone-500 tabular-nums">
        {Number.isFinite(updatedAt)
          ? t('updated', { date: format.dateTime(new Date(updatedAt), { dateStyle: 'short', timeStyle: 'short' }) })
          : null}
        {' · '}
        {tHistory('blocks', { count: version.design.blocks.length })}
      </p>

      {renaming ? (
        <form
          className={studioStackClass}
          onSubmit={(e) => {
            e.preventDefault();
            void submitRename();
          }}
        >
          <Field label={t('nameLabel')}>
            {(ids) => (
              <TextInput
                id={ids.id}
                describedBy={ids.describedBy}
                value={name}
                maxLength={MAX_THEME_VERSION_NAME_LENGTH}
                autoFocus
                onChange={(e) => setName(e.target.value)}
              />
            )}
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="ghost" type="button" onClick={() => setRenaming(false)}>
              {tCommon('actions.cancel')}
            </Button>
            <Button size="sm" variant="primary" type="submit" disabled={busy || !name.trim()}>
              {tCommon('actions.save')}
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          {!isEditing ? (
            <Button
              size="sm"
              icon={<Pencil size={16} aria-hidden="true" />}
              disabled={busy}
              onClick={() => onEdit(version.id)}
            >
              {t('edit')}
            </Button>
          ) : null}
          {!isActive ? (
            <>
              <ButtonLink
                size="sm"
                href={versionPreviewHref(version.id)}
                target="_blank"
                rel="noopener"
                prefetch={false}
                icon={<ExternalLink size={16} aria-hidden="true" />}
              >
                {t('preview')}
              </ButtonLink>
              <Button size="sm" variant="primary" disabled={busy} onClick={() => onActivate(version.id)}>
                {t('use')}
              </Button>
            </>
          ) : null}
        </div>
      )}
    </article>
  );
}

interface PackageSummary {
  package: ThemePackage;
  externalImages: number;
}

function summarize(pkg: ThemePackage): PackageSummary {
  return { package: pkg, externalImages: pkg.images.filter(isExternalImage).length };
}

function CreateVersionForm({
  versions,
  activeId,
  packages,
  siteConfig,
  busy,
  onCreate,
  onDone,
}: ThemeVersionsPanelProps & { onDone: () => void }) {
  const t = useTranslations('admin.studio.versions');
  const tCommon = useTranslations('common');
  const errorMessage = useAdminErrorMessage();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [source, setSource] = useState<CreateVersionSource>('base');
  const [name, setName] = useState('');
  const [versionId, setVersionId] = useState(activeId);
  const [packageId, setPackageId] = useState(packages[0]?.id ?? '');
  const [filePackage, setFilePackage] = useState<ThemePackage | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const sourceOptions = (['base', 'version', 'package', 'file'] as const)
    .filter((value) => value !== 'package' || packages.length > 0)
    .map((value) => ({
      value,
      label: t(`create.${value}.name`),
      description: t(`create.${value}.description`),
    }));

  const summary = useMemo<PackageSummary | null>(() => {
    if (source === 'package') {
      const found = packages.find((p) => p.id === packageId);
      return found ? summarize(found.package) : null;
    }
    if (source === 'file') return filePackage ? summarize(filePackage) : null;
    return null;
  }, [source, packages, packageId, filePackage]);

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setFilePackage(null);
    setFileError(null);
    if (!file) return;
    if (file.size > MAX_THEME_PACKAGE_BYTES) {
      setFileError(errorMessage(new AdminApiError('package_too_large', 400)));
      return;
    }
    const parsed = parseThemePackageText(await file.text(), siteConfig);
    if (parsed.ok) {
      setFilePackage(parsed.package);
    } else {
      setFileError(errorMessage(new AdminApiError(parsed.error, 400)));
    }
  }

  const canSubmit =
    !busy &&
    (source === 'base' ||
      (source === 'version' && Boolean(versionId)) ||
      (source === 'package' && Boolean(packageId)) ||
      (source === 'file' && filePackage !== null));

  async function submit() {
    const request: CreateVersionRequest = { source, name: name.trim() };
    if (source === 'version') request.sourceId = versionId;
    if (source === 'package') request.sourceId = packageId;
    if (source === 'file' && filePackage) request.package = filePackage;
    if (source === 'base' && !request.name) request.name = t('newName');
    if (source === 'version' && !request.name) {
      const from = versions.find((v) => v.id === versionId);
      if (from) request.name = t('copyName', { name: from.name });
    }
    const ok = await onCreate(request);
    if (ok) onDone();
  }

  return (
    <section className={studioCardClass} aria-label={t('create.title')}>
      <h3 className="min-w-0 flex-1 truncate text-sm font-semibold text-stone-900">{t('create.title')}</h3>
      <ChoiceGroup
        label={t('create.source')}
        layout="stack"
        value={source}
        options={sourceOptions}
        onValueChange={setSource}
      />

      {source === 'version' ? (
        <Field label={t('create.pickVersion')}>
          {(ids) => (
            <Select
              id={ids.id}
              describedBy={ids.describedBy}
              value={versionId}
              options={versions.map((v) => ({ value: v.id, label: v.name }))}
              onChange={(e) => setVersionId(e.target.value)}
            />
          )}
        </Field>
      ) : null}

      {source === 'package' ? (
        <Field
          label={t('create.pickPackage')}
          hint={packages.find((p) => p.id === packageId)?.package.description || undefined}
        >
          {(ids) => (
            <Select
              id={ids.id}
              describedBy={ids.describedBy}
              value={packageId}
              options={packages.map((p) => ({ value: p.id, label: p.package.name }))}
              onChange={(e) => setPackageId(e.target.value)}
            />
          )}
        </Field>
      ) : null}

      {source === 'file' ? (
        <Field label={t('create.pickFile')} hint={t('create.pickFileHint')} error={fileError ?? undefined}>
          {(ids) => (
            <input
              ref={fileRef}
              id={ids.id}
              aria-describedby={ids.describedBy}
              className={cx(controlClass, 'py-1.5 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-stone-100 file:px-2.5 file:py-1 file:text-sm file:font-medium')}
              type="file"
              accept={`${THEME_PACKAGE_FILE_EXTENSION},.json,application/json`}
              onChange={(e) => void handleFile(e)}
            />
          )}
        </Field>
      ) : null}

      {summary ? (
        <div className="flex flex-col gap-1 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900" role="status">
          <p>
            {t('create.summary', {
              name: summary.package.name,
              blocks: summary.package.design.blocks.length,
              images: summary.package.images.length,
            })}
          </p>
          {summary.externalImages > 0 ? (
            <Callout tone="warning" title={t('create.externalImages', { count: summary.externalImages })} />
          ) : null}
        </div>
      ) : null}

      <Field label={t('nameLabel')} optional hint={t('create.nameHint')}>
        {(ids) => (
          <TextInput
            id={ids.id}
            describedBy={ids.describedBy}
            value={name}
            maxLength={MAX_THEME_VERSION_NAME_LENGTH}
            onChange={(e) => setName(e.target.value)}
          />
        )}
      </Field>

      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="ghost" onClick={onDone}>
          {tCommon('actions.cancel')}
        </Button>
        <Button size="sm" variant="primary" disabled={!canSubmit} loading={busy} onClick={() => void submit()}>
          {t('create.submit')}
        </Button>
      </div>
    </section>
  );
}
