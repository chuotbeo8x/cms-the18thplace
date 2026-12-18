'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, Clock } from 'lucide-react';
import { cx } from '@/lib/cx';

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

  const isBanner = variant === 'banner_moss';
  const unitClass = cx(
    'flex flex-col gap-0.5 rounded-xl px-2 py-3.5 text-center',
    isBanner ? 'border border-current/25 bg-white/10' : 'border border-base-200 bg-white dark:border-base-800 dark:bg-base-950',
  );
  const timeLeft = targetMs && nowMs !== null ? computeTimeLeft(targetMs, nowMs) : null;

  return (
    <div className="flex flex-col gap-4">
      {targetMs && (
        <div className="tabular-nums" aria-live="off">
          {timeLeft?.expired ? (
            <div className="inline-flex items-center gap-2 text-sm font-semibold">
              <Clock size={15} aria-hidden="true" />
              <span>Chương trình ưu đãi đã kết thúc</span>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className={unitClass}>
                <strong className="text-2xl leading-tight">{timeLeft ? pad2(timeLeft.days) : '--'}</strong>
                <span className="text-xs opacity-85">Ngày</span>
              </div>
              <div className={unitClass}>
                <strong className="text-2xl leading-tight">{timeLeft ? pad2(timeLeft.hours) : '--'}</strong>
                <span className="text-xs opacity-85">Giờ</span>
              </div>
              <div className={unitClass}>
                <strong className="text-2xl leading-tight">{timeLeft ? pad2(timeLeft.minutes) : '--'}</strong>
                <span className="text-xs opacity-85">Phút</span>
              </div>
              <div className={unitClass}>
                <strong className="text-2xl leading-tight">{timeLeft ? pad2(timeLeft.seconds) : '--'}</strong>
                <span className="text-xs opacity-85">Giây</span>
              </div>
            </div>
          )}
        </div>
      )}

      {voucherCode && (
        <div className={cx('flex flex-col gap-1.5 rounded-xl border border-dashed px-4 py-3.5', isBanner ? 'border-current/40 bg-white/10' : 'border-brand-700 bg-white dark:border-brand-300 dark:bg-base-950')}>
          <span className="text-xs tracking-wider uppercase opacity-80">Mã ưu đãi LOM</span>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <code className="text-lg font-bold tracking-widest">{voucherCode}</code>
            <button
              type="button"
              className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-current px-3 text-sm font-semibold"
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
