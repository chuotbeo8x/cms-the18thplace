import { NextResponse } from 'next/server';
import { extractVisitorIp, handleGatewayError, jsonError } from '@/lib/api-utils';
import { isValidIsoDate } from '@/lib/format';
import { quoteLomBooking } from '@/lib/lom-client';

export async function POST(req: Request) {
  try {
    let body: Record<string, unknown>;
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      return jsonError('invalid_booking_request', 400, 'Nội dung báo giá không hợp lệ.');
    }

    const locationId = typeof body.locationId === 'string' ? body.locationId.trim() : '';
    const spaceIds = Array.isArray(body.spaceIds)
      ? body.spaceIds.filter((s): s is string => typeof s === 'string' && s.trim() !== '')
      : [];
    const checkIn = typeof body.checkIn === 'string' ? body.checkIn.trim() : '';
    const checkOut = typeof body.checkOut === 'string' ? body.checkOut.trim() : '';
    const guestCount = Number(body.guestCount ?? 1);
    const voucherCode = typeof body.voucherCode === 'string' && body.voucherCode.trim()
      ? body.voucherCode.trim()
      : null;

    if (
      !locationId ||
      spaceIds.length === 0 ||
      spaceIds.length > 20 ||
      !isValidIsoDate(checkIn) ||
      !isValidIsoDate(checkOut) ||
      checkOut <= checkIn ||
      !Number.isInteger(guestCount) ||
      guestCount < 1 ||
      guestCount > 50
    ) {
      return jsonError('invalid_booking_request', 400, 'Vui lòng chọn cơ sở, phòng, ngày nhận/trả và số khách hợp lệ.');
    }

    const clientIp = extractVisitorIp(req);
    const data = await quoteLomBooking(
      {
        locationId,
        spaceIds,
        checkIn,
        checkOut,
        guestCount,
        voucherCode,
      },
      { clientIp },
    );
    return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    return handleGatewayError(err);
  }
}
