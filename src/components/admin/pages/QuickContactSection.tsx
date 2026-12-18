'use client';

import { useTranslations } from 'next-intl';
import {
  Callout,
  Field,
  FormGrid,
  FormSection,
  Select,
  Switch,
  TextInput,
} from '@/components/admin/ui';
import type { ContactChannel } from '@/lib/analytics';
import {
  isPhoneInvalid,
  normalizePhone,
  parseMessengerPage,
  parseZaloOaUrl,
  QUICK_CONTACT_CHANNELS,
  QUICK_CONTACT_GREETING_MAX,
  resolveQuickContact,
} from '@/lib/quick-contact';
import type { QuickContactSettings } from '@/lib/types';

type PhoneKey = 'zaloPhone' | 'callPhone' | 'whatsappPhone';

/** Ô có chữ nhưng không đọc được: chặn lưu để không lưu nhầm ô trống. */
export function quickContactErrors(settings: QuickContactSettings) {
  const pageText = settings.messengerPage.trim();
  const oaText = settings.zaloOaUrl.trim();
  return {
    zaloPhone: isPhoneInvalid(settings.zaloPhone),
    callPhone: isPhoneInvalid(settings.callPhone),
    whatsappPhone: isPhoneInvalid(settings.whatsappPhone),
    messengerPage: pageText !== '' && parseMessengerPage(pageText) === '',
    zaloOaUrl: oaText !== '' && parseZaloOaUrl(oaText) === '',
  };
}

export function hasQuickContactErrors(settings: QuickContactSettings): boolean {
  return Object.values(quickContactErrors(settings)).some(Boolean);
}

const HOUR_OPTIONS = Array.from({ length: 25 }, (_, hour) => ({ value: String(hour), label: `${hour}:00` }));

/** Phần "Nút nhắn nhanh" ở Thông tin chung. */
export function QuickContactSection({
  settings,
  contactPhone,
  onChange,
  showErrors,
}: {
  settings: QuickContactSettings;
  /** Số ở phần Liên hệ: dùng khi để trống số Zalo và số gọi. */
  contactPhone: string;
  onChange: (next: QuickContactSettings) => void;
  showErrors: boolean;
}) {
  const t = useTranslations('admin.brand.quickContact');
  const set = <K extends keyof QuickContactSettings>(key: K, value: QuickContactSettings[K]) =>
    onChange({ ...settings, [key]: value });
  const setChannel = (channel: ContactChannel, on: boolean) =>
    onChange({ ...settings, channels: { ...settings.channels, [channel]: on } });

  const errors = quickContactErrors(settings);
  const sitePhone = normalizePhone(contactPhone) ?? '';
  // Kênh đã bật nhưng chưa đủ thông tin thì khách chưa thấy.
  const shown = new Set(
    resolveQuickContact({ contactPhone, quickContact: { ...settings, enabled: true } })?.links.map(
      (link) => link.channel,
    ) ?? [],
  );
  const missing = (channel: ContactChannel) => settings.channels[channel] && !shown.has(channel);

  const phoneField = (key: PhoneKey, label: string, hint: string) => (
    <Field label={label} hint={hint} error={showErrors && errors[key] ? t('errors.phoneInvalid') : undefined} optional>
      {(ids) => (
        <TextInput
          id={ids.id}
          describedBy={ids.describedBy}
          invalid={ids.invalid}
          type="tel"
          inputMode="tel"
          maxLength={20}
          placeholder={key === 'whatsappPhone' ? undefined : sitePhone || undefined}
          value={settings[key]}
          onChange={(event) => set(key, event.target.value)}
        />
      )}
    </Field>
  );

  const fallbackHint = (channel: ContactChannel) =>
    missing(channel) ? t('hints.noNumber') : t('hints.usesContactPhone');

  return (
    <FormSection title={t('title')} description={t('description')}>
      <Switch
        label={t('enabled')}
        hint={t('enabledHint')}
        checked={settings.enabled}
        onCheckedChange={(on) => set('enabled', on)}
      />

      {settings.enabled && shown.size === 0 ? (
        <Callout tone="info" title={t('noChannel')}>
          {t('noChannelHint')}
        </Callout>
      ) : null}

      {QUICK_CONTACT_CHANNELS.map((channel) => (
        <div key={channel} className="flex flex-col gap-3 border-t border-stone-200 pt-4">
          <Switch
            label={t(`channels.${channel}`)}
            checked={settings.channels[channel]}
            onCheckedChange={(on) => setChannel(channel, on)}
          />
          {settings.channels[channel] ? (
            channel === 'zalo' ? (
              <FormGrid>
                {phoneField('zaloPhone', t('fields.zaloPhone'), fallbackHint('zalo'))}
                <Field
                  label={t('fields.zaloOaUrl')}
                  hint={t('hints.zaloOaUrl')}
                  error={showErrors && errors.zaloOaUrl ? t('errors.oaInvalid') : undefined}
                  optional
                >
                  {(ids) => (
                    <TextInput
                      id={ids.id}
                      describedBy={ids.describedBy}
                      invalid={ids.invalid}
                      inputMode="url"
                      spellCheck={false}
                      maxLength={200}
                      value={settings.zaloOaUrl}
                      onChange={(event) => set('zaloOaUrl', event.target.value)}
                    />
                  )}
                </Field>
              </FormGrid>
            ) : channel === 'phone' ? (
              phoneField('callPhone', t('fields.callPhone'), fallbackHint('phone'))
            ) : channel === 'messenger' ? (
              <Field
                label={t('fields.messengerPage')}
                hint={missing('messenger') ? t('hints.noPage') : t('hints.messengerPage')}
                error={showErrors && errors.messengerPage ? t('errors.pageInvalid') : undefined}
              >
                {(ids) => (
                  <TextInput
                    id={ids.id}
                    describedBy={ids.describedBy}
                    invalid={ids.invalid}
                    inputMode="url"
                    spellCheck={false}
                    maxLength={200}
                    placeholder="facebook.com/…"
                    value={settings.messengerPage}
                    onChange={(event) => set('messengerPage', event.target.value)}
                  />
                )}
              </Field>
            ) : (
              phoneField(
                'whatsappPhone',
                t('fields.whatsappPhone'),
                missing('whatsapp') ? t('hints.noNumber') : t('hints.whatsappPhone'),
              )
            )
          ) : null}
        </div>
      ))}

      <FormGrid>
        <Field label={t('fields.replyFrom')} hint={t('hints.replyHours')}>
          {(ids) => (
            <Select
              id={ids.id}
              describedBy={ids.describedBy}
              options={HOUR_OPTIONS.slice(0, 24)}
              value={String(settings.replyFrom)}
              onChange={(event) => set('replyFrom', Number(event.target.value))}
            />
          )}
        </Field>
        <Field label={t('fields.replyTo')}>
          {(ids) => (
            <Select
              id={ids.id}
              describedBy={ids.describedBy}
              options={HOUR_OPTIONS.slice(1)}
              value={String(settings.replyTo)}
              onChange={(event) => set('replyTo', Number(event.target.value))}
            />
          )}
        </Field>
      </FormGrid>

      <Field label={t('fields.greeting')} hint={t('hints.greeting')} optional>
        {(ids) => (
          <TextInput
            id={ids.id}
            describedBy={ids.describedBy}
            maxLength={QUICK_CONTACT_GREETING_MAX}
            placeholder={t('greetingPlaceholder')}
            value={settings.greeting}
            onChange={(event) => set('greeting', event.target.value)}
          />
        )}
      </Field>
    </FormSection>
  );
}
