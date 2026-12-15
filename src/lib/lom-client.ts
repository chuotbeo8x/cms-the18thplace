import { isValidIpAddress } from './api-utils';
import { isValidIsoDate } from './format';
import type {
  LomAvailabilityResponse,
  LomBookingConfirmation,
  LomCatalogLocation,
  LomCatalogResponse,
  LomCatalogSpace,
  LomNightlyBreakdownItem,
  LomQuoteResult,
  LomSpaceCalendarResponse,
} from './types';

export class LomGatewayError extends Error {
  constructor(
    public readonly code: string,
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'LomGatewayError';
  }
}

export interface LomClientOptions {
  apiBase?: string;
  defaultLocationCode?: string;
  allowDemoFallback?: boolean;
  clientIp?: string | null;
  proxySecret?: string;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LOCKED_LOCATION_CACHE_TTL_MS = 60_000;
const lockedLocationIdCache = new Map<string, { locationId: string; expiresAt: number }>();
const LOM_FETCH_TIMEOUT_MS = 10_000;
const MAX_STAY_NIGHTS = 90;
const MAX_CALENDAR_DAYS = 180;
const MAX_DEMO_IDEMPOTENCY_ENTRIES = 500;

export const DEMO_LOCATION_HN_ID = '11111111-1111-4111-8111-111111111101';
export const DEMO_LOCATION_DL_ID = '11111111-1111-4111-8111-111111111102';
export const DEMO_SPACE_HN_101_ID = '22222222-2222-4222-8222-222222222101';
export const DEMO_SPACE_HN_102_ID = '22222222-2222-4222-8222-222222222102';
export const DEMO_SPACE_DL_201_ID = '22222222-2222-4222-8222-222222222201';

export function getLockedLocationCode(options?: LomClientOptions): string | null {
  const rawLoc = options?.defaultLocationCode ?? process.env.LOM_LOCATION_CODE ?? '';
  const trimmed = rawLoc.trim().toUpperCase();
  return trimmed || null;
}

export function isSingleLocationLocked(options?: LomClientOptions): boolean {
  return getLockedLocationCode(options) !== null;
}

export function clearLockedLocationCache(): void {
  lockedLocationIdCache.clear();
}

function resolveClientConfig(options?: LomClientOptions) {
  const rawBase = options?.apiBase ?? process.env.LOM_API_BASE ?? '';
  const apiBase = rawBase.trim().replace(/\/+$/, '');
  const defaultLocationCode = getLockedLocationCode(options);
  const allowDemo =
    options?.allowDemoFallback ??
    (process.env.NODE_ENV === 'production'
      ? process.env.CMS_DEMO_LOM_SNAPSHOT === 'true'
      : process.env.CMS_DEMO_LOM_SNAPSHOT !== 'false');
  const proxySecret = (options?.proxySecret ?? process.env.LOM_PROXY_SECRET ?? '').trim();
  const clientIp =
    options?.clientIp && isValidIpAddress(options.clientIp) ? options.clientIp.trim() : null;
  return { apiBase, defaultLocationCode, allowDemo, proxySecret, clientIp };
}

function addDaysIso(baseIso: string, days: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function assertValidDateRange(
  from: string,
  to: string,
  maxDays: number,
  code = 'invalid_date_range',
): number {
  if (!isValidIsoDate(from) || !isValidIsoDate(to)) {
    throw new LomGatewayError(code, 400, 'Định dạng ngày không hợp lệ (YYYY-MM-DD).');
  }
  const nights = Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
  if (!Number.isFinite(nights) || nights < 1 || nights > maxDays) {
    throw new LomGatewayError(
      code,
      400,
      `Khoảng ngày không hợp lệ (tối thiểu 1 ngày và tối đa ${maxDays} ngày).`,
    );
  }
  return nights;
}

function todayIsoInTz(tz = 'Asia/Ho_Chi_Minh'): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date());
}

function isoDow(dateIso: string): number {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return dow === 0 ? 7 : dow;
}

function buildDemoCatalog(filterCode: string | null, filterLocId: string | null, filterSpaceId: string | null): LomCatalogResponse {
  const today = todayIsoInTz('Asia/Ho_Chi_Minh');
  const promoStart = addDaysIso(today, 1);
  const promoEnd = addDaysIso(today, 45);
  const holidayStart = addDaysIso(today, 20);
  const holidayEnd = addDaysIso(today, 23);

  const locations: LomCatalogLocation[] = [
    {
      id: DEMO_LOCATION_HN_ID,
      code: 'HN',
      name: 'The 18th Place Hà Nội',
      type: 'Boutique Villa',
      description: 'Biệt thự Đông Dương yên tĩnh giữa lòng phố cổ với hồ bơi sân trong và vườn cây nhiệt đới.',
      address: '18 Hàng Bạc, Hoàn Kiếm, Hà Nội',
      contactPhone: '024 3825 1818',
      coverImageUrl: '/images/hero-courtyard.jpg',
      timezone: 'Asia/Ho_Chi_Minh',
      defaultCheckInTime: '14:00',
      defaultCheckOutTime: '12:00',
      weekendDays: [5, 6],
      updatedAt: '2026-12-05T08:00:00Z',
      spaces: [
        {
          id: DEMO_SPACE_HN_101_ID,
          locationId: DEMO_LOCATION_HN_ID,
          code: 'P101',
          name: 'Indochine Deluxe Suite',
          type: 'bedroom',
          description: 'Phòng suite ban công nhìn ra hồ cảnh quan, giường King gỗ tếch, bồn tắm đá và ánh sáng tự nhiên.',
          capacity: 4,
          includedGuests: 2,
          extraGuestFee: 250_000,
          floorZone: 'Tầng 2 · Cánh Đông',
          images: ['/images/room-deluxe.jpg', '/images/hero-courtyard.jpg'],
          amenities: ['Giường King', 'Ban công sân vườn', 'Bồn tắm nằm', 'Wifi tốc độ cao', 'Trà chiều miễn phí'],
          nightlyRate: 1_450_000,
          weekendRate: 1_850_000,
          cleaningFee: 150_000,
          currency: 'VND',
          updatedAt: '2026-12-05T08:00:00Z',
        },
        {
          id: DEMO_SPACE_HN_102_ID,
          locationId: DEMO_LOCATION_HN_ID,
          code: 'P102',
          name: 'Garden Courtyard Loft',
          type: 'bedroom',
          description: 'Không gian thông tầng cửa kính chạm sàn mở thẳng ra khu vườn nhiệt đới, phù hợp cặp đôi hoặc gia đình nhỏ.',
          capacity: 4,
          includedGuests: 2,
          extraGuestFee: 200_000,
          floorZone: 'Tầng Trệt · Sân Vườn',
          images: ['/images/room-garden.jpg', '/images/room-deluxe.jpg'],
          amenities: ['Sân hiên riêng', 'Bếp nhỏ pha trà', 'Smart TV 55"', 'Máy lọc không khí', 'Tắm vòi sen mưa'],
          nightlyRate: 1_250_000,
          weekendRate: 1_650_000,
          cleaningFee: 120_000,
          currency: 'VND',
          updatedAt: '2026-12-05T08:00:00Z',
        },
      ],
      activeRateRules: [
        {
          id: 'rule-hn-promo-1',
          locationId: DEMO_LOCATION_HN_ID,
          spaceId: null,
          name: 'Ưu đãi đặt sớm từ 2 đêm',
          ruleType: 'promotion',
          startDate: promoStart,
          endDate: promoEnd,
          daysOfWeek: null,
          adjustmentType: 'percent',
          adjustmentValue: -10,
          minNights: 2,
          allowPromotion: true,
          priority: 10,
        },
        {
          id: 'rule-hn-holiday-1',
          locationId: DEMO_LOCATION_HN_ID,
          spaceId: null,
          name: 'Phụ thu dịp Lễ hội phố cổ',
          ruleType: 'holiday',
          startDate: holidayStart,
          endDate: holidayEnd,
          daysOfWeek: null,
          adjustmentType: 'percent',
          adjustmentValue: 20,
          minNights: 1,
          allowPromotion: false,
          priority: 30,
        },
      ],
    },
    {
      id: DEMO_LOCATION_DL_ID,
      code: 'DL',
      name: 'The 18th Place Đà Lạt',
      type: 'Pine Hill Retreat',
      description: 'Nhà gỗ mái dốc ẩn mình giữa đồi thông Đà Lạt, sân lửa trại ngắm sương sớm và phòng kính toàn cảnh.',
      address: '26 Đường Hùng Vương, Phường 10, Đà Lạt',
      contactPhone: '0263 3818 1818',
      coverImageUrl: '/images/room-garden.jpg',
      timezone: 'Asia/Ho_Chi_Minh',
      defaultCheckInTime: '14:00',
      defaultCheckOutTime: '12:00',
      weekendDays: [5, 6, 7],
      updatedAt: '2026-12-05T08:00:00Z',
      spaces: [
        {
          id: DEMO_SPACE_DL_201_ID,
          locationId: DEMO_LOCATION_DL_ID,
          code: 'DL01',
          name: 'Botanical Forest Loft',
          type: 'bedroom',
          description: 'Gác mái thông rộng thoáng đón nắng mai đồi thông cùng bàn trà ban công tách biệt.',
          capacity: 5,
          includedGuests: 2,
          extraGuestFee: 250_000,
          floorZone: 'Khu Đồi Thông',
          images: ['/images/room-garden.jpg', '/images/hero-courtyard.jpg'],
          amenities: ['Sưởi ấm 2 chiều', 'Ban công đồi thông', 'Máy pha cà phê', 'Wifi tốc độ cao'],
          nightlyRate: 1_600_000,
          weekendRate: 2_100_000,
          cleaningFee: 180_000,
          currency: 'VND',
          updatedAt: '2026-12-05T08:00:00Z',
        },
      ],
      activeRateRules: [],
    },
  ];

  const matchedLocations = locations
    .filter((loc) => (!filterCode || loc.code.toUpperCase() === filterCode.toUpperCase()) && (!filterLocId || loc.id === filterLocId))
    .map((loc) => ({
      ...loc,
      spaces: filterSpaceId ? loc.spaces.filter((sp) => sp.id === filterSpaceId) : loc.spaces,
    }))
    .filter((loc) => !filterSpaceId || loc.spaces.length > 0);

  if ((filterCode || filterLocId) && matchedLocations.length === 0) {
    throw new LomGatewayError('location_not_available', 404, 'Cơ sở hiện không tồn tại hoặc chưa mở đặt trực tuyến.');
  }
  if (filterSpaceId && matchedLocations.every((loc) => loc.spaces.length === 0)) {
    throw new LomGatewayError('space_not_bookable', 400, 'Phòng hiện chưa sẵn sàng hoặc chưa có giá để đặt trực tuyến.');
  }

  return {
    generatedAt: new Date().toISOString(),
    catalogVersion: 'demo-lom-catalog-v1',
    sourceMode: 'demo_snapshot',
    locations: matchedLocations,
  };
}

function demoUnavailableDates(): Set<string> {
  const today = todayIsoInTz('Asia/Ho_Chi_Minh');
  return new Set([addDaysIso(today, 6), addDaysIso(today, 7)]);
}

const demoBookingsByIdempotency = new Map<string, LomBookingConfirmation>();

function demoQuoteForSpaces(
  loc: LomCatalogLocation,
  spaces: LomCatalogSpace[],
  checkIn: string,
  checkOut: string,
  guestCount: number,
  voucherCode: string | null,
): LomQuoteResult {
  const nights = Math.max(
    1,
    Math.round((Date.parse(`${checkOut}T00:00:00Z`) - Date.parse(`${checkIn}T00:00:00Z`)) / 86_400_000),
  );
  const totalCapacity = spaces.reduce((sum, s) => sum + s.capacity, 0);
  if (guestCount > totalCapacity) {
    throw new LomGatewayError(
      'guest_count_exceeds_capacity',
      400,
      'Số lượng khách vượt quá sức chứa tối đa của phòng đã chọn.',
    );
  }

  const nightlyBreakdown: LomNightlyBreakdownItem[] = [];
  let roomSubtotal = 0;
  let promotionDiscount = 0;
  let hasHoliday = false;
  const appliedMap = new Map<string, { id: string; name: string; ruleType: string }>();

  for (let i = 0; i < nights; i++) {
    const dateIso = addDaysIso(checkIn, i);
    const dow = isoDow(dateIso);
    const isWeekend = loc.weekendDays.includes(dow);

    for (const sp of spaces) {
      const baseRate = isWeekend ? sp.weekendRate : sp.nightlyRate;
      const overrideRule = loc.activeRateRules.find(
        (r) =>
          (r.ruleType === 'holiday' || r.ruleType === 'custom') &&
          dateIso >= r.startDate &&
          dateIso <= r.endDate &&
          nights >= r.minNights &&
          (!r.spaceId || r.spaceId === sp.id),
      );

      let afterOverride = baseRate;
      if (overrideRule) {
        if (overrideRule.ruleType === 'holiday') hasHoliday = true;
        appliedMap.set(overrideRule.id, { id: overrideRule.id, name: overrideRule.name, ruleType: overrideRule.ruleType });
        if (overrideRule.adjustmentType === 'fixed_price') afterOverride = overrideRule.adjustmentValue;
        else if (overrideRule.adjustmentType === 'percent') {
          afterOverride = Math.max(0, Math.round(baseRate * (1 + overrideRule.adjustmentValue / 100)));
        } else {
          afterOverride = Math.max(0, baseRate + overrideRule.adjustmentValue);
        }
      }

      let promoDiscountNight = 0;
      let promoUsed: { id: string; name: string; ruleType: string } | null = null;
      const canPromo = !overrideRule || overrideRule.allowPromotion;
      if (canPromo) {
        const promoRule = loc.activeRateRules.find(
          (r) =>
            r.ruleType === 'promotion' &&
            dateIso >= r.startDate &&
            dateIso <= r.endDate &&
            nights >= r.minNights &&
            (!r.spaceId || r.spaceId === sp.id),
        );
        if (promoRule) {
          promoUsed = { id: promoRule.id, name: promoRule.name, ruleType: promoRule.ruleType };
          appliedMap.set(promoRule.id, promoUsed);
          if (promoRule.adjustmentType === 'percent') {
            promoDiscountNight = Math.round((afterOverride * Math.abs(promoRule.adjustmentValue)) / 100);
          } else if (promoRule.adjustmentType === 'fixed_delta') {
            promoDiscountNight = Math.min(afterOverride, Math.abs(promoRule.adjustmentValue));
          } else {
            promoDiscountNight = Math.max(0, afterOverride - promoRule.adjustmentValue);
          }
        }
      }

      roomSubtotal += afterOverride;
      promotionDiscount += promoDiscountNight;
      nightlyBreakdown.push({
        date: dateIso,
        spaceId: sp.id,
        spaceName: sp.name,
        dayOfWeek: dow,
        baseKind: isWeekend ? 'weekend' : 'weekday',
        baseRate,
        afterOverride,
        promotionDiscount: promoDiscountNight,
        finalRate: Math.max(0, afterOverride - promoDiscountNight),
        overrideRule: overrideRule
          ? { id: overrideRule.id, name: overrideRule.name, ruleType: overrideRule.ruleType }
          : null,
        promotionRule: promoUsed,
      });
    }
  }

  const includedGuests = spaces.reduce((sum, s) => sum + s.includedGuests, 0);
  let remainingExtra = Math.max(0, guestCount - includedGuests);
  let extraPerNight = 0;
  for (const sp of [...spaces].sort((a, b) => a.extraGuestFee - b.extraGuestFee)) {
    const slot = Math.max(0, sp.capacity - sp.includedGuests);
    const assigned = Math.min(remainingExtra, slot);
    extraPerNight += assigned * sp.extraGuestFee;
    remainingExtra -= assigned;
  }
  const extraGuestFeeTotal = extraPerNight * nights;
  const cleaningFee = spaces.reduce((sum, s) => sum + s.cleaningFee, 0);
  const baseAmount = roomSubtotal + extraGuestFeeTotal;

  let voucherDiscount = 0;
  let normalizedVoucher: string | null = null;
  if (voucherCode && voucherCode.trim()) {
    normalizedVoucher = voucherCode.trim().toUpperCase();
    if (normalizedVoucher === 'WELCOME10') {
      if (hasHoliday) {
        throw new LomGatewayError('voucher_not_allowed_on_holiday', 400, 'Mã ưu đãi không áp dụng cho giai đoạn ngày lễ.');
      }
      const afterPromo = Math.max(0, baseAmount + cleaningFee - promotionDiscount);
      voucherDiscount = Math.min(afterPromo, Math.min(500_000, Math.round(afterPromo * 0.1)));
    } else {
      throw new LomGatewayError('voucher_invalid', 400, 'Mã ưu đãi không tồn tại hoặc đã ngừng áp dụng.');
    }
  }

  const discountAmount = Math.min(baseAmount + cleaningFee, promotionDiscount + voucherDiscount);
  const totalAmount = Math.max(0, baseAmount + cleaningFee - discountAmount);

  return {
    locationId: loc.id,
    checkIn,
    checkOut,
    startAt: `${checkIn}T${loc.defaultCheckInTime}:00+07:00`,
    endAt: `${checkOut}T${loc.defaultCheckOutTime}:00+07:00`,
    nights,
    guestCount,
    includedGuests,
    extraGuests: Math.max(0, guestCount - includedGuests),
    roomSubtotal,
    extraGuestFeeTotal,
    baseAmount,
    cleaningFee,
    promotionDiscount,
    voucherDiscount,
    discountAmount,
    totalAmount,
    currency: spaces[0]?.currency ?? 'VND',
    voucherCode: normalizedVoucher,
    appliedRules: Array.from(appliedMap.values()),
    nightlyBreakdown,
  };
}

async function fetchLomJson<T>(
  url: string,
  init?: RequestInit,
  options?: LomClientOptions,
): Promise<T> {
  const cfg = resolveClientConfig(options);
  const reqHeaders = new Headers(init?.headers);
  if (cfg.proxySecret && cfg.clientIp) {
    reqHeaders.set('x-lom-proxy-secret', cfg.proxySecret);
    reqHeaders.set('x-lom-client-ip', cfg.clientIp);
  }

  let response: Response;
  try {
    const timeoutSignal = AbortSignal.timeout(LOM_FETCH_TIMEOUT_MS);
    const signal = init?.signal ? AbortSignal.any([init.signal, timeoutSignal]) : timeoutSignal;
    response = await fetch(url, {
      ...init,
      headers: reqHeaders,
      cache: 'no-store',
      signal,
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'TimeoutError') {
      throw new LomGatewayError('lom_timeout', 504, 'Cổng đặt phòng LOM phản hồi quá chậm.');
    }
    throw new LomGatewayError('lom_unreachable', 503, 'Không thể kết nối tới cổng đặt phòng LOM.');
  }

  const text = await response.text();
  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = null;
  }

  if (!response.ok) {
    const errObj = (parsed && typeof parsed === 'object' ? parsed : {}) as Record<string, unknown>;
    const code = typeof errObj.error === 'string' ? errObj.error : 'public_booking_operation_failed';
    const message =
      typeof errObj.message === 'string'
        ? errObj.message
        : 'Cổng đặt phòng LOM hiện đang bận. Vui lòng thử lại sau.';
    throw new LomGatewayError(code, response.status, message);
  }

  return parsed as T;
}

async function resolveLockedLocationId(
  options?: LomClientOptions,
): Promise<string | null> {
  const cfg = resolveClientConfig(options);
  const lockedCode = cfg.defaultLocationCode;
  if (!lockedCode) return null;

  const cacheKey = `${cfg.apiBase}|${lockedCode}|${cfg.allowDemo}`;
  const now = Date.now();
  const cached = lockedLocationIdCache.get(cacheKey);

  if (cached && cached.expiresAt > now) {
    return cached.locationId;
  }

  const catalog = await fetchLomCatalog(
    { locationCode: lockedCode },
    { ...options, defaultLocationCode: lockedCode },
  );
  const resolvedId = catalog.locations[0]?.id ?? null;
  if (resolvedId) {
    lockedLocationIdCache.set(cacheKey, {
      locationId: resolvedId,
      expiresAt: now + LOCKED_LOCATION_CACHE_TTL_MS,
    });
  }
  return resolvedId;
}

async function assertAllowedLocationId(locationId: string, options?: LomClientOptions): Promise<void> {
  const lockedCode = getLockedLocationCode(options);
  if (!lockedCode) return;

  const normalizedIncoming = locationId.trim().toLowerCase();
  if (!UUID_RE.test(normalizedIncoming)) {
    throw new LomGatewayError('invalid_location_id', 400, 'Mã cơ sở không hợp lệ.');
  }

  const allowedLocationId = await resolveLockedLocationId(options);
  if (!allowedLocationId || allowedLocationId.toLowerCase() !== normalizedIncoming) {
    throw new LomGatewayError(
      'location_not_available',
      403,
      'Cơ sở yêu cầu không thuộc phạm vi website này.',
    );
  }
}

export async function fetchLomCatalog(
  params: { locationCode?: string | null; locationId?: string | null; spaceId?: string | null } = {},
  options?: LomClientOptions,
): Promise<LomCatalogResponse> {
  const cfg = resolveClientConfig(options);
  const lockedCode = cfg.defaultLocationCode;
  const requestedCode = params.locationCode?.trim().toUpperCase() || null;

  if (lockedCode && requestedCode && requestedCode !== lockedCode) {
    throw new LomGatewayError(
      'location_not_available',
      404,
      'Website này chỉ phục vụ đặt phòng cho cơ sở được cấu hình.',
    );
  }

  if (lockedCode && params.locationId) {
    await assertAllowedLocationId(params.locationId, options);
  }

  const effectiveLocationCode = lockedCode || requestedCode;

  if (cfg.apiBase) {
    const qs = new URLSearchParams();
    if (effectiveLocationCode) qs.set('locationCode', effectiveLocationCode);
    if (params.locationId) qs.set('locationId', params.locationId);
    if (params.spaceId) qs.set('spaceId', params.spaceId);
    const query = qs.toString();
    const res = await fetchLomJson<LomCatalogResponse>(
      `${cfg.apiBase}/catalog${query ? `?${query}` : ''}`,
      undefined,
      options,
    );
    return { ...res, sourceMode: 'live' };
  }

  if (!cfg.allowDemo) {
    throw new LomGatewayError('lom_not_configured', 503, 'Chưa cấu hình LOM_API_BASE để đồng bộ phòng thật.');
  }

  return buildDemoCatalog(effectiveLocationCode, params.locationId ?? null, params.spaceId ?? null);
}

export async function fetchLomSpaceCalendar(
  params: { locationId: string; spaceId: string; from: string; to: string },
  options?: LomClientOptions,
): Promise<LomSpaceCalendarResponse> {
  const cfg = resolveClientConfig(options);
  if (!UUID_RE.test(params.locationId) || !UUID_RE.test(params.spaceId)) {
    throw new LomGatewayError('invalid_space_id', 400, 'Mã cơ sở hoặc mã phòng không hợp lệ.');
  }
  assertValidDateRange(params.from, params.to, MAX_CALENDAR_DAYS, 'invalid_calendar_request');
  await assertAllowedLocationId(params.locationId, options);

  if (cfg.apiBase) {
    const qs = new URLSearchParams(params);
    return fetchLomJson<LomSpaceCalendarResponse>(`${cfg.apiBase}/calendar?${qs.toString()}`, undefined, options);
  }

  if (!cfg.allowDemo) {
    throw new LomGatewayError('lom_not_configured', 503, 'Chưa cấu hình LOM_API_BASE.');
  }

  const catalog = buildDemoCatalog(null, params.locationId, params.spaceId);
  const loc = catalog.locations[0];
  const booked = demoUnavailableDates();
  const unavailableDates: string[] = [];
  if (params.spaceId === DEMO_SPACE_HN_101_ID) {
    let cursor = params.from;
    for (let i = 0; i < MAX_CALENDAR_DAYS && cursor < params.to; i++) {
      if (booked.has(cursor)) unavailableDates.push(cursor);
      cursor = addDaysIso(cursor, 1);
    }
  }

  return {
    locationId: params.locationId,
    spaceId: params.spaceId,
    timezone: loc.timezone,
    from: params.from,
    to: params.to,
    unavailableDates,
  };
}

export async function fetchLomAvailability(
  params: { locationId: string; checkIn: string; checkOut: string; guestCount: number; voucherCode?: string | null },
  options?: LomClientOptions,
): Promise<LomAvailabilityResponse> {
  const cfg = resolveClientConfig(options);
  const stayNights = assertValidDateRange(params.checkIn, params.checkOut, MAX_STAY_NIGHTS, 'invalid_availability_request');
  await assertAllowedLocationId(params.locationId, options);

  if (cfg.apiBase) {
    const qs = new URLSearchParams({
      locationId: params.locationId,
      checkIn: params.checkIn,
      checkOut: params.checkOut,
      guests: String(params.guestCount),
    });
    if (params.voucherCode) qs.set('voucherCode', params.voucherCode);
    return fetchLomJson<LomAvailabilityResponse>(`${cfg.apiBase}/availability?${qs.toString()}`, undefined, options);
  }

  if (!cfg.allowDemo) {
    throw new LomGatewayError('lom_not_configured', 503, 'Chưa cấu hình LOM_API_BASE.');
  }

  const catalog = buildDemoCatalog(null, params.locationId, null);
  const loc = catalog.locations[0];
  const booked = demoUnavailableDates();
  const stayDates = Array.from({ length: stayNights }, (_, i) => addDaysIso(params.checkIn, i));

  const spaces = loc.spaces
    .filter((sp) => sp.capacity >= params.guestCount)
    .filter((sp) => !(sp.id === DEMO_SPACE_HN_101_ID && stayDates.some((d) => booked.has(d))))
    .map((sp) => {
      try {
        return {
          ...sp,
          quote: demoQuoteForSpaces(loc, [sp], params.checkIn, params.checkOut, params.guestCount, params.voucherCode ?? null),
          voucherError: null,
        };
      } catch (err) {
        if (err instanceof LomGatewayError && err.code.startsWith('voucher_')) {
          return {
            ...sp,
            quote: demoQuoteForSpaces(loc, [sp], params.checkIn, params.checkOut, params.guestCount, null),
            voucherError: err.code,
          };
        }
        throw err;
      }
    });

  return {
    location: {
      id: loc.id,
      code: loc.code,
      name: loc.name,
      timezone: loc.timezone,
      defaultCheckInTime: loc.defaultCheckInTime,
      defaultCheckOutTime: loc.defaultCheckOutTime,
      weekendDays: loc.weekendDays,
    },
    checkIn: params.checkIn,
    checkOut: params.checkOut,
    guests: params.guestCount,
    spaces,
  };
}

export async function quoteLomBooking(
  input: {
    locationId: string;
    spaceIds: string[];
    checkIn: string;
    checkOut: string;
    guestCount: number;
    voucherCode?: string | null;
  },
  options?: LomClientOptions,
): Promise<{ quote: LomQuoteResult }> {
  const cfg = resolveClientConfig(options);
  assertValidDateRange(input.checkIn, input.checkOut, MAX_STAY_NIGHTS, 'invalid_booking_request');
  await assertAllowedLocationId(input.locationId, options);

  if (cfg.apiBase) {
    return fetchLomJson<{ quote: LomQuoteResult }>(`${cfg.apiBase}/quote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }, options);
  }

  if (!cfg.allowDemo) {
    throw new LomGatewayError('lom_not_configured', 503, 'Chưa cấu hình LOM_API_BASE.');
  }

  const catalog = buildDemoCatalog(null, input.locationId, null);
  const loc = catalog.locations[0];
  const selected = loc.spaces.filter((sp) => input.spaceIds.includes(sp.id));
  if (selected.length === 0 || selected.length !== input.spaceIds.length) {
    throw new LomGatewayError('space_not_bookable', 400, 'Phòng không thuộc cơ sở hoặc chưa mở đặt trực tuyến.');
  }
  return {
    quote: demoQuoteForSpaces(loc, selected, input.checkIn, input.checkOut, input.guestCount, input.voucherCode ?? null),
  };
}

export async function createLomBooking(
  input: {
    locationId: string;
    spaceIds: string[];
    checkIn: string;
    checkOut: string;
    guestCount: number;
    customerName: string;
    customerPhone: string;
    customerEmail?: string | null;
    specialRequests?: string | null;
    voucherCode?: string | null;
    turnstileToken?: string;
    websiteUrl?: string;
  },
  idempotencyKey: string,
  options?: LomClientOptions,
): Promise<{ booking: LomBookingConfirmation }> {
  const cfg = resolveClientConfig(options);
  const stayNights = assertValidDateRange(input.checkIn, input.checkOut, MAX_STAY_NIGHTS, 'invalid_booking_request');
  await assertAllowedLocationId(input.locationId, options);

  if (cfg.apiBase) {
    return fetchLomJson<{ booking: LomBookingConfirmation }>(`${cfg.apiBase}/bookings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify(input),
    }, options);
  }

  if (!cfg.allowDemo) {
    throw new LomGatewayError('lom_not_configured', 503, 'Chưa cấu hình LOM_API_BASE.');
  }

  const existing = demoBookingsByIdempotency.get(idempotencyKey);
  if (existing) {
    return { booking: existing };
  }

  const catalog = buildDemoCatalog(null, input.locationId, null);
  const loc = catalog.locations[0];
  const selected = loc.spaces.filter((sp) => input.spaceIds.includes(sp.id));
  if (selected.length === 0 || selected.length !== input.spaceIds.length) {
    throw new LomGatewayError('space_not_bookable', 400, 'Phòng không thuộc cơ sở hoặc chưa mở đặt trực tuyến.');
  }

  const booked = demoUnavailableDates();
  const hasOverlap =
    selected.some((sp) => sp.id === DEMO_SPACE_HN_101_ID) &&
    Array.from({ length: stayNights }, (_, i) => addDaysIso(input.checkIn, i)).some((d) => booked.has(d));
  if (hasOverlap) {
    throw new LomGatewayError('space_not_available', 409, 'Rất tiếc, phòng vừa chọn đã có người đặt trong khoảng ngày này.');
  }

  const quote = demoQuoteForSpaces(
    loc,
    selected,
    input.checkIn,
    input.checkOut,
    input.guestCount,
    input.voucherCode ?? null,
  );
  const bookingId = crypto.randomUUID();
  const confirmation: LomBookingConfirmation = {
    bookingId,
    bookingCode: bookingId.replace(/-/g, '').slice(-6).toUpperCase(),
    bookingStatus: 'pending',
    paymentStatus: 'unpaid',
    locationId: loc.id,
    locationName: loc.name,
    spaceIds: selected.map((s) => s.id),
    checkIn: input.checkIn,
    checkOut: input.checkOut,
    startAt: quote.startAt ?? `${input.checkIn}T${loc.defaultCheckInTime}:00+07:00`,
    endAt: quote.endAt ?? `${input.checkOut}T${loc.defaultCheckOutTime}:00+07:00`,
    guestCount: input.guestCount,
    pricing: {
      roomSubtotal: quote.roomSubtotal,
      extraGuestFeeTotal: quote.extraGuestFeeTotal,
      baseAmount: quote.baseAmount,
      cleaningFee: quote.cleaningFee,
      promotionDiscount: quote.promotionDiscount,
      voucherDiscount: quote.voucherDiscount,
      discountAmount: quote.discountAmount,
      totalAmount: quote.totalAmount,
      currency: quote.currency,
    },
    voucherCode: quote.voucherCode,
    appliedRules: quote.appliedRules,
  };
  if (demoBookingsByIdempotency.size >= MAX_DEMO_IDEMPOTENCY_ENTRIES) {
    const oldestKey = demoBookingsByIdempotency.keys().next().value;
    if (oldestKey !== undefined) {
      demoBookingsByIdempotency.delete(oldestKey);
    }
  }
  demoBookingsByIdempotency.set(idempotencyKey, confirmation);
  return { booking: confirmation };
}
