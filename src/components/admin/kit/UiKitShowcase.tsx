'use client';

import { useState } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  Badge,
  Button,
  Callout,
  ChoiceGroup,
  ColorInput,
  ConfirmDialog,
  Disclosure,
  EmptyState,
  ErrorState,
  Field,
  FormGrid,
  FormSection,
  ImageGallery,
  ImageInput,
  ListDetail,
  MarkdownEditor,
  Menu,
  PageHeader,
  Panel,
  Select,
  Skeleton,
  Switch,
  TextArea,
  TextInput,
  useToast,
} from '@/components/admin/ui';

const SAMPLE_IMAGES = ['/images/hero-courtyard.jpg'];

function KitColumn({ mode }: { mode: 'light' | 'dark' }) {
  const t = useTranslations('admin.kit');
  const tCommon = useTranslations('common');
  const toast = useToast();
  const [name, setName] = useState('');
  const [color, setColor] = useState('#24453A');
  const [choice, setChoice] = useState<'a' | 'b'>('a');
  const [enabled, setEnabled] = useState(true);
  const [image, setImage] = useState(SAMPLE_IMAGES[0]);
  const [gallery, setGallery] = useState<string[]>(SAMPLE_IMAGES);
  const [markdown, setMarkdown] = useState(t('sampleMarkdown'));
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [selected, setSelected] = useState<string | null>('a');
  const items = [
    { id: 'a', title: t('sampleItemA'), meta: t('sampleMeta'), badge: <Badge tone="success">{t('statusDone')}</Badge> },
    { id: 'b', title: t('sampleItemB'), meta: t('sampleMeta'), badge: <Badge>{t('statusDraft')}</Badge> },
  ];

  return (
    <div className="aui-root aui-kit__column" data-admin-color-mode={mode}>
      <PageHeader
        title={mode === 'light' ? t('lightTitle') : t('darkTitle')}
        description={t('intro')}
        actions={
          <Button variant="primary" icon={<Plus size={16} aria-hidden="true" />}>
            {t('primaryAction')}
          </Button>
        }
      />

      <Panel>
        <FormSection title={t('buttons')}>
          <div className="aui-row">
            <Button variant="primary" icon={<Save size={16} aria-hidden="true" />}>
              {tCommon('actions.save')}
            </Button>
            <Button variant="secondary">{t('secondary')}</Button>
            <Button variant="ghost">{t('ghost')}</Button>
            <Button variant="danger" icon={<Trash2 size={16} aria-hidden="true" />}>
              {tCommon('actions.delete')}
            </Button>
          </div>
          <div className="aui-row">
            <Button size="sm">{t('small')}</Button>
            <Button size="md">{t('medium')}</Button>
            <Button size="lg">{t('large')}</Button>
            <Button loading>{tCommon('actions.save')}</Button>
            <Button disabled>{t('disabled')}</Button>
            <Button iconOnly icon={<Trash2 size={16} aria-hidden="true" />}>
              {tCommon('actions.delete')}
            </Button>
          </div>
          <div className="aui-row">
            <Badge>{t('statusDraft')}</Badge>
            <Badge tone="primary">{t('statusLive')}</Badge>
            <Badge tone="success">{t('statusDone')}</Badge>
            <Badge tone="warning">{t('statusWarning')}</Badge>
            <Badge tone="danger">{t('statusError')}</Badge>
          </div>
        </FormSection>

        <FormSection title={t('fields')} description={t('fieldsHint')}>
          <FormGrid>
            <Field label={t('nameLabel')} hint={t('nameHint')}>
              {(ids) => <TextInput id={ids.id} describedBy={ids.describedBy} value={name} onChange={(e) => setName(e.target.value)} />}
            </Field>
            <Field label={t('errorLabel')} error={t('errorText')}>
              {(ids) => <TextInput id={ids.id} describedBy={ids.describedBy} invalid={ids.invalid} defaultValue="0123" />}
            </Field>
            <Field label={t('selectLabel')} optional>
              {(ids) => (
                <Select
                  id={ids.id}
                  describedBy={ids.describedBy}
                  options={[
                    { value: 'a', label: t('optionA') },
                    { value: 'b', label: t('optionB') },
                  ]}
                />
              )}
            </Field>
            <Field label={t('colorLabel')}>
              {(ids) => <ColorInput id={ids.id} describedBy={ids.describedBy} value={color} onValueChange={setColor} />}
            </Field>
          </FormGrid>
          <ChoiceGroup<'a' | 'b'>
            label={t('selectLabel')}
            value={choice}
            options={[
              { value: 'a', label: t('optionA') },
              { value: 'b', label: t('optionB') },
            ]}
            onValueChange={setChoice}
          />
          <Field label={t('textareaLabel')} optional>
            {(ids) => <TextArea id={ids.id} describedBy={ids.describedBy} />}
          </Field>
          <Switch label={t('switchLabel')} hint={t('switchHint')} checked={enabled} onCheckedChange={setEnabled} />
          <Callout tone="warning" title={t('calloutTitle')} action={<Button variant="secondary" size="sm">{t('calloutAction')}</Button>}>
            <p>{t('calloutText')}</p>
          </Callout>
          <Disclosure title={t('disclosureTitle')} description={t('disclosureText')}>
            <p>{t('disclosureBody')}</p>
          </Disclosure>
        </FormSection>

        <FormSection title={t('images')}>
          <Field label={t('imageLabel')}>
            {(ids) => <ImageInput id={ids.id} describedBy={ids.describedBy} value={image} onChange={setImage} folder="posts" />}
          </Field>
          <ImageGallery value={gallery} onChange={setGallery} folder="rooms" />
        </FormSection>

        <FormSection title={t('editor')}>
          <Field label={t('editorLabel')}>
            {(ids) => <MarkdownEditor id={ids.id} describedBy={ids.describedBy} value={markdown} onChange={setMarkdown} minRows={6} />}
          </Field>
        </FormSection>

        <FormSection title={t('feedback')}>
          <div className="aui-row">
            <Button onClick={() => toast.success(t('toastSaved'))}>{t('showSuccess')}</Button>
            <Button onClick={() => toast.success(t('toastDeleted'), { label: tCommon('actions.undo'), onAction: () => toast.info(t('toastRestored')) })}>
              {t('showUndo')}
            </Button>
            <Button onClick={() => toast.error(t('toastError'))}>{t('showError')}</Button>
            <Button variant="danger" onClick={() => setConfirmOpen(true)}>
              {t('openConfirm')}
            </Button>
            <Menu
              label={t('menuLabel')}
              items={[
                { key: 'copy', label: t('menuCopy'), onSelect: () => toast.info(t('menuCopy')) },
                { key: 'remove', label: t('menuRemove'), danger: true, onSelect: () => setConfirmOpen(true) },
                { key: 'off', label: t('menuDisabled'), disabled: true },
              ]}
            />
          </div>
          <Skeleton lines={3} />
          <EmptyState title={t('emptyTitle')} action={<Button variant="primary">{t('primaryAction')}</Button>} />
          <ErrorState message={t('errorStateText')} onRetry={() => toast.info(t('toastRetry'))} />
        </FormSection>
      </Panel>

      <div className="aui-kit__spacer" />
      <ListDetail items={items} selectedId={selected} onSelect={setSelected} listLabel={t('listLabel')}>
        <Panel>
          <p>{t('detailText')}</p>
        </Panel>
      </ListDetail>

      <ConfirmDialog
        open={confirmOpen}
        title={t('confirmTitle')}
        description={t('confirmText')}
        confirmLabel={t('confirmAction')}
        tone="danger"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          toast.success(t('toastDeleted'));
        }}
      />
    </div>
  );
}

export function UiKitShowcase() {
  return (
    <main className="aui-kit">
      <KitColumn mode="light" />
      <KitColumn mode="dark" />
    </main>
  );
}
