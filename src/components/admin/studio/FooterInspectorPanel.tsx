'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { RotateCcw } from 'lucide-react';
import { Button, ChoiceGroup, Field, ImageInput, Switch, TextInput, hintClass } from '@/components/admin/ui';
import {
  FOOTER_LAYOUT_IDS,
  MAX_FOOTER_COLUMNS,
  MAX_FOOTER_LINKS_PER_COLUMN,
  sanitizeSocialUrl,
  type FooterColumn,
  type FooterLinkItem,
  type FooterTone,
  type SiteFooterConfig,
} from '@/lib/chrome-config';
import { HrefField, InspectorGroup, LinkCheck, LinkItemFields, makeChromeId, TextField } from './chrome-fields';
import { InspectorShell } from './InspectorShell';
import { studioStackClass } from './studio-ui';
import { SortableNestedList } from './SortableNestedList';

interface FooterInspectorPanelProps {
  footerConfig: SiteFooterConfig;
  onChangeFooterConfig: (next: SiteFooterConfig) => void;
  onResetDefault: () => void;
}

type FooterTab = 'layout' | 'columns';
type SocialKey = keyof SiteFooterConfig['socials'];

const FOOTER_TONES: FooterTone[] = ['surface', 'surface_alt', 'accent_dark'];
/** Tên mạng xã hội là tên riêng, không cần dịch. */
const SOCIAL_FIELDS: Array<{ key: SocialKey; name: string; placeholder: string }> = [
  { key: 'facebook', name: 'Facebook', placeholder: 'https://facebook.com/...' },
  { key: 'instagram', name: 'Instagram', placeholder: 'https://instagram.com/...' },
  { key: 'tiktok', name: 'TikTok', placeholder: 'https://tiktok.com/@...' },
  { key: 'youtube', name: 'YouTube', placeholder: 'https://youtube.com/@...' },
  { key: 'zalo', name: 'Zalo', placeholder: 'https://zalo.me/...' },
];
/** Nội dung mẫu cho cột và liên kết mới: là chữ trên web của cơ sở, người dùng sửa lại ngay. */
const NEW_COLUMN_HEADING = 'Khám phá';
const NEW_COLUMN_LINK = { label: 'Trang chủ', href: '/' };
const NEW_LINK = { label: 'Liên kết mới', href: '/phong' };

export function FooterInspectorPanel({ footerConfig, onChangeFooterConfig, onResetDefault }: FooterInspectorPanelProps) {
  const t = useTranslations('admin.studio.footer');
  const tChrome = useTranslations('admin.studio.chrome');
  const tTone = useTranslations('admin.studio.footerTone');
  const [tab, setTab] = useState<FooterTab>('layout');

  function patch(partial: Partial<SiteFooterConfig>) {
    onChangeFooterConfig({ ...footerConfig, ...partial });
  }

  function setColumns(columns: FooterColumn[]) {
    patch({ columns });
  }

  function setColumnLinks(columnIndex: number, links: FooterLinkItem[]) {
    setColumns(footerConfig.columns.map((col, i) => (i === columnIndex ? { ...col, links } : col)));
  }

  const banner = footerConfig.ctaBanner;

  return (
    <InspectorShell<FooterTab>
      ariaLabel={t('aria')}
      title={t('title')}
      description={t('description')}
      actions={
        <Button size="sm" variant="ghost" iconOnly icon={<RotateCcw size={16} aria-hidden="true" />} onClick={onResetDefault}>
          {tChrome('reset')}
        </Button>
      }
      tabs={[
        { key: 'layout', label: t('tabLayout') },
        { key: 'columns', label: t('tabColumns') },
      ]}
      activeTab={tab}
      onTabChange={setTab}
    >
      {tab === 'layout' ? (
        <>
          <InspectorGroup>
            <ChoiceGroup
              layout="stack"
              label={tChrome('layout')}
              value={footerConfig.layout}
              options={FOOTER_LAYOUT_IDS.map((id) => ({
                value: id,
                label: t(`layouts.${id}.name`),
                description: t(`layouts.${id}.description`),
              }))}
              onValueChange={(layout) => patch({ layout })}
            />
            <ChoiceGroup<FooterTone>
              label={tTone('label')}
              value={footerConfig.tone}
              options={FOOTER_TONES.map((value) => ({ value, label: tTone(value) }))}
              onValueChange={(tone) => patch({ tone })}
            />
          </InspectorGroup>

          <InspectorGroup title={t('brand')}>
            <Field label={tChrome('logo')} hint={tChrome('logoHint')} optional>
              {(ids) => (
                <ImageInput
                  id={ids.id}
                  describedBy={ids.describedBy}
                  folder="blocks"
                  value={footerConfig.logoUrl}
                  onChange={(logoUrl) => patch({ logoUrl })}
                />
              )}
            </Field>
            <TextField
              label={t('about')}
              multiline
              value={footerConfig.description}
              onChange={(description) => patch({ description })}
            />
          </InspectorGroup>

          <InspectorGroup title={t('banner.title')}>
            <Switch
              label={t('banner.enabled')}
              hint={t('banner.enabledHint')}
              checked={banner.enabled}
              onCheckedChange={(enabled) => patch({ ctaBanner: { ...banner, enabled } })}
            />
            {banner.enabled ? (
              <>
                <TextField
                  label={t('banner.heading')}
                  value={banner.title}
                  onChange={(title) => patch({ ctaBanner: { ...banner, title } })}
                />
                <TextField
                  label={t('banner.subtitle')}
                  multiline
                  value={banner.subtitle}
                  onChange={(subtitle) => patch({ ctaBanner: { ...banner, subtitle } })}
                />
                <TextField
                  label={t('banner.buttonLabel')}
                  value={banner.buttonLabel}
                  onChange={(buttonLabel) => patch({ ctaBanner: { ...banner, buttonLabel } })}
                />
                <HrefField
                  value={banner.buttonHref}
                  onChange={(buttonHref) => patch({ ctaBanner: { ...banner, buttonHref } })}
                />
              </>
            ) : null}
          </InspectorGroup>

          <InspectorGroup title={t('contact')}>
            <Switch
              label={t('showContact')}
              checked={footerConfig.showContactBlock}
              onCheckedChange={(showContactBlock) => patch({ showContactBlock })}
            />
            <TextField
              label={t('supportHours')}
              value={footerConfig.supportHours}
              onChange={(supportHours) => patch({ supportHours })}
            />
            <TextField
              label={t('copyright')}
              hint={t('copyrightHint', { year: '{year}', brand: '{brand}' })}
              value={footerConfig.copyrightText}
              onChange={(copyrightText) => patch({ copyrightText })}
            />
          </InspectorGroup>

          <InspectorGroup title={tChrome('extras')}>
            <Switch
              label={t('showWordmark')}
              hint={t('showWordmarkHint')}
              checked={footerConfig.showGiantWordmark}
              onCheckedChange={(showGiantWordmark) => patch({ showGiantWordmark })}
            />
            <Switch
              label={t('showBackToTop')}
              checked={footerConfig.showBackToTop}
              onCheckedChange={(showBackToTop) => patch({ showBackToTop })}
            />
            <Switch
              label={tChrome('showAdminLink')}
              checked={footerConfig.showAdminLink}
              onCheckedChange={(showAdminLink) => patch({ showAdminLink })}
            />
          </InspectorGroup>
        </>
      ) : (
        <>
          <InspectorGroup title={t('columns')}>
            <Switch
              label={t('autoLocations')}
              checked={footerConfig.autoIncludeLocationsColumn}
              onCheckedChange={(autoIncludeLocationsColumn) => patch({ autoIncludeLocationsColumn })}
            />
            <SortableNestedList<FooterColumn>
              listKey="footer-columns"
              max={MAX_FOOTER_COLUMNS}
              items={footerConfig.columns}
              addLabel={t('addColumn')}
              onAdd={() =>
                setColumns([
                  ...footerConfig.columns,
                  {
                    id: makeChromeId('col'),
                    heading: NEW_COLUMN_HEADING,
                    links: [{ id: makeChromeId('lnk'), ...NEW_COLUMN_LINK }],
                  },
                ])
              }
              onReorder={setColumns}
              onDelete={(index) => setColumns(footerConfig.columns.filter((_, i) => i !== index))}
              renderFields={(col, colIndex) => (
                <div className={studioStackClass}>
                  <TextField
                    label={t('columnHeading')}
                    value={col.heading}
                    onChange={(heading) =>
                      setColumns(footerConfig.columns.map((c, i) => (i === colIndex ? { ...c, heading } : c)))
                    }
                  />
                  <SortableNestedList<FooterLinkItem>
                    listKey={`footer-links-${col.id}`}
                    label={t('links')}
                    max={MAX_FOOTER_LINKS_PER_COLUMN}
                    items={col.links}
                    addLabel={t('addLink')}
                    onAdd={() => setColumnLinks(colIndex, [...col.links, { id: makeChromeId('lnk'), ...NEW_LINK }])}
                    onReorder={(links) => setColumnLinks(colIndex, links)}
                    onDelete={(index) => setColumnLinks(colIndex, col.links.filter((_, i) => i !== index))}
                    renderFields={(link, linkIndex) => (
                      <LinkItemFields
                        item={link}
                        onChange={(change) =>
                          setColumnLinks(
                            colIndex,
                            col.links.map((l, i) => (i === linkIndex ? { ...l, ...change } : l)),
                          )
                        }
                      />
                    )}
                  />
                </div>
              )}
            />
          </InspectorGroup>

          <InspectorGroup title={t('socials')}>
            <p className={hintClass}>{t('socialsHint')}</p>
            {SOCIAL_FIELDS.map(({ key, name, placeholder }) => {
              const value = footerConfig.socials[key];
              const invalid = Boolean(value.trim()) && !sanitizeSocialUrl(value);
              return (
                <div key={key} className={studioStackClass}>
                  <Field label={name} optional>
                    {(ids) => (
                      <TextInput
                        id={ids.id}
                        describedBy={ids.describedBy}
                        type="url"
                        inputMode="url"
                        placeholder={placeholder}
                        value={value}
                        onChange={(e) => patch({ socials: { ...footerConfig.socials, [key]: e.target.value } })}
                      />
                    )}
                  </Field>
                  <LinkCheck state={invalid ? 'bad' : 'none'} bad={t('socialBad')} />
                </div>
              );
            })}
          </InspectorGroup>
        </>
      )}
    </InspectorShell>
  );
}
