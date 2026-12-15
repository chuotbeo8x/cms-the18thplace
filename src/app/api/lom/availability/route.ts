import { NextResponse } from 'next/server';
import { extractVisitorIp, handleGatewayError, jsonError } from '@/lib/api-utils';
import { isValidIsoDate } from '@/lib/format';
import { fetchLomAvailability } from '@/lib/lom-client';

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const locationId = url.searchParams.get('locationId')?.trim() ?? '';
    const checkIn = url.searchParams.get('checkIn')?.trim() ?? '';
    const checkOut = url.searchParams.get('checkOut')?.trim() ?? '';
    const rawGuests = url.searchParams.get('guests') ?? '1';
    const guestCount = Number(rawGuests);
    const voucherCode = url.searchParams.get('voucherCode')?.trim() || null;

    if (
      !locationId ||
      !isValidIsoDate(checkIn) ||
      !isValidIsoDate(checkOut) ||
      checkOut <= checkIn ||
      !Number.isInteger(guestCount) ||
      guestCount < 1 ||
      guestCount > 50
    ) {
      return jsonError('invalid_availability_request', 400, 'Thiếu cơ sở, ngày lưu trú hoặc số khách hợp lệ.');
    }

    const clientIp = extractVisitorIp(req);
    const result = await fetchLomAvailability(
      {
        locationId,
        checkIn,
        checkOut,
        guestCount,
        voucherCode,
      },
      { clientIp },
    );
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    return handleGatewayError(err);
  }
}
