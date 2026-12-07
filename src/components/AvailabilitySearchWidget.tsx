'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight, Calendar, User } from 'lucide-react';
import { formatCurrency } from '@/lib/format';
import type { LomAvailabilityResponse, MergedLocation, MergedSpace } from '@/lib/types';

interface AvailabilitySearchWidgetProps {
  locations: MergedLocation[];
  spaces: MergedSpace[];
  previewThemeId?: string | null;
  floating?: boolean;
  compact?: boolean;
  defaultLocationCode?: string;
}

function defaultStayDates() {
  const now = Date.now();
  return {
    checkIn: new Date(now + 2 * 86_400_000).toISOString().slice(0, 10),
    checkOut: new Date(now + 4 * 86_400_000).toISOString().slice(0, 10),
  };
}

export function AvailabilitySearchWidget({
  locations,
  spaces,
  previewThemeId,
  floating = false,
  compact = false,
  defaultLocationCode,
}: AvailabilitySearchWidgetProps) {
  const initialDates = defaultStayDates();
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

  const [checkIn, setCheckIn] = useState(initialDates.checkIn);
  const [checkOut, setCheckOut] = useState(initialDates.checkOut);
  const [guests, setGuests] = useState('2');
  const [voucherCode, setVoucherCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<LomAvailabilityResponse | null>(null);

  if (locations.length === 0) {
    return null;
  }

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        locationId,
        checkIn,
        checkOut,
        guests: String(Math.max(1, Number(guests) || 1)),
      });
      if (voucherCode.trim()) qs.set('voucherCode', voucherCode.trim().toUpperCase());

      const res = await fetch(`/api/lom/availability?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        setResults(null);
        setError(json.message || 'Không kiểm tra được phòng trống từ LOM.');
      } else {
        setResults(json as LomAvailabilityResponse);
      }
    } catch {
      setError('Không kết nối được tới máy chủ kiểm tra phòng trống.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className={
        floating
          ? `editorial-booking-bar-shell${compact ? ' is-compact' : ''}`
          : `search-panel${compact ? ' is-compact' : ''}`
      }
    >
      <form onSubmit={handleSearch} className={floating ? 'editorial-booking-bar' : 'search-grid'}>
        <div className={floating ? 'editorial-booking-field' : 'field-group'}>
          <label className={floating ? 'editorial-booking-label' : 'field-label'} htmlFor="search-location">
            Cơ sở
          </label>
          {locations.length === 1 ? (
            <div
              id="search-location"
              className={floating ? 'editorial-booking-select' : 'field-select'}
              style={{ display: 'flex', alignItems: 'center', cursor: 'default' }}
              aria-readonly="true"
            >
              {locations[0].name} ({locations[0].code})
            </div>
          ) : (
            <select
              id="search-location"
              className={floating ? 'editorial-booking-select' : 'field-select'}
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

        <div className={floating ? 'editorial-booking-field' : 'field-group'}>
          <label className={floating ? 'editorial-booking-label' : 'field-label'} htmlFor="search-checkin">
            Nhận phòng
          </label>
          <div className={floating ? 'editorial-date-box' : undefined}>
            {floating && <Calendar size={14} aria-hidden="true" className="editorial-field-icon" />}
            <input
              id="search-checkin"
              type="date"
              className={floating ? 'editorial-date-input tabular-nums' : 'field-input tabular-nums'}
              value={checkIn}
              onChange={(e) => setCheckIn(e.target.value)}
              required
            />
          </div>
        </div>

        <div className={floating ? 'editorial-booking-field' : 'field-group'}>
          <label className={floating ? 'editorial-booking-label' : 'field-label'} htmlFor="search-checkout">
            Trả phòng
          </label>
          <div className={floating ? 'editorial-date-box' : undefined}>
            {floating && <Calendar size={14} aria-hidden="true" className="editorial-field-icon" />}
            <input
              id="search-checkout"
              type="date"
              className={floating ? 'editorial-date-input tabular-nums' : 'field-input tabular-nums'}
              value={checkOut}
              onChange={(e) => setCheckOut(e.target.value)}
              required
            />
          </div>
        </div>

        <div className={floating ? 'editorial-booking-field' : 'field-group'}>
          <label className={floating ? 'editorial-booking-label' : 'field-label'} htmlFor="search-guests">
            Khách
          </label>
          <div className={floating ? 'editorial-guests-wrap' : undefined}>
            <input
              id="search-guests"
              type="number"
              min={1}
              max={20}
              className={floating ? 'editorial-guests-input tabular-nums' : 'field-input tabular-nums'}
              value={guests}
              onChange={(e) => setGuests(e.target.value)}
              required
            />
            {floating && <User size={14} aria-hidden="true" className="editorial-field-icon" />}
          </div>
        </div>

        <div className={floating ? 'editorial-booking-field' : 'field-group'}>
          <label className={floating ? 'editorial-booking-label' : 'field-label'} htmlFor="search-voucher">
            Mã ưu đãi (Tùy chọn)
          </label>
          <input
            id="search-voucher"
            type="text"
            placeholder="Nhập mã"
            className={floating ? 'editorial-promo-input' : 'field-input'}
            value={voucherCode}
            onChange={(e) => setVoucherCode(e.target.value)}
          />
        </div>

        <button type="submit" className={floating ? 'editorial-btn-booking' : 'btn btn-primary'} disabled={loading}>
          <span>{loading ? 'Đang kiểm tra...' : 'Kiểm tra phòng trống & giá'}</span>
          <ArrowRight size={15} aria-hidden="true" className="btn-arrow" />
        </button>
      </form>

      {error && (
        <div className="alert-box alert-error" role="alert" style={{ marginTop: '1rem' }}>
          {error}
        </div>
      )}

      {results && (
        <div style={{ marginTop: '1.35rem' }}>
          <div style={{ fontSize: '0.92rem', color: 'var(--theme-muted)' }}>
            Tìm thấy <strong style={{ color: 'var(--theme-ink)' }}>{results.spaces.length}</strong> phòng trống tại{' '}
            <strong>{results.location.name}</strong> từ {results.checkIn} đến {results.checkOut} ({results.guests} khách)
          </div>

          {results.spaces.length === 0 ? (
            <div className="alert-box alert-error" style={{ marginTop: '0.75rem' }}>
              Không còn phòng trống phù hợp với số khách hoặc ngày đã chọn. Bạn hãy thử đổi ngày hoặc giảm số khách mỗi phòng nhé.
            </div>
          ) : (
            <div className="search-results-grid">
              {results.spaces.map((avail) => {
                const merged = spaces.find((s) => s.id === avail.id);
                const slug = merged?.slug ?? avail.id;
                const displayName = merged?.displayName ?? avail.name;
                const img = merged?.primaryImageUrl ?? avail.images[0] ?? '/images/room-deluxe.jpg';
                const detailQuery = new URLSearchParams({
                  checkIn: results.checkIn,
                  checkOut: results.checkOut,
                  guests: String(results.guests),
                });
                if (voucherCode.trim()) detailQuery.set('voucher', voucherCode.trim().toUpperCase());
                if (previewThemeId) detailQuery.set('theme', previewThemeId);

                return (
                  <div key={avail.id} className="availability-result-card">
                    <img src={img} alt={displayName} />
                    <div className="availability-result-body">
                      <div className="card-meta">
                        <span>{avail.code}</span>
                        <span>•</span>
                        <span>Tối đa {avail.capacity} khách</span>
                      </div>
                      <h3 className="card-title" style={{ fontSize: '1.1rem' }}>
                        {displayName}
                      </h3>
                      <div style={{ fontSize: '0.84rem', color: 'var(--theme-muted)' }} className="tabular-nums">
                        {avail.quote.nights} đêm · Tổng báo giá chuẩn:{' '}
                        <strong style={{ color: 'var(--theme-primary)', fontSize: '1rem' }}>
                          {formatCurrency(avail.quote.totalAmount, avail.quote.currency)}
                        </strong>
                      </div>
                      {avail.quote.extraGuestFeeTotal > 0 && (
                        <div className="price-sub tabular-nums">
                          Đã gồm phụ thu {avail.quote.extraGuests} khách thêm:{' '}
                          {formatCurrency(avail.quote.extraGuestFeeTotal, avail.quote.currency)}
                        </div>
                      )}
                      {avail.quote.discountAmount > 0 && (
                        <div className="price-sub tabular-nums" style={{ color: 'var(--success)', fontWeight: 600 }}>
                          Đã giảm: -{formatCurrency(avail.quote.discountAmount, avail.quote.currency)}
                        </div>
                      )}
                      {avail.voucherError && (
                        <div className="price-sub" style={{ color: 'var(--warning)' }}>
                          Mã ưu đãi chưa áp dụng được cho phòng này ({avail.voucherError}).
                        </div>
                      )}
                      <Link
                        href={`/phong/${encodeURIComponent(slug)}?${detailQuery.toString()}`}
                        className="btn btn-primary"
                        style={{ marginTop: 'auto' }}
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
