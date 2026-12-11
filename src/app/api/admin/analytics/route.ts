import { NextResponse } from 'next/server';
import { jsonError, requireAdminOr401 } from '@/lib/api-utils';
import { isAnalyticsRange } from '@/lib/analytics';
import { getAnalyticsReport, pruneOldAnalytics } from '@/lib/analytics-store';

export async function GET(req: Request) {
  const denied = requireAdminOr401(req);
  if (denied) return denied;

  const range = new URL(req.url).searchParams.get('range') ?? '7d';
  if (!isAnalyticsRange(range)) {
    return jsonError('invalid_range', 400, 'Khoảng thời gian không hợp lệ.');
  }

  try {
    const report = await getAnalyticsReport(range);
    // Dọn số quá 13 tháng; lỗi ở đây không ảnh hưởng báo cáo.
    pruneOldAnalytics().catch((err) => console.error('[cms] Failed to prune analytics:', err));
    return NextResponse.json(report, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    console.error('[cms] Failed to read analytics:', err);
    return jsonError('analytics_unavailable', 500, 'Chưa đọc được số liệu. Bạn thử lại sau.');
  }
}
