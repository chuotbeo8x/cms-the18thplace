import { NextResponse } from 'next/server';
import { extractVisitorIp, handleGatewayError, jsonError } from '@/lib/api-utils';
import { isValidIsoDate } from '@/lib/format';
import { createLomBooking } from '@/lib/lom-client';

export async function POST(req: Request) {
  try {
    const idempotencyKey = req.headers.get('idempotency-key')?.trim() ?? '';
    if (idempotencyKey.length < 8 || idempotencyKey.length > 128 || /\s/.test(idempotencyKey)) {
      return jsonError('invalid_idempotency_key', 400, 'Thiếu hoặc sai định dạng mã Idempotency-Key.');
    }

    let body: Record<string, unknown>;
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      return jsonError('invalid_booking_request', 400, 'Dữ liệu đặt phòng chưa hợp lệ.');
    }

    const locationId = typeof body.locationId === 'string' ? body.locationId.trim() : '';
    const spaceIds = Array.isArray(body.spaceIds)
      ? body.spaceIds.filter((s): s is string => typeof s === 'string' && s.trim() !== '')
      : [];
    const checkIn = typeof body.checkIn === 'string' ? body.checkIn.trim() : '';
    const checkOut = typeof body.checkOut === 'string' ? body.checkOut.trim() : '';
    const guestCount = Number(body.guestCount ?? 1);
    const customerName = typeof body.customerName === 'string' ? body.customerName.trim() : '';
    const customerPhone = typeof body.customerPhone === 'string' ? body.customerPhone.trim() : '';

    if (
      !locationId ||
      spaceIds.length === 0 ||
      spaceIds.length > 20 ||
      !isValidIsoDate(checkIn) ||
      !isValidIsoDate(checkOut) ||
      checkOut <= checkIn ||
      !Number.isInteger(guestCount) ||
      guestCount < 1 ||
      guestCount > 50 ||
      !customerName ||
      !customerPhone
    ) {
      return jsonError('invalid_booking_request', 400, 'Vui lòng điền đầy đủ họ tên, số điện thoại, phòng, ngày lưu trú và số khách hợp lệ.');
    }

    const clientIp = extractVisitorIp(req);
    const result = await createLomBooking(
      {
        locationId,
        spaceIds,
        checkIn,
        checkOut,
        guestCount,
        customerName,
        customerPhone,
        customerEmail: typeof body.customerEmail === 'string' ? body.customerEmail.trim() || null : null,
        specialRequests: typeof body.specialRequests === 'string' ? body.specialRequests.trim() || null : null,
        voucherCode: typeof body.voucherCode === 'string' ? body.voucherCode.trim() || null : null,
        turnstileToken: typeof body.turnstileToken === 'string' ? body.turnstileToken.trim() : undefined,
        websiteUrl: typeof body.websiteUrl === 'string' ? body.websiteUrl.trim() : undefined,
      },
      idempotencyKey,
      { clientIp },
    );

    return NextResponse.json(result, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    return handleGatewayError(err);
  }
}
