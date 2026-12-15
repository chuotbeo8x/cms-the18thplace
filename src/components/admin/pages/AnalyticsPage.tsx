'use client';

import { useEffect, useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { ArrowDownRight, ArrowRight, ArrowUpRight } from 'lucide-react';
import {
  ChoiceGroup,
  EmptyState,
  FormSection,
  PageHeader,
  Panel,
  QueryState,
  useAdminErrorMessage,
} from '@/components/admin/ui';
import { adminFetch } from '@/lib/admin-api';
import {
  ANALYTICS_RANGES,
  changePercent,
  dropOffPercent,
  type AnalyticsRange,
  type AnalyticsReport,
  type AnalyticsTotals,
} from '@/lib/analytics';
import { useAdminWorkspace } from '../workspace/AdminWorkspace';

type CardKey = keyof AnalyticsTotals;
const CARDS: CardKey[] = ['visits', 'pageviews', 'booked', 'contacts'];

interface BarRow {
  id: string;
  label: string;
  value: number;
}

/** Danh sách có thanh ngang: chữ, thanh dài theo số, con số. Một màu, không cần chú thích. */
function BarList({ rows, emptyText }: { rows: BarRow[]; emptyText: string }) {
  const format = useFormatter();
  const max = Math.max(0, ...rows.map((row) => row.value));
  if (rows.length === 0 || max === 0) return <p className="admin-stats-bars__empty">{emptyText}</p>;
  return (
    <ul className="admin-stats-bars">
      {rows.map((row) => (
        <li key={row.id} className="admin-stats-bars__row">
          <span className="admin-stats-bars__label">{row.label}</span>
          <span className="admin-stats-bars__track" aria-hidden="true">
            <span className="admin-stats-bars__fill" style={{ width: `${(row.value / max) * 100}%` }} />
          </span>
          <span className="admin-stats-bars__value">{format.number(row.value)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Số liệu: lượt ghé, nguồn khách, trang xem nhiều, các bước đặt phòng, lượt bấm nhắn tin. */
export function AnalyticsPage() {
  const t = useTranslations('admin.analytics');
  const format = useFormatter();
  const errorMessage = useAdminErrorMessage();
  const { data: workspace } = useAdminWorkspace();
  const [range, setRange] = useState<AnalyticsRange>('7d');
  const [result, setResult] = useState<{
    range: AnalyticsRange;
    reloadKey: number;
    report?: AnalyticsReport;
    error?: unknown;
  } | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    adminFetch<AnalyticsReport>(`/api/admin/analytics?range=${range}`)
      .then((report) => active && setResult({ range, reloadKey, report }))
      .catch((error: unknown) => active && setResult({ range, reloadKey, error }));
    return () => {
      active = false;
    };
  }, [range, reloadKey]);

  const loading = !result || result.range !== range || result.reloadKey !== reloadKey;
  const report = !loading ? result.report : undefined;
  const loadError = !loading && result.error ? errorMessage(result.error) : null;

  function pageLabel(path: string): string {
    if (path === '/') return t('pages.home');
    if (path === '/phong') return t('pages.rooms');
    if (path === '/bai-viet') return t('pages.posts');
    const [, section, slug] = path.split('/');
    if (!slug) return path;
    const catalog = workspace?.catalog;
    if (section === 'phong') {
      return catalog?.spaces.find((space) => space.slug === slug)?.displayName ?? t('pages.room', { slug });
    }
    if (section === 'bai-viet') {
      return catalog?.posts.find((post) => post.slug === slug)?.title ?? t('pages.post', { slug });
    }
    const location = catalog?.locations.find((loc) => loc.code.toLowerCase() === slug);
    return location?.name ?? t('pages.location', { code: slug.toUpperCase() });
  }

  function changeLine(current: number, previous: number) {
    const period = t(`previous.${range}`);
    const percent = changePercent(current, previous);
    if (percent === null) return { tone: 'flat', icon: null, text: t('change.none', { period }) };
    if (percent > 0) return { tone: 'up', icon: ArrowUpRight, text: t('change.up', { percent, period }) };
    if (percent < 0) return { tone: 'down', icon: ArrowDownRight, text: t('change.down', { percent: -percent, period }) };
    return { tone: 'flat', icon: ArrowRight, text: t('change.same', { period }) };
  }

  const current = report?.current;
  const showDashboard = Boolean(
    report && (report.hasData || Object.values(report.previous).some((value) => value > 0)),
  );

  return (
    <>
      <PageHeader title={t('title')} description={t('description')} />
      <ChoiceGroup<AnalyticsRange>
        label={t('rangeLabel')}
        value={range}
        options={ANALYTICS_RANGES.map((value) => ({ value, label: t(`ranges.${value}`) }))}
        onValueChange={setRange}
      />
      <QueryState
        loading={loading}
        error={loadError}
        onRetry={() => setReloadKey((n) => n + 1)}
        skeletonLines={6}
      >
        {report && current ? (
          showDashboard ? (
            <div className="admin-stats">
              <ul className="admin-stats__cards">
                {CARDS.map((key) => {
                  const change = changeLine(current.totals[key], report.previous[key]);
                  const Icon = change.icon;
                  return (
                    <li key={key} className="admin-stats__card">
                      <span className="admin-stats__card-label">{t(`cards.${key}`)}</span>
                      <span className="admin-stats__card-value">{format.number(current.totals[key])}</span>
                      <span className={`admin-stats__change admin-stats__change--${change.tone}`}>
                        {Icon ? <Icon size={16} aria-hidden="true" /> : null}
                        {change.text}
                      </span>
                    </li>
                  );
                })}
              </ul>

              <div className="admin-stats__grid">
                <Panel>
                  <FormSection title={t('sourcesTitle')} description={t('sourcesText')}>
                    <BarList
                      emptyText={t('noRows')}
                      rows={current.sources.map((row) => ({
                        id: row.source,
                        label: t(`sources.${row.source}`),
                        value: row.visits,
                      }))}
                    />
                  </FormSection>
                  {current.campaigns.length > 0 ? (
                    <FormSection title={t('campaignsTitle')} description={t('campaignsText')}>
                      <BarList
                        emptyText={t('noRows')}
                        rows={current.campaigns.map((row) => ({ id: row.name, label: row.name, value: row.visits }))}
                      />
                    </FormSection>
                  ) : null}
                </Panel>

                <Panel>
                  <FormSection title={t('pagesTitle')}>
                    <BarList
                      emptyText={t('noRows')}
                      rows={current.topPages.map((row) => ({ id: row.path, label: pageLabel(row.path), value: row.views }))}
                    />
                  </FormSection>
                </Panel>

                <Panel>
                  <FormSection title={t('funnelTitle')} description={t('funnelText')}>
                    <ol className="admin-stats-funnel">
                      {current.funnel.map((row, index) => {
                        const next = current.funnel[index + 1];
                        const drop = next ? dropOffPercent(row.count, next.count) : null;
                        return (
                          <li key={row.step} className="admin-stats-funnel__step">
                            <span className="admin-stats-funnel__label">{t(`funnel.${row.step}`)}</span>
                            <span className="admin-stats-funnel__value">{format.number(row.count)}</span>
                            {drop !== null ? (
                              <span className="admin-stats-funnel__drop">{t('dropOff', { percent: drop })}</span>
                            ) : null}
                          </li>
                        );
                      })}
                    </ol>
                    <p className="admin-stats__note">{t('bookErrors', { count: current.bookErrors })}</p>
                  </FormSection>
                </Panel>

                <Panel>
                  <FormSection title={t('contactsTitle')} description={t('contactsText')}>
                    <BarList
                      emptyText={t('noRows')}
                      rows={current.contacts.map((row) => ({
                        id: row.channel,
                        label: t(`contacts.${row.channel}`),
                        value: row.clicks,
                      }))}
                    />
                  </FormSection>
                  <FormSection title={t('devicesTitle')}>
                    <BarList
                      emptyText={t('noRows')}
                      rows={current.devices.map((row) => ({
                        id: row.device,
                        label: t(`devices.${row.device}`),
                        value: row.visits,
                      }))}
                    />
                  </FormSection>
                </Panel>
              </div>
              <p className="admin-stats__note">{t('footnote')}</p>
            </div>
          ) : (
            <EmptyState title={t('empty')} description={t('emptyText')} />
          )
        ) : null}
      </QueryState>
    </>
  );
}
