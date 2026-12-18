'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { RotateCcw } from 'lucide-react';
import { Button, ChoiceGroup, Field, ImageInput, Select, Switch, rangeClass } from '@/components/admin/ui';
import {
  HEADER_LAYOUT_IDS,
  HEADER_SURFACE_MODES,
  MAX_HEADER_NAV_ITEMS,
  type HeaderNavItem,
  type HeaderSurfaceMode,
  type SiteHeaderConfig,
} from '@/lib/chrome-config';
import { HrefField, InspectorGroup, LinkItemFields, makeChromeId, TextField } from './chrome-fields';
import { InspectorShell } from './InspectorShell';
import { SortableNestedList } from './SortableNestedList';

interface HeaderInspectorPanelProps {
  headerConfig: SiteHeaderConfig;
  onChangeHeaderConfig: (next: SiteHeaderConfig) => void;
  onResetDefault: () => void;
}

type HeaderTab = 'layout' | 'brand';
type ButtonStyle = SiteHeaderConfig['cta']['style'];

const BUTTON_STYLES: ButtonStyle[] = ['primary', 'accent', 'outline'];
const LOGO_HEIGHT = { min: 24, max: 64 };
/** Nội dung mẫu của mục menu mới: là chữ trên web của cơ sở, người dùng sửa lại ngay. */
const NEW_NAV_ITEM = { label: 'Mục mới', href: '/phong' };

export function HeaderInspectorPanel({ headerConfig, onChangeHeaderConfig, onResetDefault }: HeaderInspectorPanelProps) {
  const t = useTranslations('admin.studio.header');
  const tChrome = useTranslations('admin.studio.chrome');
  const [tab, setTab] = useState<HeaderTab>('layout');

  function patch(partial: Partial<SiteHeaderConfig>) {
    onChangeHeaderConfig({ ...headerConfig, ...partial });
  }

  function setNavItems(navItems: HeaderNavItem[]) {
    patch({ navItems });
  }

  const resetButton = (
    <Button size="sm" variant="ghost" iconOnly icon={<RotateCcw size={16} aria-hidden="true" />} onClick={onResetDefault}>
      {tChrome('reset')}
    </Button>
  );

  return (
    <InspectorShell<HeaderTab>
      ariaLabel={t('aria')}
      title={t('title')}
      description={t('description')}
      actions={resetButton}
      tabs={[
        { key: 'layout', label: t('tabLayout') },
        { key: 'brand', label: t('tabBrand') },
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
              value={headerConfig.layout}
              options={HEADER_LAYOUT_IDS.map((id) => ({
                value: id,
                label: t(`layouts.${id}.name`),
                description: t(`layouts.${id}.description`),
              }))}
              onValueChange={(layout) => patch({ layout })}
            />
            <Field label={t('surface.label')}>
              {(ids) => (
                <Select
                  id={ids.id}
                  describedBy={ids.describedBy}
                  value={headerConfig.surfaceMode}
                  options={HEADER_SURFACE_MODES.map((mode) => ({ value: mode, label: t(`surface.${mode}`) }))}
                  onChange={(e) => patch({ surfaceMode: e.target.value as HeaderSurfaceMode })}
                />
              )}
            </Field>
            <Switch label={t('sticky')} checked={headerConfig.sticky} onCheckedChange={(sticky) => patch({ sticky })} />
          </InspectorGroup>

          <InspectorGroup title={t('menu')}>
            <Switch
              label={t('autoLocations')}
              checked={headerConfig.autoIncludeLocations}
              onCheckedChange={(autoIncludeLocations) => patch({ autoIncludeLocations })}
            />
            <SortableNestedList<HeaderNavItem>
              listKey="header-nav"
              max={MAX_HEADER_NAV_ITEMS}
              items={headerConfig.navItems}
              addLabel={t('addMenuItem')}
              onAdd={() => setNavItems([...headerConfig.navItems, { id: makeChromeId('nav'), ...NEW_NAV_ITEM }])}
              onReorder={setNavItems}
              onDelete={(index) => setNavItems(headerConfig.navItems.filter((_, i) => i !== index))}
              renderFields={(item, index) => (
                <LinkItemFields
                  item={item}
                  onChange={(change) =>
                    setNavItems(headerConfig.navItems.map((nav, i) => (i === index ? { ...nav, ...change } : nav)))
                  }
                />
              )}
            />
          </InspectorGroup>
        </>
      ) : (
        <>
          <InspectorGroup title={tChrome('logo')}>
            <Field label={tChrome('logo')} hint={tChrome('logoHint')} optional>
              {(ids) => (
                <ImageInput
                  id={ids.id}
                  describedBy={ids.describedBy}
                  folder="blocks"
                  value={headerConfig.logoUrl}
                  onChange={(logoUrl) => patch({ logoUrl })}
                />
              )}
            </Field>
            {headerConfig.logoUrl ? (
              <>
                <TextField label={t('logoAlt')} value={headerConfig.logoAlt} onChange={(logoAlt) => patch({ logoAlt })} />
                <Field label={t('logoHeight', { value: headerConfig.logoHeightPx })}>
                  {(ids) => (
                    <input
                      id={ids.id}
                      aria-describedby={ids.describedBy}
                      className={rangeClass}
                      type="range"
                      min={LOGO_HEIGHT.min}
                      max={LOGO_HEIGHT.max}
                      value={headerConfig.logoHeightPx}
                      onChange={(e) => patch({ logoHeightPx: Number(e.target.value) })}
                    />
                  )}
                </Field>
              </>
            ) : null}
            <Switch
              label={t('showTagline')}
              checked={headerConfig.showTagline}
              onCheckedChange={(showTagline) => patch({ showTagline })}
            />
          </InspectorGroup>

          <InspectorGroup title={t('button.title')}>
            <Switch
              label={t('button.enabled')}
              checked={headerConfig.cta.enabled}
              onCheckedChange={(enabled) => patch({ cta: { ...headerConfig.cta, enabled } })}
            />
            {headerConfig.cta.enabled ? (
              <>
                <TextField
                  label={t('button.label')}
                  value={headerConfig.cta.label}
                  onChange={(label) => patch({ cta: { ...headerConfig.cta, label } })}
                />
                <HrefField value={headerConfig.cta.href} onChange={(href) => patch({ cta: { ...headerConfig.cta, href } })} />
                <ChoiceGroup<ButtonStyle>
                  label={t('button.style')}
                  value={headerConfig.cta.style}
                  options={BUTTON_STYLES.map((style) => ({ value: style, label: t(`button.${style}`) }))}
                  onValueChange={(style) => patch({ cta: { ...headerConfig.cta, style } })}
                />
              </>
            ) : null}
          </InspectorGroup>

          <InspectorGroup title={t('notice.title')}>
            <Switch
              label={t('notice.enabled')}
              hint={t('notice.enabledHint')}
              checked={headerConfig.announcement.enabled}
              onCheckedChange={(enabled) => patch({ announcement: { ...headerConfig.announcement, enabled } })}
            />
            {headerConfig.announcement.enabled || headerConfig.layout === 'two_tier_announcement' ? (
              <>
                <TextField
                  label={t('notice.badge')}
                  value={headerConfig.announcement.badge}
                  onChange={(badge) => patch({ announcement: { ...headerConfig.announcement, badge } })}
                />
                <TextField
                  label={t('notice.text')}
                  multiline
                  value={headerConfig.announcement.text}
                  onChange={(text) => patch({ announcement: { ...headerConfig.announcement, text } })}
                />
                <TextField
                  label={t('notice.linkLabel')}
                  value={headerConfig.announcement.linkLabel}
                  onChange={(linkLabel) => patch({ announcement: { ...headerConfig.announcement, linkLabel } })}
                />
                <HrefField
                  value={headerConfig.announcement.linkHref}
                  onChange={(linkHref) => patch({ announcement: { ...headerConfig.announcement, linkHref } })}
                />
              </>
            ) : null}
          </InspectorGroup>

          <InspectorGroup title={tChrome('extras')}>
            <Switch label={t('showPhone')} checked={headerConfig.showPhone} onCheckedChange={(showPhone) => patch({ showPhone })} />
            <Switch
              label={tChrome('showAdminLink')}
              checked={headerConfig.showAdminLink}
              onCheckedChange={(showAdminLink) => patch({ showAdminLink })}
            />
          </InspectorGroup>
        </>
      )}
    </InspectorShell>
  );
}
