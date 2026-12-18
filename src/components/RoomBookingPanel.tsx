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
      <aside className="booking-panel" aria-label="Xác nhận yêu cầu đặt phòng">
        <div className="alert-box alert-success" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700, fontSize: '1rem' }}>
            <CheckCircle2 size={20} aria-hidden="true" />
            <span>Đã ghi nhận đơn chờ xác nhận</span>
          </div>
          <div>
            Mã đặt phòng của bạn:{' '}
            <strong style={{ fontSize: '1.15rem', letterSpacing: '0.06em' }}>#{confirmation.bookingCode}</strong>
          </div>
          <div style={{ fontSize: '0.86rem' }}>
            Trạng thái hiện tại: <strong>Chờ lễ tân xác nhận</strong>. Nhân viên tại {confirmation.locationName} sẽ liên hệ qua số điện thoại bạn vừa đăng ký.
          </div>
        </div>

        <div className="quote-box tabular-nums">
          <div className="quote-row">
            <span>Ngày lưu trú</span>
            <strong>{formatIsoDateVi(confirmation.checkIn)} – {formatIsoDateVi(confirmation.checkOut)}</strong>
          </div>
          <div className="quote-row">
            <span>Số khách</span>
            <span>{confirmation.guestCount} khách</span>
          </div>
          <div className="quote-row">
            <span>Tiền phòng</span>
            <span>{formatCurrency(confirmation.pricing.roomSubtotal, confirmation.pricing.currency)}</span>
          </div>
          {confirmation.pricing.extraGuestFeeTotal > 0 && (
            <div className="quote-row">
              <span>Phụ thu khách thêm</span>
              <span>{formatCurrency(confirmation.pricing.extraGuestFeeTotal, confirmation.pricing.currency)}</span>
            </div>
          )}
          {confirmation.pricing.cleaningFee > 0 && (
            <div className="quote-row">
              <span>Phí vệ sinh</span>
              <span>{formatCurrency(confirmation.pricing.cleaningFee, confirmation.pricing.currency)}</span>
            </div>
          )}
          {confirmation.pricing.discountAmount > 0 && (
            <div className="quote-row" style={{ color: 'var(--theme-success)' }}>
              <span>Ưu đãi{confirmation.voucherCode ? ` (${confirmation.voucherCode})` : ''}</span>
              <span>-{formatCurrency(confirmation.pricing.discountAmount, confirmation.pricing.currency)}</span>
            </div>
          )}
          <div className="quote-row quote-total">
            <span>Tổng tiền</span>
            <span>{formatCurrency(confirmation.pricing.totalAmount, confirmation.pricing.currency)}</span>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-secondary"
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
    <aside className="booking-panel" aria-label="Đặt phòng và xem bảng giá">
      <div>
        <div className="price-figure tabular-nums" style={{ fontSize: '1.35rem' }}>
          {formatCurrency(space.nightlyRate, space.currency)}{' '}
          <span className="price-sub" style={{ fontWeight: 400 }}>/ đêm ngày thường</span>
        </div>
        <div className="price-sub tabular-nums">
          Cuối tuần: {formatCurrency(space.weekendRate, space.currency)} · Tối đa {space.capacity} khách
        </div>
      </div>

      {/* Lịch trống 28 ngày tới */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem' }}>
          <span className="field-label" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <CalendarDays size={15} aria-hidden="true" />
            <span>Lịch phòng 28 ngày tới</span>
          </span>
          <span className="price-sub">{calendarReady ? 'Trống / Đã đặt' : 'Đang tải lịch...'}</span>
        </div>
        <div className="calendar-grid">
          {calendarWindow.dates.map((dateIso) => {
            const busy = busySet.has(dateIso);
            const [, m, d] = dateIso.split('-');
            return (
              <div
                key={dateIso}
                className={`calendar-cell ${busy ? 'is-busy' : 'is-free'}`}
                title={`${formatIsoDateVi(dateIso)}: ${busy ? 'Đã có khách / Khóa lịch' : 'Còn trống'}`}
              >
                {d}/{m}
              </div>
            );
          })}
        </div>
      </div>

      <form onSubmit={handleSubmitBooking} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        <div className="admin-grid-2">
          <div className="field-group">
            <label className="field-label" htmlFor="bk-checkin">
              Nhận phòng
            </label>
            <input
              id="bk-checkin"
              type="date"
              min={baseToday}
              className="field-input"
              value={checkIn}
              onChange={(e) => handleCheckInChange(e.target.value)}
              required
            />
          </div>
          <div className="field-group">
            <label className="field-label" htmlFor="bk-checkout">
              Trả phòng
            </label>
            <input
              id="bk-checkout"
              type="date"
              min={checkOutMin}
              className="field-input"
              value={checkOut}
              onChange={(e) => setCheckOut(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="admin-grid-2">
          <div className="field-group">
            <label className="field-label" htmlFor="bk-guests" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <Users size={14} aria-hidden="true" />
              <span>Số khách (1–{space.capacity})</span>
            </label>
            <input
              id="bk-guests"
              type="number"
              min={1}
              max={space.capacity}
              className="field-input"
              value={guestCount}
              onChange={(e) => setGuestCount(Math.min(space.capacity, Math.max(1, Number(e.target.value) || 1)))}
              required
            />
          </div>
          <div className="field-group">
            <label className="field-label" htmlFor="bk-voucher" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <Tag size={14} aria-hidden="true" />
              <span>Mã voucher</span>
            </label>
            <div style={{ display: 'flex', gap: '0.4rem' }}>
              <input
                id="bk-voucher"
                type="text"
                placeholder="WELCOME10"
                className="field-input"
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
                className="btn btn-secondary"
                style={{ paddingInline: '0.75rem', whiteSpace: 'nowrap' }}
                disabled={quoting}
                onClick={applyVoucherClick}
              >
                Áp mã
              </button>
            </div>
          </div>
        </div>

        {quoteError && (
          <div className="alert-box alert-error" role="alert">
            {quoteError}
          </div>
        )}

        {quote && (
          <div className="quote-box tabular-nums">
            <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>
              Báo giá ({quote.nights} đêm)
            </div>
            <div className="quote-row">
              <span>Tiền phòng ({quote.nights} đêm)</span>
              <span>{formatCurrency(quote.roomSubtotal, quote.currency)}</span>
            </div>
            {quote.extraGuestFeeTotal > 0 && (
              <div className="quote-row">
                <span>Phụ thu thêm {quote.extraGuests} khách</span>
                <span>{formatCurrency(quote.extraGuestFeeTotal, quote.currency)}</span>
              </div>
            )}
            {quote.cleaningFee > 0 && (
              <div className="quote-row">
                <span>Phí vệ sinh</span>
                <span>{formatCurrency(quote.cleaningFee, quote.currency)}</span>
              </div>
            )}
            {quote.promotionDiscount > 0 && (
              <div className="quote-row" style={{ color: 'var(--theme-success)' }}>
                <span>Khuyến mãi tự động</span>
                <span>-{formatCurrency(quote.promotionDiscount, quote.currency)}</span>
              </div>
            )}
            {quote.voucherDiscount > 0 && (
              <div className="quote-row" style={{ color: 'var(--theme-success)' }}>
                <span>Voucher {quote.voucherCode}</span>
                <span>-{formatCurrency(quote.voucherDiscount, quote.currency)}</span>
              </div>
            )}
            <div className="quote-row quote-total">
              <span>Tổng cộng</span>
              <span>{formatCurrency(quote.totalAmount, quote.currency)}</span>
            </div>
          </div>
        )}

        <div className="field-group">
          <label className="field-label" htmlFor="bk-name">
            Họ tên khách đặt *
          </label>
          <input
            id="bk-name"
            type="text"
            className="field-input"
            placeholder="Nguyễn Văn A"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            required
          />
        </div>

        <div className="admin-grid-2">
          <div className="field-group">
            <label className="field-label" htmlFor="bk-phone">
              Số điện thoại *
            </label>
            <input
              id="bk-phone"
              type="tel"
              className="field-input"
              placeholder="0901234567"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              required
            />
          </div>
          <div className="field-group">
            <label className="field-label" htmlFor="bk-email">
              Email (tùy chọn)
            </label>
            <input
              id="bk-email"
              type="email"
              className="field-input"
              placeholder="khach@example.com"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
            />
          </div>
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="bk-notes">
            Ghi chú gửi lễ tân
          </label>
          <textarea
            id="bk-notes"
            className="field-textarea"
            style={{ minHeight: '72px' }}
            placeholder="VD: Nhận phòng muộn 18h, cần thêm gối..."
            value={specialRequests}
            onChange={(e) => setSpecialRequests(e.target.value)}
          />
        </div>

        {TURNSTILE_SITE_KEY && (
          <div className="field-group">
            <span className="field-label">Xác minh bảo mật</span>
            <div ref={turnstileContainerRef} className="turnstile-widget-slot" />
            {turnstileError && (
              <div className="price-sub" style={{ color: 'var(--theme-destructive)' }}>
                {turnstileError}
              </div>
            )}
          </div>
        )}

        <div className="sr-only-honeypot" aria-hidden="true">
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
          <div className="alert-box alert-error" role="alert">
            {submitError}
          </div>
        )}

        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Đang gửi yêu cầu giữ phòng...' : 'Gửi đơn đặt phòng (Chờ lễ tân xác nhận)'}
        </button>
      </form>
    </aside>
  );
}
