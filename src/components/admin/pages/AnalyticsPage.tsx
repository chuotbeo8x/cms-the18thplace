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
  cardClass,
  cx,
  footnoteClass,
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
  if (rows.length === 0 || max === 0) return <p className="text-sm text-stone-500">{emptyText}</p>;
  return (
    <ul className="grid gap-2">
      {rows.map((row) => (
        <li key={row.id} className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)_auto] items-center gap-3 text-sm">
          <span className="truncate text-stone-900">{row.label}</span>
          <span className="block h-2" aria-hidden="true">
            <span className="block h-full min-w-1 rounded-r bg-emerald-700" style={{ width: `${(row.value / max) * 100}%` }} />
          </span>
          <span className="text-right font-semibold text-stone-900 tabular-nums">{format.number(row.value)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Số liệu: lượt ghé, nguồn khách, trang xem nhiều, các bước đặt phòng, lượt bấm nhắn tin. */
const CHANGE_TONE = { up: 'text-green-700', down: 'text-red-700', flat: 'text-stone-500' } as const;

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
    if (percent === null) return { tone: 'flat' as const, icon: null, text: t('change.none', { period }) };
    if (percent > 0) return { tone: 'up' as const, icon: ArrowUpRight, text: t('change.up', { percent, period }) };
    if (percent < 0) return { tone: 'down' as const, icon: ArrowDownRight, text: t('change.down', { percent: -percent, period }) };
    return { tone: 'flat' as const, icon: ArrowRight, text: t('change.same', { period }) };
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
            <div className="mt-6 grid gap-6">
              <ul className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(11rem,1fr))]">
                {CARDS.map((key) => {
                  const change = changeLine(current.totals[key], report.previous[key]);
                  const Icon = change.icon;
                  return (
                    <li key={key} className={cx(cardClass, 'grid gap-1 p-4')}>
                      <span className="text-sm text-stone-500">{t(`cards.${key}`)}</span>
                      <span className="text-2xl font-semibold text-stone-900 tabular-nums">{format.number(current.totals[key])}</span>
                      <span className={cx('inline-flex items-center gap-1 text-xs', CHANGE_TONE[change.tone])}>
                        {Icon ? <Icon size={16} aria-hidden="true" /> : null}
                        {change.text}
                      </span>
                    </li>
                  );
                })}
              </ul>

              <div className="grid items-start gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(20rem,100%),1fr))]">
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
                    <ol className="grid gap-3">
                      {current.funnel.map((row, index) => {
                        const next = current.funnel[index + 1];
                        const drop = next ? dropOffPercent(row.count, next.count) : null;
                        return (
                          <li key={row.step} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 border-b border-stone-200 pb-3 text-sm">
                            <span>
                              <span className="text-stone-500">{index + 1}. </span>
                              {t(`funnel.${row.step}`)}
                            </span>
                            <span className="text-right font-semibold text-stone-900 tabular-nums">{format.number(row.count)}</span>
                            {drop !== null ? (
                              <span className="col-span-full text-xs text-stone-500">{t('dropOff', { percent: drop })}</span>
                            ) : null}
                          </li>
                        );
                      })}
                    </ol>
                    <p className={footnoteClass}>{t('bookErrors', { count: current.bookErrors })}</p>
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
              <p className={footnoteClass}>{t('footnote')}</p>
            </div>
          ) : (
            <EmptyState title={t('empty')} description={t('emptyText')} />
          )
        ) : null}
      </QueryState>
    </>
  );
}
