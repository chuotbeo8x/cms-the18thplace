import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  ANALYTICS_RETENTION_DAYS,
  analyticsDayKey,
  applyIncrements,
  dayRange,
  emptyDailyAnalytics,
  FORBIDDEN_ANALYTICS_KEYS,
  parseDailyAnalytics,
  rangeLength,
  shiftDayKey,
  summarizeAnalytics,
  totalsOf,
  type AnalyticsRange,
  type AnalyticsReport,
  type CounterIncrement,
  type DailyAnalytics,
} from './analytics';
import { getFirestoreDb } from './firebase-admin';

/** Mỗi ngày một tài liệu, mã tài liệu là ngày YYYY-MM-DD theo giờ Việt Nam. */
export const ANALYTICS_COLLECTION = 'cms_analytics_daily';
const MAX_DAILY_PAGES = 200;
const MAX_DAILY_CAMPAIGNS = 100;

// ---------------------------------------------------------------------------
// Kho trên máy (khi chưa cấu hình Firebase): một tệp JSON cạnh tệp nội dung.

function getAnalyticsFilePath(): string {
  const dataFile = process.env.CMS_DATA_FILE?.trim();
  const dir = dataFile ? path.dirname(path.resolve(dataFile)) : path.join(process.cwd(), 'data');
  return path.join(dir, 'cms-analytics.json');
}

async function readAnalyticsFile(): Promise<Record<string, DailyAnalytics>> {
  try {
    const raw = JSON.parse(await fs.readFile(getAnalyticsFilePath(), 'utf8')) as Record<string, unknown>;
    const out: Record<string, DailyAnalytics> = {};
    for (const [day, value] of Object.entries(raw)) out[day] = parseDailyAnalytics(value);
    return out;
  } catch {
    return {};
  }
}

async function writeAnalyticsFile(data: Record<string, DailyAnalytics>): Promise<void> {
  const filePath = getAnalyticsFilePath();
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.${crypto.randomUUID()}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(data), 'utf8');
  await fs.rename(tempPath, filePath);
}

// Ghi tuần tự trên máy để hai lượt đếm cùng lúc không đè nhau.
let fileQueue: Promise<unknown> = Promise.resolve();

// ---------------------------------------------------------------------------

/** Cộng các bộ đếm của một sự kiện vào ngày `dayKey`. Firestore: đúng một lần ghi. */
export async function recordAnalytics(increments: CounterIncrement[], dayKey = analyticsDayKey()): Promise<void> {
  if (increments.length === 0) return;
  const db = await getFirestoreDb();
  if (db) {
    const { FieldValue } = await import('firebase-admin/firestore');
    const update: Record<string, unknown> = {};
    for (const inc of increments) {
      if ('key' in inc) {
        if (FORBIDDEN_ANALYTICS_KEYS.has(inc.key)) continue;
        let group = update[inc.field] as Record<string, unknown> | undefined;
        if (!group) {
          group = Object.create(null) as Record<string, unknown>;
          update[inc.field] = group;
        }
        group[inc.key] = FieldValue.increment(1);
      } else {
        update[inc.field] = FieldValue.increment(1);
      }
    }
    // Chuyển từng map về plain object sau khi kiểm tra key để @google-cloud/firestore nhận đúng PlainObject.
    for (const field of ['pages', 'campaigns', 'sources', 'devices', 'funnel', 'contacts'] as const) {
      if (update[field]) {
        update[field] = Object.assign({}, update[field]);
      }
    }
    if (Object.keys(update).length === 0) return;
    // set + merge nhận tên mục chứa "/" hay "." như một tên, không hiểu thành đường dẫn con.
    await db.collection(ANALYTICS_COLLECTION).doc(dayKey).set(update, { merge: true });
    return;
  }

  const run = fileQueue.then(async () => {
    const data = await readAnalyticsFile();
    const existing = data[dayKey] ?? emptyDailyAnalytics();
    const filtered = increments.filter((inc) => {
      if (!('key' in inc)) return true;
      if (FORBIDDEN_ANALYTICS_KEYS.has(inc.key)) return false;
      if (inc.field === 'pages') {
        return Object.hasOwn(existing.pages, inc.key) || Object.keys(existing.pages).length < MAX_DAILY_PAGES;
      }
      if (inc.field === 'campaigns') {
        return Object.hasOwn(existing.campaigns, inc.key) || Object.keys(existing.campaigns).length < MAX_DAILY_CAMPAIGNS;
      }
      return true;
    });
    data[dayKey] = applyIncrements(existing, filtered);
    const cutoff = shiftDayKey(dayKey, -ANALYTICS_RETENTION_DAYS);
    for (const day of Object.keys(data)) if (day < cutoff) delete data[day];
    await writeAnalyticsFile(data);
  });
  fileQueue = run.catch(() => undefined);
  await run;
}

/** Đọc bản tổng của các ngày, ngày chưa có số trả bản rỗng. Giữ đúng thứ tự `days`. */
export async function readAnalyticsDays(days: string[]): Promise<DailyAnalytics[]> {
  if (days.length === 0) return [];
  const db = await getFirestoreDb();
  if (db) {
    const collection = db.collection(ANALYTICS_COLLECTION);
    const snaps = await db.getAll(...days.map((day) => collection.doc(day)));
    return snaps.map((snap) => (snap.exists ? parseDailyAnalytics(snap.data()) : emptyDailyAnalytics()));
  }
  const data = await readAnalyticsFile();
  return days.map((day) => data[day] ?? emptyDailyAnalytics());
}

/** Xoá số của những ngày quá 13 tháng. Gọi khi người quản trị mở trang Số liệu, mỗi lần xoá tối đa 100 ngày. */
export async function pruneOldAnalytics(today = analyticsDayKey()): Promise<void> {
  const db = await getFirestoreDb();
  if (!db) return; // Kho trên máy tự dọn khi ghi.
  const { FieldPath } = await import('firebase-admin/firestore');
  const cutoff = shiftDayKey(today, -ANALYTICS_RETENTION_DAYS);
  const old = await db
    .collection(ANALYTICS_COLLECTION)
    .where(FieldPath.documentId(), '<', cutoff)
    .limit(100)
    .get();
  if (old.empty) return;
  const batch = db.batch();
  old.docs.forEach((doc) => batch.delete(doc.ref));
  await batch.commit();
}

/** Báo cáo cho trang Số liệu: kỳ đang xem và kỳ ngay trước đó, cùng độ dài. */
export async function getAnalyticsReport(range: AnalyticsRange, today = analyticsDayKey()): Promise<AnalyticsReport> {
  const length = rangeLength(range);
  const currentDays = dayRange(today, length);
  const previousDays = dayRange(shiftDayKey(today, -length), length);
  const all = await readAnalyticsDays([...previousDays, ...currentDays]);
  const previous = all.slice(0, length);
  const current = all.slice(length);
  const previousTotals = totalsOf(previous);
  const summary = summarizeAnalytics(current);
  return {
    range,
    from: currentDays[0],
    to: today,
    current: summary,
    previous: previousTotals,
    hasData: all.some((day) => day.pageviews > 0 || day.visits > 0 || day.bookErrors > 0 || Object.keys(day.funnel).length > 0 || Object.keys(day.contacts).length > 0),
  };
}
