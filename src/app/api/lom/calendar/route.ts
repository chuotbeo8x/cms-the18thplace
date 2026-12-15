import { NextResponse } from 'next/server';
import { extractVisitorIp, handleGatewayError, jsonError } from '@/lib/api-utils';
import { isValidIsoDate } from '@/lib/format';
import { fetchLomSpaceCalendar } from '@/lib/lom-client';

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const locationId = url.searchParams.get('locationId')?.trim() ?? '';
    const spaceId = url.searchParams.get('spaceId')?.trim() ?? '';
    const from = url.searchParams.get('from')?.trim() ?? '';
    const to = url.searchParams.get('to')?.trim() ?? '';
    if (!locationId || !spaceId || !isValidIsoDate(from) || !isValidIsoDate(to) || to <= from) {
      return jsonError('invalid_calendar_request', 400, 'Thiếu thông tin phòng hoặc khoảng ngày xem lịch hợp lệ.');
    }
    const clientIp = extractVisitorIp(req);
    const calendar = await fetchLomSpaceCalendar({ locationId, spaceId, from, to }, { clientIp });
    return NextResponse.json(calendar, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    return handleGatewayError(err);
  }
}
