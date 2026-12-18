'use client';

import { useTranslations } from 'next-intl';
import {
  Callout,
  ChoiceGroup,
  Field,
  FormGrid,
  FormSection,
  ImageInput,
  TextArea,
  TextInput,
  cardClass,
  cx,
} from '@/components/admin/ui';
import type { PublicSiteStatus } from '@/lib/admin-state';
import {
  parseGoogleVerification,
  resolveSiteSeo,
  SEO_DESCRIPTION_MAX,
  SEO_DESCRIPTION_SOFT_MAX,
  SEO_TITLE_MAX,
  SEO_TITLE_SOFT_MAX,
} from '@/lib/seo';
import type { MergedCatalogResult, PropertyKind, SiteConfig, SiteSeoSettings } from '@/lib/types';

/** Mã xác minh người dùng gõ vào nhưng không đọc được: chặn lưu để không lưu nhầm ô trống. */
export function isVerificationInvalid(raw: string): boolean {
  return raw.trim() !== '' && parseGoogleVerification(raw) === '';
}

/** Phần "Hiện trên Google" ở Thông tin chung: ô sửa và khung xem trước. */
export function SeoSection({
  site,
  seo,
  onChange,
  status,
  catalog,
  showErrors,
}: {
  /** Thông tin chung đang sửa (tên, khẩu hiệu) để tính chữ mặc định. */
  site: SiteConfig;
  seo: SiteSeoSettings;
  onChange: (next: SiteSeoSettings) => void;
  status?: PublicSiteStatus;
  catalog?: MergedCatalogResult;
  showErrors: boolean;
}) {
  const t = useTranslations('admin.brand.seo');
  const set = <K extends keyof SiteSeoSettings>(key: K, value: SiteSeoSettings[K]) =>
    onChange({ ...seo, [key]: value });

  const defaults = resolveSiteSeo({ ...site, seo: { ...seo, title: '', description: '', shareImageUrl: '' } });
  const resolved = resolveSiteSeo({ ...site, seo });
  const titleTooLong = seo.title.trim().length > SEO_TITLE_SOFT_MAX;
  const descriptionTooLong = seo.description.trim().length > SEO_DESCRIPTION_SOFT_MAX;
  const verificationInvalid = isVerificationInvalid(seo.googleVerification);

  const missingImages =
    (catalog?.spaces.filter((space) => space.hasOwnImages === false || space.galleryUrls.length === 0).length ?? 0) +
    (catalog?.posts.filter((post) => post.status === 'published' && !post.coverImageUrl).length ?? 0);

  const host = hostOf(status?.siteUrl ?? status?.baseUrl ?? '');

  return (
    <FormSection title={t('title')} description={t('description')}>
      {status ? (
        status.indexable ? (
          <Callout tone="info" title={t('statusOn')}>
            {t('statusOnHint', { url: `${status.siteUrl ?? status.baseUrl}/sitemap.xml` })}
          </Callout>
        ) : (
          <Callout tone="info" title={t('statusOff')}>
            {t('statusOffHint')}
          </Callout>
        )
      ) : null}

      <ChoiceGroup<PropertyKind>
        label={t('propertyKind.label')}
        hint={t('propertyKind.hint')}
        value={seo.propertyKind}
        onValueChange={(value) => set('propertyKind', value)}
        options={[
          { value: 'hotel', label: t('propertyKind.hotel') },
          { value: 'resort', label: t('propertyKind.resort') },
        ]}
      />

      <Field
        label={t('fields.title')}
        hint={titleTooLong ? t('titleTooLong', { max: SEO_TITLE_SOFT_MAX }) : t('defaultHint')}
        optional
      >
        {(ids) => (
          <TextInput
            id={ids.id}
            describedBy={ids.describedBy}
            maxLength={SEO_TITLE_MAX}
            placeholder={defaults.title}
            value={seo.title}
            onChange={(event) => set('title', event.target.value)}
          />
        )}
      </Field>

      <Field
        label={t('fields.description')}
        hint={
          descriptionTooLong ? t('descriptionTooLong', { max: SEO_DESCRIPTION_SOFT_MAX }) : t('defaultHint')
        }
        optional
      >
        {(ids) => (
          <TextArea
            id={ids.id}
            describedBy={ids.describedBy}
            rows={3}
            maxLength={SEO_DESCRIPTION_MAX}
            placeholder={defaults.description}
            value={seo.description}
            onChange={(event) => set('description', event.target.value)}
          />
        )}
      </Field>

      <FormGrid>
        <Field label={t('fields.image')} hint={t('fields.imageHint')} optional>
          {(ids) => (
            <ImageInput
              id={ids.id}
              describedBy={ids.describedBy}
              folder="hero"
              value={seo.shareImageUrl}
              onChange={(value) => set('shareImageUrl', value)}
            />
          )}
        </Field>
        <Field
          label={t('fields.verification')}
          hint={t('fields.verificationHint')}
          error={showErrors && verificationInvalid ? t('verificationInvalid') : undefined}
          optional
        >
          {(ids) => (
            <TextInput
              id={ids.id}
              describedBy={ids.describedBy}
              invalid={ids.invalid}
              maxLength={300}
              spellCheck={false}
              autoComplete="off"
              value={seo.googleVerification}
              onChange={(event) => set('googleVerification', event.target.value)}
            />
          )}
        </Field>
      </FormGrid>

      {missingImages > 0 ? (
        <Callout tone="info" title={t('missingImages', { count: missingImages })}>
          {t('missingImagesHint')}
        </Callout>
      ) : null}

      <div className="mt-4 grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(16rem,100%),1fr))]">
        <figure className={cx(cardClass, 'm-0 min-w-0 p-4')}>
          <figcaption className="mb-3 text-xs font-semibold tracking-wide text-stone-500 uppercase">{t('preview.google')}</figcaption>
          <p className="text-xs break-all text-stone-500">{host}</p>
          <p className="my-1 line-clamp-2 font-semibold text-emerald-800">{resolved.title}</p>
          <p className="line-clamp-3 text-sm text-stone-900">{resolved.description}</p>
        </figure>
        <figure className={cx(cardClass, 'm-0 min-w-0 p-4')}>
          <figcaption className="mb-3 text-xs font-semibold tracking-wide text-stone-500 uppercase">{t('preview.social')}</figcaption>
          {resolved.imageUrl ? (
            <img className="mb-3 block aspect-[1.91/1] w-full rounded-lg bg-stone-100 object-cover" src={resolved.imageUrl} alt="" />
          ) : null}
          <p className="text-xs break-all text-stone-500">{host}</p>
          <p className="my-1 line-clamp-2 font-semibold text-stone-900">{resolved.title}</p>
          <p className="line-clamp-3 text-sm text-stone-900">{resolved.description}</p>
        </figure>
      </div>
    </FormSection>
  );
}

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return '';
  }
}
