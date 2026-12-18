'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  Button,
  ButtonLink,
  Field,
  FormGrid,
  FormSection,
  PageHeader,
  Panel,
  QueryState,
  TextArea,
  TextInput,
  footnoteClass,
  formActionsClass,
  formClass,
  useAdminErrorMessage,
  useToast,
} from '@/components/admin/ui';
import { adminSend } from '@/lib/admin-api';
import { ADMIN_ROUTES } from '@/lib/admin-state';
import { sanitizeQuickContact } from '@/lib/quick-contact';
import { parseGoogleVerification, sanitizeSiteSeo } from '@/lib/seo';
import type { MergedCatalogResult, QuickContactSettings, SiteConfig, SiteSeoSettings } from '@/lib/types';
import type { PublicSiteStatus } from '@/lib/admin-state';
import { useAdminWorkspace, useUnsavedChanges } from '../workspace/AdminWorkspace';
import { hasQuickContactErrors, QuickContactSection } from './QuickContactSection';
import { isVerificationInvalid, SeoSection } from './SeoSection';

const BRAND_FIELDS = ['brandName', 'tagline', 'contactPhone', 'contactEmail', 'contactAddress', 'footerNote'] as const;
type BrandForm = Pick<SiteConfig, (typeof BRAND_FIELDS)[number]> & {
  seo: SiteSeoSettings;
  quickContact: QuickContactSettings;
};

function formFromSite(site: SiteConfig): BrandForm {
  const text = Object.fromEntries(BRAND_FIELDS.map((key) => [key, site[key] ?? '']));
  return { ...text, seo: sanitizeSiteSeo(site.seo), quickContact: sanitizeQuickContact(site.quickContact) } as BrandForm;
}

/** Thông tin chung: tên, khẩu hiệu, liên hệ. Ảnh bìa và câu chuyện sửa ở trang Giao diện. */
export function BrandPage() {
  const t = useTranslations('admin.brand');
  const { data, loading, error, reload } = useAdminWorkspace();
  const errorMessage = useAdminErrorMessage();

  return (
    <>
      <PageHeader title={t('title')} description={t('description')} />
      <QueryState
        loading={loading && !data}
        error={!data && error ? errorMessage(error) : null}
        onRetry={() => void reload()}
        skeletonLines={5}
      >
        {data ? (
          <BrandForm
            key={data.siteConfig.updatedAt}
            site={data.siteConfig}
            status={data.publicSite}
            catalog={data.catalog}
          />
        ) : null}
      </QueryState>
    </>
  );
}

function BrandForm({
  site,
  status,
  catalog,
}: {
  site: SiteConfig;
  status?: PublicSiteStatus;
  catalog?: MergedCatalogResult;
}) {
  const t = useTranslations('admin.brand');
  const tCommon = useTranslations('common');
  const toast = useToast();
  const router = useRouter();
  const errorMessage = useAdminErrorMessage();
  const { patch, confirmLeave } = useAdminWorkspace();
  const [saved, setSaved] = useState(() => formFromSite(site));
  const [form, setForm] = useState(saved);
  const [saving, setSaving] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  useUnsavedChanges('brand', dirty);
  const nameMissing = !form.brandName.trim();
  const hasErrors =
    nameMissing || isVerificationInvalid(form.seo.googleVerification) || hasQuickContactErrors(form.quickContact);

  const update = (key: (typeof BRAND_FIELDS)[number], value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (hasErrors) {
      setShowErrors(true);
      return;
    }
    setSaving(true);
    // Người dùng có thể dán cả thẻ xác minh: chỉ giữ phần mã. Số điện thoại, trang Facebook viết gọn lại.
    const toSave: BrandForm = {
      ...form,
      seo: { ...form.seo, googleVerification: parseGoogleVerification(form.seo.googleVerification) },
      quickContact: sanitizeQuickContact(form.quickContact),
    };
    try {
      const result = await adminSend<{ siteConfig: SiteConfig }>('/api/admin/theme', 'PUT', {
        mode: 'brand',
        siteConfig: toSave,
      });
      setSaved(toSave);
      setForm(toSave);
      // Cập nhật dữ liệu chung để thanh trên cùng hiện tên mới ngay.
      patch({ siteConfig: result.siteConfig });
      toast.success(tCommon('status.saved'));
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel>
      <form className={formClass} onSubmit={handleSubmit} noValidate>
        <FormSection title={t('sections.identity')}>
          <FormGrid>
            <Field label={t('fields.name')} error={showErrors && nameMissing ? t('errors.nameRequired') : undefined}>
              {(ids) => (
                <TextInput
                  id={ids.id}
                  describedBy={ids.describedBy}
                  invalid={ids.invalid}
                  maxLength={100}
                  value={form.brandName}
                  onChange={(event) => update('brandName', event.target.value)}
                />
              )}
            </Field>
            <Field label={t('fields.tagline')} hint={t('fields.taglineHint')} optional>
              {(ids) => (
                <TextInput
                  id={ids.id}
                  describedBy={ids.describedBy}
                  maxLength={160}
                  value={form.tagline}
                  onChange={(event) => update('tagline', event.target.value)}
                />
              )}
            </Field>
          </FormGrid>
          <p className={footnoteClass}>
            {t.rich('themeNote', {
              link: (chunks) => (
                <ButtonLink
                  href={ADMIN_ROUTES.theme}
                  variant="ghost"
                  size="sm"
                  onClick={(event) => {
                    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
                    event.preventDefault();
                    void confirmLeave().then((ok) => {
                      if (ok) router.push(ADMIN_ROUTES.theme);
                    });
                  }}
                >
                  {chunks}
                </ButtonLink>
              ),
            })}
          </p>
        </FormSection>

        <FormSection title={t('sections.contact')} description={t('sections.contactHint')}>
          <FormGrid>
            <Field label={t('fields.phone')} optional>
              {(ids) => (
                <TextInput
                  id={ids.id}
                  describedBy={ids.describedBy}
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  maxLength={40}
                  value={form.contactPhone}
                  onChange={(event) => update('contactPhone', event.target.value)}
                />
              )}
            </Field>
            <Field label={t('fields.email')} optional>
              {(ids) => (
                <TextInput
                  id={ids.id}
                  describedBy={ids.describedBy}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  maxLength={120}
                  value={form.contactEmail}
                  onChange={(event) => update('contactEmail', event.target.value)}
                />
              )}
            </Field>
          </FormGrid>
          <Field label={t('fields.address')} optional>
            {(ids) => (
              <TextInput
                id={ids.id}
                describedBy={ids.describedBy}
                autoComplete="street-address"
                maxLength={240}
                value={form.contactAddress}
                onChange={(event) => update('contactAddress', event.target.value)}
              />
            )}
          </Field>
          <Field label={t('fields.footerNote')} hint={t('fields.footerNoteHint')} optional>
            {(ids) => (
              <TextArea
                id={ids.id}
                describedBy={ids.describedBy}
                rows={2}
                maxLength={240}
                value={form.footerNote}
                onChange={(event) => update('footerNote', event.target.value)}
              />
            )}
          </Field>
        </FormSection>

        <QuickContactSection
          settings={form.quickContact}
          contactPhone={form.contactPhone}
          onChange={(quickContact) => setForm((prev) => ({ ...prev, quickContact }))}
          showErrors={showErrors}
        />

        <SeoSection
          site={{ ...site, ...form }}
          seo={form.seo}
          onChange={(seo) => setForm((prev) => ({ ...prev, seo }))}
          status={status}
          catalog={catalog}
          showErrors={showErrors}
        />

        <div className={formActionsClass}>
          <Button type="submit" variant="primary" loading={saving} disabled={!dirty}>
            {tCommon('actions.save')}
          </Button>
          {dirty ? (
            <Button variant="ghost" onClick={() => setForm(saved)} disabled={saving}>
              {tCommon('actions.cancel')}
            </Button>
          ) : null}
        </div>
      </form>
    </Panel>
  );
}
