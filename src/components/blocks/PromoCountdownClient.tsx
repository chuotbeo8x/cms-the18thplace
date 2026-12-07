'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, Clock } from 'lucide-react';

interface PromoCountdownClientProps {
  endAt: string;
  voucherCode: string;
  variant: 'banner_moss' | 'card_warm';
}

interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  expired: boolean;
}

function parseEndTimestamp(endAt: string): number | null {
  const clean = endAt.trim();
  if (!clean) return null;
  // Treat YYYY-MM-DD as end of day local/UTC+7 friendly
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(clean) ? `${clean}T23:59:59+07:00` : clean;
  const ts = Date.parse(iso);
  return Number.isFinite(ts) ? ts : null;
}

function computeTimeLeft(targetMs: number, nowMs: number): TimeLeft {
  const diff = targetMs - nowMs;
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, expired: true };
  }
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { days, hours, minutes, seconds, expired: false };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function PromoCountdownClient({
  endAt,
  voucherCode,
  variant,
}: PromoCountdownClientProps) {
  const targetMs = parseEndTimestamp(endAt);
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!targetMs) return;
    const tick = () => setNowMs(Date.now());
    const initTimer = window.setTimeout(tick, 0);
    const interval = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(interval);
    };
  }, [targetMs]);

  async function handleCopy() {
    if (!voucherCode) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(voucherCode);
      } else {
        const ta = document.createElement('textarea');
        ta.value = voucherCode;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
    }
  }

  const timeLeft = targetMs && nowMs !== null ? computeTimeLeft(targetMs, nowMs) : null;

  return (
    <div className={`blk-countdown-controls is-${variant}`}>
      {targetMs && (
        <div className="blk-countdown-timer tabular-nums" aria-live="off">
          {timeLeft?.expired ? (
            <div className="blk-countdown-expired">
              <Clock size={15} aria-hidden="true" />
              <span>Chương trình ưu đãi đã kết thúc</span>
            </div>
          ) : (
            <div className="blk-countdown-units">
              <div className="blk-countdown-unit">
                <strong>{timeLeft ? pad2(timeLeft.days) : '--'}</strong>
                <span>Ngày</span>
              </div>
              <div className="blk-countdown-unit">
                <strong>{timeLeft ? pad2(timeLeft.hours) : '--'}</strong>
                <span>Giờ</span>
              </div>
              <div className="blk-countdown-unit">
                <strong>{timeLeft ? pad2(timeLeft.minutes) : '--'}</strong>
                <span>Phút</span>
              </div>
              <div className="blk-countdown-unit">
                <strong>{timeLeft ? pad2(timeLeft.seconds) : '--'}</strong>
                <span>Giây</span>
              </div>
            </div>
          )}
        </div>
      )}

      {voucherCode && (
        <div className="blk-voucher-box">
          <span className="blk-voucher-label">Mã ưu đãi LOM</span>
          <div className="blk-voucher-row">
            <code className="blk-voucher-code">{voucherCode}</code>
            <button
              type="button"
              className="blk-voucher-copy-btn"
              onClick={() => void handleCopy()}
              aria-label={`Sao chép mã ưu đãi ${voucherCode}`}
            >
              {copied ? (
                <>
                  <Check size={14} aria-hidden="true" />
                  <span>Đã sao chép</span>
                </>
              ) : (
                <>
                  <Copy size={14} aria-hidden="true" />
                  <span>Sao chép mã</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
