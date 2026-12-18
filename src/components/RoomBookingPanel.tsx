'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { CalendarDays, CheckCircle2, Tag, Users } from 'lucide-react';
import { trackEvent } from '@/lib/analytics-client';
import { bookingRetryPlan } from '@/lib/booking-retry';
import {
  addDaysIso,
  formatCurrency,
  formatIsoDateVi,
  isValidIsoDate,
  todayIsoInTz,
} from '@/lib/format';
import { setQuickContactTopic } from '@/lib/quick-contact-topic';
import type {
  LomBookingConfirmation,
  LomQuoteResult,
  LomSpaceCalendarResponse,
  MergedSpace,
} from '@/lib/types';

import { cx } from '@/lib/cx';
import {
  brandTextClass,
  buttonClass,
  fieldGroupClass,
  fieldInputClass,
  fieldLabelClass,
  metaClass,
  noticeClass,
  panelClass,
} from './site-ui';

const PANEL_CLASS = cx(panelClass, 'flex flex-col gap-4 lg:sticky lg:top-24');
const QUOTE_BOX_CLASS =
  'flex flex-col gap-2 rounded-lg border border-base-200 bg-base-50 p-4 text-sm tabular-nums dark:border-base-800 dark:bg-base-950';
const QUOTE_ROW_CLASS = 'flex justify-between gap-3';
const QUOTE_TOTAL_CLASS = cx(QUOTE_ROW_CLASS, brandTextClass, 'mt-1 border-t border-base-200 pt-2.5 text-lg font-bold dark:border-base-800');
const DISCOUNT_CLASS = 'text-green-700 dark:text-green-400';
const CALENDAR_CELL_CLASS = 'rounded-md border px-0.5 py-1.5 text-center text-xs leading-tight';
const CALENDAR_FREE_CLASS = 'border-base-200 bg-base-50 dark:border-base-800 dark:bg-base-950';
const CALENDAR_BUSY_CLASS =
  'border-red-300 bg-red-50 text-red-800 line-through dark:border-red-800 dark:bg-red-950 dark:text-red-200';

const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || '';

interface TurnstileApi {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      callback: (token: string) => void;
      'expired-callback'?: () => void;
      'error-callback'?: () => void;
    },
  ) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

interface RoomBookingPanelProps {
  space: MergedSpace;
  initialCheckIn?: string;
  initialCheckOut?: string;
  initialGuests?: number;
  initialVoucher?: string;
  todayIso?: string;
}

function buildCalendarWindow(baseToday: string, days = 28): { from: string; to: string; dates: string[] } {
  const dates: string[] = [];
  for (let i = 0; i < days; i++) {
    dates.push(addDaysIso(baseToday, i));
  }
  return { from: dates[0], to: addDaysIso(baseToday, days), dates };
}

export function RoomBookingPanel({
  space,
  initialCheckIn,
  initialCheckOut,
  initialGuests,
  initialVoucher,
  todayIso,
}: RoomBookingPanelProps) {
  const [baseToday] = useState(() =>
    todayIso && isValidIsoDate(todayIso) ? todayIso : todayIsoInTz(space.timezone || 'Asia/Ho_Chi_Minh'),
  );
  const [initialSeed] = useState(() => {
    const validPair =
      isValidIsoDate(initialCheckIn) &&
      isValidIsoDate(initialCheckOut) &&
      initialCheckIn < initialCheckOut;
    return {
      checkIn: validPair ? initialCheckIn! : addDaysIso(baseToday, 2),
      checkOut: validPair ? initialCheckOut! : addDaysIso(baseToday, 4),
      chosen: validPair,
    };
  });

  const [checkIn, setCheckIn] = useState(initialSeed.checkIn);
  const [checkOut, setCheckOut] = useState(initialSeed.checkOut);
  const [guestCount, setGuestCount] = useState(
    Math.min(space.capacity, Math.max(1, initialGuests || Math.min(2, space.includedGuests))),
  );
  const [voucherCode, setVoucherCode] = useState(initialVoucher?.trim() || '');
  const [appliedVoucher, setAppliedVoucher] = useState(initialVoucher?.trim() || '');

  const [calendarWindow] = useState(() => buildCalendarWindow(baseToday, 28));
  const [calendarData, setCalendarData] = useState<LomSpaceCalendarResponse | null>(null);
  const [calendarReady, setCalendarReady] = useState(false);

  const [quote, setQuote] = useState<LomQuoteResult | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [quoting, setQuoting] = useState(false);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [specialRequests, setSpecialRequests] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileError, setTurnstileError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<LomBookingConfirmation | null>(null);

  const idempotencyRef = useRef<string | null>(null);
  const turnstileContainerRef = useRef<HTMLDivElement | null>(null);
  const turnstileWidgetIdRef = useRef<string | null>(null);
  const quoteSeqRef = useRef(0);
  const quoteAbortRef = useRef<AbortController | null>(null);

  // Đếm các bước đặt phòng (xem src/lib/analytics.ts). Giá tự hiện theo ngày mặc định khi mở trang,
  // nên bước "chọn ngày, thấy giá" chỉ tính khi khách đã chọn ngày (ở ô tìm phòng hoặc tại đây).
  const initialDatesRef = useRef(initialSeed);
  const quoteTrackedRef = useRef(false);
  const submitTrackedRef = useRef(false);

  function trackQuoteShown(quotedCheckIn: string, quotedCheckOut: string) {
    if (quoteTrackedRef.current) return;
    const initial = initialDatesRef.current;
    if (!initial.chosen && quotedCheckIn === initial.checkIn && quotedCheckOut === initial.checkOut) return;
    quoteTrackedRef.current = true;
    trackEvent({ e: 'quote' });
  }

  // Cho nút nhắn nhanh biết khách đang xem phòng nào, ngày nào (chỉ khi khách đã tự chọn ngày).
  useEffect(() => {
    const initial = initialDatesRef.current;
    const validDates = isValidIsoDate(checkIn) && isValidIsoDate(checkOut) && checkIn < checkOut;
    const chosen = validDates && (initial.chosen || checkIn !== initial.checkIn || checkOut !== initial.checkOut);
    setQuickContactTopic(chosen ? { room: space.displayName, checkIn, checkOut } : { room: space.displayName });
  }, [space.displayName, checkIn, checkOut]);
  useEffect(() => () => setQuickContactTopic(null), []);

  // Làm mới mã idempotency khi người dùng chỉnh lại thông tin đơn.
  useEffect(() => {
    idempotencyRef.current = null;
  }, [checkIn, checkOut, guestCount, customerName, customerPhone, customerEmail, specialRequests, appliedVoucher]);

  // Nạp và gắn widget Cloudflare Turnstile thật khi có site key.
  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || confirmation) return;
    let active = true;

    const mountWidget = () => {
      if (!active || !turnstileContainerRef.current || !window.turnstile) return;
      if (turnstileWidgetIdRef.current) return;
      turnstileWidgetIdRef.current = window.turnstile.render(turnstileContainerRef.current, {
        sitekey: TURNSTILE_SITE_KEY,
        callback: (token) => {
          if (!active) return;
          setTurnstileToken(token);
          setTurnstileError(null);
        },
        'expired-callback': () => {
          if (active) setTurnstileToken('');
        },
        'error-callback': () => {
          if (active) {
            setTurnstileToken('');
            setTurnstileError('Không thể tải xác minh bảo mật. Vui lòng thử lại.');
          }
        },
      });
    };

    if (window.turnstile) {
      mountWidget();
    } else {
      let script = document.querySelector<HTMLScriptElement>('script[data-cms-turnstile="1"]');
      if (!script) {
        script = document.createElement('script');
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async = true;
        script.defer = true;
        script.dataset.cmsTurnstile = '1';
        document.head.appendChild(script);
      }
      script.addEventListener('load', mountWidget);
      return () => {
        active = false;
        script?.removeEventListener('load', mountWidget);
        if (turnstileWidgetIdRef.current && window.turnstile) {
          window.turnstile.remove(turnstileWidgetIdRef.current);
          turnstileWidgetIdRef.current = null;
        }
      };
    }

    return () => {
      active = false;
      if (turnstileWidgetIdRef.current && window.turnstile) {
        window.turnstile.remove(turnstileWidgetIdRef.current);
        turnstileWidgetIdRef.current = null;
      }
    };
  }, [confirmation]);

  useEffect(() => {
    let active = true;
    const qs = new URLSearchParams({
      locationId: space.locationId,
      spaceId: space.id,
      from: calendarWindow.from,
      to: calendarWindow.to,
    });
    fetch(`/api/lom/calendar?${qs.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        if (data) setCalendarData(data as LomSpaceCalendarResponse);
        setCalendarReady(true);
      })
      .catch(() => {
        if (active) setCalendarReady(true);
      });
    return () => {
      active = false;
    };
  }, [space.locationId, space.id, calendarWindow.from, calendarWindow.to]);

  const fetchQuote = useCallback(
    async (voucherToApply: string) => {
      if (!isValidIsoDate(checkIn) || !isValidIsoDate(checkOut) || checkIn >= checkOut) {
        quoteAbortRef.current?.abort();
        setQuote(null);
        setQuoteError('Ngày trả phòng phải sau ngày nhận phòng ít nhất 1 đêm.');
        setQuoting(false);
        return;
      }

      quoteAbortRef.current?.abort();
      const controller = new AbortController();
      quoteAbortRef.current = controller;
      const seq = ++quoteSeqRef.current;

      setQuoting(true);
      setQuoteError(null);
      try {
        const res = await fetch('/api/lom/quote', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            locationId: space.locationId,
            spaceIds: [space.id],
            checkIn,
            checkOut,
            guestCount,
            voucherCode: voucherToApply.trim() || null,
          }),
        });
        const json = await res.json();
        if (seq !== quoteSeqRef.current) return;
        if (!res.ok) {
          setQuote(null);
          setQuoteError(json.message || 'Không tính được báo giá lúc này.');
        } else {
          setQuoteError(null);
          setQuote((json as { quote: LomQuoteResult }).quote);
          trackQuoteShown(checkIn, checkOut);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (seq !== quoteSeqRef.current) return;
        setQuoteError('Không thể kết nối máy chủ báo giá.');
      } finally {
        if (seq === quoteSeqRef.current) {
          setQuoting(false);
        }
      }
    },
    [space.locationId, space.id, checkIn, checkOut, guestCount],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchQuote(appliedVoucher);
    }, 220);

    return () => {
      clearTimeout(timer);
      quoteAbortRef.current?.abort();
    };
  }, [fetchQuote, appliedVoucher]);

  function applyVoucherClick() {
    const trimmed = voucherCode.trim();
    if (trimmed !== appliedVoucher) {
      setAppliedVoucher(trimmed);
    } else {
      void fetchQuote(trimmed);
    }
  }

  function handleCheckInChange(nextCheckIn: string) {
    setCheckIn(nextCheckIn);
    if (isValidIsoDate(nextCheckIn) && (!isValidIsoDate(checkOut) || nextCheckIn >= checkOut)) {
      setCheckOut(addDaysIso(nextCheckIn, 1));
    }
  }

  function nextIdempotencyKey() {
    return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `cms-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }

  function resetTurnstileWidget() {
    if (turnstileWidgetIdRef.current && window.turnstile) {
      window.turnstile.reset(turnstileWidgetIdRef.current);
    }
    setTurnstileToken('');
  }

  async function handleSubmitBooking(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    if (!isValidIsoDate(checkIn) || !isValidIsoDate(checkOut) || checkIn >= checkOut) {
      setSubmitError('Vui lòng chọn ngày trả phòng sau ngày nhận phòng ít nhất 1 đêm.');
      return;
    }
    if (TURNSTILE_SITE_KEY && !turnstileToken.trim()) {
      setSubmitError('Vui lòng hoàn thành xác minh bảo mật trước khi gửi đơn.');
      return;
    }

    setSubmitting(true);
    const idempotencyKey = idempotencyRef.current ?? (idempotencyRef.current = nextIdempotencyKey());
    if (!submitTrackedRef.current) {
      submitTrackedRef.current = true;
      trackEvent({ e: 'submit' });
    }
    try {
      const res = await fetch('/api/lom/bookings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify({
          locationId: space.locationId,
          spaceIds: [space.id],
          checkIn,
          checkOut,
          guestCount,
          customerName,
          customerPhone,
          customerEmail: customerEmail.trim() || null,
          specialRequests: specialRequests.trim() || null,
          voucherCode: appliedVoucher.trim() || null,
          turnstileToken: turnstileToken.trim() || undefined,
          websiteUrl: honeypot || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setSubmitError(json.message || 'Không thể gửi yêu cầu đặt phòng.');
        trackEvent({ e: 'book_error' });
        const plan = bookingRetryPlan(res.status, typeof json.error === 'string' ? json.error : null);
        if (plan.newIdempotencyKey) idempotencyRef.current = null;
        if (plan.resetTurnstile) resetTurnstileWidget();
      } else {
        setConfirmation((json as { booking: LomBookingConfirmation }).booking);
        trackEvent({ e: 'booked' });
        idempotencyRef.current = null;
        resetTurnstileWidget();
      }
    } catch {
      setSubmitError('Kết nối gặp gián đoạn khi gửi đơn. Bạn có thể bấm gửi lại mà không lo trùng đơn.');
      trackEvent({ e: 'book_error' });
    } finally {
      setSubmitting(false);
    }
  }

  const busySet = new Set(calendarData?.unavailableDates ?? []);
  const checkOutMin = isValidIsoDate(checkIn) ? addDaysIso(checkIn, 1) : addDaysIso(baseToday, 1);

  if (confirmation) {
    return (
      <aside className={PANEL_CLASS} aria-label="Xác nhận yêu cầu đặt phòng">
        <div className={noticeClass('success', 'flex flex-col gap-2')}>
          <div className="flex items-center gap-2 text-base font-bold">
            <CheckCircle2 size={20} aria-hidden="true" />
            <span>Đã ghi nhận đơn chờ xác nhận</span>
          </div>
          <div>
            Mã đặt phòng của bạn:{' '}
            <strong className="text-lg tracking-wider">#{confirmation.bookingCode}</strong>
          </div>
          <div className="text-sm">
            Trạng thái hiện tại: <strong>Chờ lễ tân xác nhận</strong>. Nhân viên tại {confirmation.locationName} sẽ liên hệ qua số điện thoại bạn vừa đăng ký.
          </div>
        </div>

        <div className={QUOTE_BOX_CLASS}>
          <div className={QUOTE_ROW_CLASS}>
            <span>Ngày lưu trú</span>
            <strong>{formatIsoDateVi(confirmation.checkIn)} – {formatIsoDateVi(confirmation.checkOut)}</strong>
          </div>
          <div className={QUOTE_ROW_CLASS}>
            <span>Số khách</span>
            <span>{confirmation.guestCount} khách</span>
          </div>
          <div className={QUOTE_ROW_CLASS}>
            <span>Tiền phòng</span>
            <span>{formatCurrency(confirmation.pricing.roomSubtotal, confirmation.pricing.currency)}</span>
          </div>
          {confirmation.pricing.extraGuestFeeTotal > 0 && (
            <div className={QUOTE_ROW_CLASS}>
              <span>Phụ thu khách thêm</span>
              <span>{formatCurrency(confirmation.pricing.extraGuestFeeTotal, confirmation.pricing.currency)}</span>
            </div>
          )}
          {confirmation.pricing.cleaningFee > 0 && (
            <div className={QUOTE_ROW_CLASS}>
              <span>Phí vệ sinh</span>
              <span>{formatCurrency(confirmation.pricing.cleaningFee, confirmation.pricing.currency)}</span>
            </div>
          )}
          {confirmation.pricing.discountAmount > 0 && (
            <div className={cx(QUOTE_ROW_CLASS, DISCOUNT_CLASS)}>
              <span>Ưu đãi{confirmation.voucherCode ? ` (${confirmation.voucherCode})` : ''}</span>
              <span>-{formatCurrency(confirmation.pricing.discountAmount, confirmation.pricing.currency)}</span>
            </div>
          )}
          <div className={QUOTE_TOTAL_CLASS}>
            <span>Tổng tiền</span>
            <span>{formatCurrency(confirmation.pricing.totalAmount, confirmation.pricing.currency)}</span>
          </div>
        </div>

        <button
          type="button"
          className={buttonClass('secondary')}
          onClick={() => {
            setConfirmation(null);
            setSubmitError(null);
            quoteTrackedRef.current = false;
            submitTrackedRef.current = false;
            idempotencyRef.current = null;
          }}
        >
          Tạo yêu cầu đặt phòng khác
        </button>
      </aside>
    );
  }

  return (
    <aside className={PANEL_CLASS} aria-label="Đặt phòng và xem bảng giá">
      <div>
        <div className={cx(brandTextClass, 'text-2xl font-bold tabular-nums')}>
          {formatCurrency(space.nightlyRate, space.currency)}{' '}
          <span className={cx(metaClass, 'text-xs font-normal')}>/ đêm ngày thường</span>
        </div>
        <div className={cx(metaClass, 'text-xs tabular-nums')}>
          Cuối tuần: {formatCurrency(space.weekendRate, space.currency)} · Tối đa {space.capacity} khách
        </div>
      </div>

      {/* Lịch trống 28 ngày tới */}
      <div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className={cx(fieldLabelClass, 'inline-flex items-center gap-1.5')}>
            <CalendarDays size={15} aria-hidden="true" />
            <span>Lịch phòng 28 ngày tới</span>
          </span>
          <span className={cx(metaClass, 'text-xs')}>{calendarReady ? 'Trống / Đã đặt' : 'Đang tải lịch...'}</span>
        </div>
        <div className="grid grid-cols-7 gap-1">
          {calendarWindow.dates.map((dateIso) => {
            const busy = busySet.has(dateIso);
            const [, m, d] = dateIso.split('-');
            return (
              <div
                key={dateIso}
                className={cx(CALENDAR_CELL_CLASS, busy ? CALENDAR_BUSY_CLASS : CALENDAR_FREE_CLASS)}
                title={`${formatIsoDateVi(dateIso)}: ${busy ? 'Đã có khách / Khóa lịch' : 'Còn trống'}`}
              >
                {d}/{m}
              </div>
            );
          })}
        </div>
      </div>

      <form onSubmit={handleSubmitBooking} className="flex flex-col gap-3.5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className={fieldGroupClass}>
            <label className={fieldLabelClass} htmlFor="bk-checkin">
              Nhận phòng
            </label>
            <input
              id="bk-checkin"
              type="date"
              min={baseToday}
              className={fieldInputClass}
              value={checkIn}
              onChange={(e) => handleCheckInChange(e.target.value)}
              required
            />
          </div>
          <div className={fieldGroupClass}>
            <label className={fieldLabelClass} htmlFor="bk-checkout">
              Trả phòng
            </label>
            <input
              id="bk-checkout"
              type="date"
              min={checkOutMin}
              className={fieldInputClass}
              value={checkOut}
              onChange={(e) => setCheckOut(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className={fieldGroupClass}>
            <label className={cx(fieldLabelClass, 'inline-flex items-center gap-1')} htmlFor="bk-guests">
              <Users size={14} aria-hidden="true" />
              <span>Số khách (1–{space.capacity})</span>
            </label>
            <input
              id="bk-guests"
              type="number"
              min={1}
              max={space.capacity}
              className={fieldInputClass}
              value={guestCount}
              onChange={(e) => setGuestCount(Math.min(space.capacity, Math.max(1, Number(e.target.value) || 1)))}
              required
            />
          </div>
          <div className={fieldGroupClass}>
            <label className={cx(fieldLabelClass, 'inline-flex items-center gap-1')} htmlFor="bk-voucher">
              <Tag size={14} aria-hidden="true" />
              <span>Mã voucher</span>
            </label>
            <div className="flex gap-1.5">
              <input
                id="bk-voucher"
                type="text"
                placeholder="WELCOME10"
                className={fieldInputClass}
                value={voucherCode}
                onChange={(e) => {
                  const next = e.target.value;
                  setVoucherCode(next);
                  if (!next.trim() && appliedVoucher) {
                    setAppliedVoucher('');
                  }
                }}
              />
              <button
                type="button"
                className={buttonClass('secondary', 'md', 'px-3 whitespace-nowrap')}
                disabled={quoting}
                onClick={applyVoucherClick}
              >
                Áp mã
              </button>
            </div>
          </div>
        </div>

        {quoteError && (
          <div className={noticeClass('danger')} role="alert">
            {quoteError}
          </div>
        )}

        {quote && (
          <div className={QUOTE_BOX_CLASS}>
            <div className="text-sm font-bold">
              Báo giá ({quote.nights} đêm)
            </div>
            <div className={QUOTE_ROW_CLASS}>
              <span>Tiền phòng ({quote.nights} đêm)</span>
              <span>{formatCurrency(quote.roomSubtotal, quote.currency)}</span>
            </div>
            {quote.extraGuestFeeTotal > 0 && (
              <div className={QUOTE_ROW_CLASS}>
                <span>Phụ thu thêm {quote.extraGuests} khách</span>
                <span>{formatCurrency(quote.extraGuestFeeTotal, quote.currency)}</span>
              </div>
            )}
            {quote.cleaningFee > 0 && (
              <div className={QUOTE_ROW_CLASS}>
                <span>Phí vệ sinh</span>
                <span>{formatCurrency(quote.cleaningFee, quote.currency)}</span>
              </div>
            )}
            {quote.promotionDiscount > 0 && (
              <div className={cx(QUOTE_ROW_CLASS, DISCOUNT_CLASS)}>
                <span>Khuyến mãi tự động</span>
                <span>-{formatCurrency(quote.promotionDiscount, quote.currency)}</span>
              </div>
            )}
            {quote.voucherDiscount > 0 && (
              <div className={cx(QUOTE_ROW_CLASS, DISCOUNT_CLASS)}>
                <span>Voucher {quote.voucherCode}</span>
                <span>-{formatCurrency(quote.voucherDiscount, quote.currency)}</span>
              </div>
            )}
            <div className={QUOTE_TOTAL_CLASS}>
              <span>Tổng cộng</span>
              <span>{formatCurrency(quote.totalAmount, quote.currency)}</span>
            </div>
          </div>
        )}

        <div className={fieldGroupClass}>
          <label className={fieldLabelClass} htmlFor="bk-name">
            Họ tên khách đặt *
          </label>
          <input
            id="bk-name"
            type="text"
            className={fieldInputClass}
            placeholder="Nguyễn Văn A"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            required
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className={fieldGroupClass}>
            <label className={fieldLabelClass} htmlFor="bk-phone">
              Số điện thoại *
            </label>
            <input
              id="bk-phone"
              type="tel"
              className={fieldInputClass}
              placeholder="0901234567"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              required
            />
          </div>
          <div className={fieldGroupClass}>
            <label className={fieldLabelClass} htmlFor="bk-email">
              Email (tùy chọn)
            </label>
            <input
              id="bk-email"
              type="email"
              className={fieldInputClass}
              placeholder="khach@example.com"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
            />
          </div>
        </div>

        <div className={fieldGroupClass}>
          <label className={fieldLabelClass} htmlFor="bk-notes">
            Ghi chú gửi lễ tân
          </label>
          <textarea
            id="bk-notes"
            className={cx(fieldInputClass, 'min-h-18')}
            placeholder="VD: Nhận phòng muộn 18h, cần thêm gối..."
            value={specialRequests}
            onChange={(e) => setSpecialRequests(e.target.value)}
          />
        </div>

        {TURNSTILE_SITE_KEY && (
          <div className={fieldGroupClass}>
            <span className={fieldLabelClass}>Xác minh bảo mật</span>
            <div ref={turnstileContainerRef} className="min-h-16" />
            {turnstileError && (
              <div className="text-xs text-red-700 dark:text-red-400">
                {turnstileError}
              </div>
            )}
          </div>
        )}

        <div className="absolute -left-[10000px] size-px overflow-hidden" aria-hidden="true">
          <label htmlFor="bk-website-hp">Website</label>
          <input
            id="bk-website-hp"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
          />
        </div>

        {submitError && (
          <div className={noticeClass('danger')} role="alert">
            {submitError}
          </div>
        )}

        <button type="submit" className={buttonClass('primary')} disabled={submitting}>
          {submitting ? 'Đang gửi yêu cầu giữ phòng...' : 'Gửi đơn đặt phòng (Chờ lễ tân xác nhận)'}
        </button>
      </form>
    </aside>
  );
}
