'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CheckCircle2, CircleAlert, Info, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cx } from './cx';
import { focusRing } from './styles';

export type ToastTone = 'success' | 'error' | 'info';

export interface ToastInput {
  tone?: ToastTone;
  message: string;
  /** Nút phụ trong thông báo, ví dụ "Hoàn tác". */
  action?: { label: string; onAction: () => void };
}

interface ToastItem extends ToastInput {
  id: number;
}

/** Thông báo tự ẩn sau ngần này mili-giây; lỗi giữ lâu hơn để kịp đọc. */
const TOAST_DURATION_MS = { success: 4000, info: 4000, error: 8000 } as const;
const MAX_TOASTS = 3;

interface ToastApi {
  show: (toast: ToastInput) => void;
  success: (message: string, action?: ToastInput['action']) => void;
  error: (message: string) => void;
  info: (message: string) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

export function useOptionalToast(): ToastApi | null {
  return useContext(ToastContext);
}

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error('useToast must be used inside <ToastProvider>');
  return api;
}

const ICONS = { success: CheckCircle2, error: CircleAlert, info: Info } as const;

const TONE_CLASS: Record<ToastTone, string> = {
  success: 'border-green-200 [&>svg]:text-green-700',
  error: 'border-red-200 [&>svg]:text-red-700',
  info: 'border-stone-200 [&>svg]:text-sky-700',
};

function ToastView({ toast, onClose }: { toast: ToastItem; onClose: () => void }) {
  const t = useTranslations('admin.ui');
  const tone = toast.tone ?? 'info';
  const Icon = ICONS[tone];
  const duration = toast.action ? 8000 : TOAST_DURATION_MS[tone];
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const stop = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);

  const start = useCallback(() => {
    stop();
    timer.current = setTimeout(() => onCloseRef.current(), duration);
  }, [duration, stop]);

  useEffect(() => {
    start();
    return stop;
  }, [start, stop]);

  return (
    <div
      className={cx(
        'pointer-events-auto flex w-full items-start gap-3 rounded-lg border bg-white px-4 py-3 text-sm text-stone-900 shadow-lg',
        TONE_CLASS[tone],
      )}
      role={tone === 'error' ? 'alert' : 'status'}
      onMouseEnter={stop}
      onMouseLeave={start}
      onFocus={stop}
      onBlur={start}
    >
      <Icon size={18} aria-hidden="true" className="mt-0.5 flex-none" />
      <span className="min-w-0 flex-1">{toast.message}</span>
      {toast.action ? (
        <button
          type="button"
          className={cx('flex-none rounded font-semibold text-emerald-800 underline-offset-2 hover:underline', focusRing)}
          onClick={() => {
            toast.action?.onAction();
            onClose();
          }}
        >
          {toast.action.label}
        </button>
      ) : null}
      <button type="button" className={cx('-m-1 flex-none rounded p-1 text-stone-500 hover:bg-stone-100 hover:text-stone-900', focusRing)} onClick={onClose} aria-label={t('close')}>
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const remove = useCallback((id: number) => setToasts((list) => list.filter((item) => item.id !== id)), []);
  const show = useCallback((toast: ToastInput) => {
    const id = nextId.current++;
    setToasts((list) => [...list, { ...toast, id }].slice(-MAX_TOASTS));
  }, []);
  const api = useMemo<ToastApi>(
    () => ({
      show,
      success: (message, action) => show({ tone: 'success', message, action }),
      error: (message) => show({ tone: 'error', message }),
      info: (message) => show({ tone: 'info', message }),
    }),
    [show],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed right-4 bottom-4 left-4 z-[100] flex flex-col items-end gap-2 sm:left-auto sm:w-96" aria-live="polite">
        {toasts.map((toast) => (
          <ToastView key={toast.id} toast={toast} onClose={() => remove(toast.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}
