'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight, Calendar, User } from 'lucide-react';
import {
  addDaysIso,
  formatCurrency,
  formatIsoDateVi,
  isValidIsoDate,
  sanitizeUrl,
  todayIsoInTz,
} from '@/lib/format';
import {
  brandTextClass,
  buttonClass,
  cardClass,
  cardGridClass,
  cardTitleClass,
  fieldGroupClass,
  fieldInputClass,
  fieldLabelClass,
  metaClass,
  noticeClass,
  panelClass,
  surfaceClass,
} from './site-ui';
import { cx } from '@/lib/cx';
import type { LomAvailabilityResponse, MergedLocation, MergedSpace } from '@/lib/types';

interface AvailabilitySearchWidgetProps {
  locations: MergedLocation[];
  spaces: MergedSpace[];
  floating?: boolean;
  compact?: boolean;
  defaultLocationCode?: string;
  todayIso?: string;
}

export function AvailabilitySearchWidget({
  locations,
  spaces,
  floating = false,
  compact = false,
  defaultLocationCode,
  todayIso,
}: AvailabilitySearchWidgetProps) {
  const [today] = useState(() =>
    todayIso && isValidIsoDate(todayIso) ? todayIso : todayIsoInTz('Asia/Ho_Chi_Minh'),
  );
  const normalizedDefaultCode = defaultLocationCode?.trim().toUpperCase() || '';
  const defaultLocId =
    (normalizedDefaultCode
      ? locations.find((l) => l.code.toUpperCase() === normalizedDefaultCode)?.id
      : undefined) ??
    locations[0]?.id ??
    '';

  const [selectedLocationId, setSelectedLocationId] = useState<string | null>(null);
  const locationId =
    selectedLocationId && locations.some((l) => l.id === selectedLocationId)
      ? selectedLocationId
      : defaultLocId;

  const [checkIn, setCheckIn] = useState(() => addDaysIso(today, 2));
  const [checkOut, setCheckOut] = useState(() => addDaysIso(today, 4));
  const [guests, setGuests] = useState('2');
  const [voucherCode, setVoucherCode] = useState('');
  const [searchedVoucher, setSearchedVoucher] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<LomAvailabilityResponse | null>(null);

  if (locations.length === 0) {
    return null;
  }

  function handleCheckInChange(nextCheckIn: string) {
    setCheckIn(nextCheckIn);
    if (isValidIsoDate(nextCheckIn) && (!isValidIsoDate(checkOut) || nextCheckIn >= checkOut)) {
      setCheckOut(addDaysIso(nextCheckIn, 1));
    }
  }

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!isValidIsoDate(checkIn) || !isValidIsoDate(checkOut) || checkIn >= checkOut) {
      setResults(null);
      setError('Ngày trả phòng phải sau ngày nhận phòng ít nhất 1 đêm.');
      return;
    }

    const normalizedVoucher = voucherCode.trim().toUpperCase();
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        locationId,
        checkIn,
        checkOut,
        guests: String(Math.min(50, Math.max(1, Number(guests) || 1))),
      });
      if (normalizedVoucher) qs.set('voucherCode', normalizedVoucher);

      const res = await fetch(`/api/lom/availability?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        setResults(null);
        setError(json.message || 'Không kiểm tra được phòng trống lúc này.');
      } else {
        setResults(json as LomAvailabilityResponse);
        setSearchedVoucher(normalizedVoucher);
      }
    } catch {
      setError('Không kết nối được tới máy chủ kiểm tra phòng trống.');
    } finally {
      setLoading(false);
    }
  }

  const checkOutMin = isValidIsoDate(checkIn) ? addDaysIso(checkIn, 1) : addDaysIso(today, 1);

  const fieldInput = cx(fieldInputClass, 'tabular-nums');
  const withIcon = cx(fieldInput, 'pl-9');
  const iconClass = 'pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-base-500';

  return (
    <div
      className={
        floating
          ? cx(surfaceClass, 'rounded-2xl shadow-lg', compact ? 'p-4 shadow-sm sm:px-5' : 'p-5 sm:p-6')
          : cx(panelClass, compact && 'p-4')
      }
    >
      <form
        onSubmit={handleSearch}
        className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_0.7fr_1fr_auto]"
      >
        <div className={fieldGroupClass}>
          <label className={fieldLabelClass} htmlFor="search-location">
            Cơ sở
          </label>
          {locations.length === 1 ? (
            <input
              id="search-location"
              type="text"
              readOnly
              value={`${locations[0].name} (${locations[0].code})`}
              className={cx(fieldInputClass, 'cursor-default')}
            />
          ) : (
            <select
              id="search-location"
              className={fieldInputClass}
              value={locationId}
              onChange={(e) => setSelectedLocationId(e.target.value)}
            >
              {locations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.name} ({loc.code})
                </option>
              ))}
            </select>
          )}
        </div>

        <div className={fieldGroupClass}>
          <label className={fieldLabelClass} htmlFor="search-checkin">
            Nhận phòng
          </label>
          <div className="relative">
            <Calendar size={14} aria-hidden="true" className={iconClass} />
            <input
              id="search-checkin"
              type="date"
              min={today}
              className={withIcon}
              value={checkIn}
              onChange={(e) => handleCheckInChange(e.target.value)}
              required
            />
          </div>
        </div>

        <div className={fieldGroupClass}>
          <label className={fieldLabelClass} htmlFor="search-checkout">
            Trả phòng
          </label>
          <div className="relative">
            <Calendar size={14} aria-hidden="true" className={iconClass} />
            <input
              id="search-checkout"
              type="date"
              min={checkOutMin}
              className={withIcon}
              value={checkOut}
              onChange={(e) => setCheckOut(e.target.value)}
              required
            />
          </div>
        </div>

        <div className={fieldGroupClass}>
          <label className={fieldLabelClass} htmlFor="search-guests">
            Khách
          </label>
          <div className="relative">
            <User size={14} aria-hidden="true" className={iconClass} />
            <input
              id="search-guests"
              type="number"
              min={1}
              max={20}
              className={withIcon}
              value={guests}
              onChange={(e) => setGuests(e.target.value)}
              required
            />
          </div>
        </div>

        <div className={fieldGroupClass}>
          <label className={fieldLabelClass} htmlFor="search-voucher">
            Mã ưu đãi (Tùy chọn)
          </label>
          <input
            id="search-voucher"
            type="text"
            placeholder="Nhập mã"
            className={fieldInputClass}
            value={voucherCode}
            onChange={(e) => setVoucherCode(e.target.value)}
          />
        </div>

        <button type="submit" className={buttonClass('primary', 'md', 'sm:col-span-2 lg:col-span-1')} disabled={loading}>
          <span>{loading ? 'Đang kiểm tra...' : 'Kiểm tra phòng trống & giá'}</span>
          <ArrowRight size={15} aria-hidden="true" />
        </button>
      </form>

      {error && (
        <div className={noticeClass('danger', 'mt-4')} role="alert">
          {error}
        </div>
      )}

      {results && (
        <div className="mt-6">
          <div className={metaClass}>
            Tìm thấy <strong className="text-base-900 dark:text-base-50">{results.spaces.length}</strong> phòng trống tại{' '}
            <strong>{results.location.name}</strong> từ {formatIsoDateVi(results.checkIn)} đến{' '}
            {formatIsoDateVi(results.checkOut)} ({results.guests} khách)
          </div>

          {results.spaces.length === 0 ? (
            <div className={noticeClass('danger', 'mt-3')}>
              Không còn phòng trống phù hợp với số khách hoặc ngày đã chọn. Bạn hãy thử đổi ngày hoặc giảm số khách mỗi phòng nhé.
            </div>
          ) : (
            <div className={cx(cardGridClass(3), 'mt-4')}>
              {results.spaces.map((avail) => {
                const merged = spaces.find((s) => s.id === avail.id);
                const slug = merged?.slug ?? avail.id;
                const displayName = merged?.displayName ?? avail.name;
                const img = merged?.primaryImageUrl || sanitizeUrl(avail.images[0]) || '/images/room-deluxe.jpg';
                const detailQuery = new URLSearchParams({
                  checkIn: results.checkIn,
                  checkOut: results.checkOut,
                  guests: String(results.guests),
                });
                if (searchedVoucher) detailQuery.set('voucher', searchedVoucher);

                return (
                  <div key={avail.id} className={cx(cardClass, 'flex flex-col')}>
                    <img src={img} alt={displayName} className="aspect-[4/3] w-full object-cover" />
                    <div className="flex flex-1 flex-col gap-2 p-5">
                      <div className={cx(metaClass, 'flex flex-wrap gap-2 text-xs')}>
                        <span>{avail.code}</span>
                        <span aria-hidden="true">•</span>
                        <span>Tối đa {avail.capacity} khách</span>
                      </div>
                      <h3 className={cx(cardTitleClass, 'text-lg')}>{displayName}</h3>
                      <div className={cx(metaClass, 'tabular-nums')}>
                        {avail.quote.nights} đêm · Tổng báo giá chuẩn:{' '}
                        <strong className={cx(brandTextClass, 'text-base')}>
                          {formatCurrency(avail.quote.totalAmount, avail.quote.currency)}
                        </strong>
                      </div>
                      {avail.quote.extraGuestFeeTotal > 0 && (
                        <div className={cx(metaClass, 'text-xs tabular-nums')}>
                          Đã gồm phụ thu {avail.quote.extraGuests} khách thêm:{' '}
                          {formatCurrency(avail.quote.extraGuestFeeTotal, avail.quote.currency)}
                        </div>
                      )}
                      {avail.quote.discountAmount > 0 && (
                        <div className="text-xs font-semibold text-green-700 tabular-nums dark:text-green-400">
                          Đã giảm: -{formatCurrency(avail.quote.discountAmount, avail.quote.currency)}
                        </div>
                      )}
                      {avail.voucherError && (
                        <div className="text-xs text-amber-700 dark:text-amber-400">
                          Mã ưu đãi chưa áp dụng được cho phòng này.
                        </div>
                      )}
                      <Link
                        href={`/phong/${encodeURIComponent(slug)}?${detailQuery.toString()}`}
                        className={buttonClass('primary', 'md', 'mt-auto')}
                      >
                        Chọn & Đặt phòng này
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
