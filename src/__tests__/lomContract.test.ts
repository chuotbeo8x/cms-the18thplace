/**
 * Hợp đồng giữa website (CMS) và cổng đặt phòng LOM, đợt 3 của bộ test ma trận LOM.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/headers', () => ({
  headers: vi.fn(async () => new Headers({ 'x-forwarded-for': '203.0.113.7' })),
}));

import { bookingRetryPlan } from '@/lib/booking-retry';
import { bookingTimezone, todayIsoInTz } from '@/lib/format';
import { loadStorefrontData } from '@/lib/page-data';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('Gửi lại đơn đặt phòng sau khi báo lỗi', () => {
  it('giữ mã chống trùng khi LOM trả lời chậm, để lần gửi lại nhận về đúng đơn cũ', () => {
    expect(bookingRetryPlan(504, 'lom_timeout')).toEqual({ newIdempotencyKey: false, resetTurnstile: false });
    expect(bookingRetryPlan(0)).toEqual({ newIdempotencyKey: false, resetTurnstile: false });
  });

  it('khi mã xác minh đã dùng ở lần gửi trước, chỉ làm mới ô xác minh và giữ mã chống trùng', () => {
    expect(bookingRetryPlan(403, 'turnstile_verification_failed')).toEqual({
      newIdempotencyKey: false,
      resetTurnstile: true,
    });
    expect(bookingRetryPlan(400, 'turnstile_required')).toEqual({ newIdempotencyKey: false, resetTurnstile: true });
    expect(bookingRetryPlan(429, 'rate_limited').newIdempotencyKey).toBe(false);
  });

  it('chỉ đổi mã chống trùng khi LOM báo mã này đã dùng cho đơn khác', () => {
    expect(bookingRetryPlan(409, 'idempotency_conflict')).toEqual({ newIdempotencyKey: true, resetTurnstile: true });
  });
});

describe('Ngày "hôm nay" của thanh tìm phòng', () => {
  const locations = [
    { code: 'HN', timezone: 'Asia/Ho_Chi_Minh' },
    { code: 'LA', timezone: 'America/Los_Angeles' },
  ];

  it('tính theo múi giờ của cơ sở được chọn sẵn, giống cách LOM tính', () => {
    expect(bookingTimezone(locations, 'la')).toBe('America/Los_Angeles');
    expect(bookingTimezone(locations, null)).toBe('Asia/Ho_Chi_Minh');
    expect(bookingTimezone([], 'HN')).toBe('Asia/Ho_Chi_Minh');

    // 23:30 giờ quốc tế ngày 18/12: ở Việt Nam đã sang 19/12, ở Los Angeles vẫn là 18/12.
    const now = new Date('2026-12-18T23:30:00Z');
    expect(todayIsoInTz(bookingTimezone(locations, 'HN'), now)).toBe('2026-12-19');
    expect(todayIsoInTz(bookingTimezone(locations, 'LA'), now)).toBe('2026-12-18');
  });
});

describe('Mỗi khách có hạn mức xem riêng ở LOM', () => {
  it('khi mở trang, CMS gửi kèm IP của khách lúc lấy danh sách phòng', async () => {
    vi.stubEnv('LOM_API_BASE', 'https://lom.test/public-booking');
    vi.stubEnv('LOM_PROXY_SECRET', 'proxy-secret-for-tests');
    vi.stubEnv('CMS_DEMO_LOM_SNAPSHOT', 'false');
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (String(input).startsWith('https://lom.test/')) {
        return new Response(JSON.stringify({ generatedAt: '', catalogVersion: '1', locations: [] }), { status: 200 });
      }
      throw new Error(`unexpected fetch ${String(input)}`);
    });

    await loadStorefrontData({ locationCode: 'HN' });

    const catalogCall = fetchSpy.mock.calls.find(([url]) => String(url).includes('/catalog'));
    expect(catalogCall).toBeDefined();
    const sent = new Headers((catalogCall![1] as RequestInit).headers);
    expect(sent.get('x-lom-client-ip')).toBe('203.0.113.7');
  });
});
