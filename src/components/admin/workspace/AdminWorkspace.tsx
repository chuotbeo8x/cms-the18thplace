'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ConfirmDialog } from '@/components/admin/ui';
import { AdminApiError, adminFetch } from '@/lib/admin-api';
import type { AdminViewer } from '@/lib/admin-roles';
import type { AdminStatePayload } from '@/lib/admin-state';

interface AdminWorkspaceValue {
  /** Người đang đăng nhập và vai trò của họ. */
  viewer: AdminViewer;
  data: AdminStatePayload | null;
  loading: boolean;
  error: unknown;
  /** Tải lại dữ liệu từ máy chủ (phòng từ LOM, bài viết, giao diện). */
  reload: () => Promise<void>;
  /** Cập nhật một phần dữ liệu ngay trên trình duyệt sau khi lưu xong. */
  patch: (partial: Partial<AdminStatePayload>) => void;
  /** Báo màn hình này còn thay đổi chưa lưu (key để nhiều form không đè nhau). */
  setUnsaved: (key: string, dirty: boolean) => void;
  /** Hỏi lại trước khi rời đi nếu còn thay đổi chưa lưu. Trả về true nếu được rời. */
  confirmLeave: () => Promise<boolean>;
}

const AdminWorkspaceContext = createContext<AdminWorkspaceValue | null>(null);

export function useAdminWorkspace(): AdminWorkspaceValue {
  const value = useContext(AdminWorkspaceContext);
  if (!value) throw new Error('useAdminWorkspace must be used inside AdminWorkspaceProvider');
  return value;
}

/** Báo cho khung admin biết form đang có thay đổi chưa lưu. */
export function useUnsavedChanges(key: string, dirty: boolean) {
  const { setUnsaved } = useAdminWorkspace();
  useEffect(() => {
    setUnsaved(key, dirty);
    return () => setUnsaved(key, false);
  }, [key, dirty, setUnsaved]);
}

/**
 * Giữ dữ liệu chung của mọi trang quản trị (tải một lần, dùng lại khi chuyển trang)
 * và hộp hỏi lại khi rời trang còn thay đổi chưa lưu.
 */
export function AdminWorkspaceProvider({ viewer, children }: { viewer: AdminViewer; children: ReactNode }) {
  const t = useTranslations('admin.unsaved');
  const router = useRouter();
  const [data, setData] = useState<AdminStatePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [unsavedKeys, setUnsavedKeys] = useState<Set<string>>(() => new Set());
  const [leavePrompt, setLeavePrompt] = useState(false);
  const leaveResolver = useRef<((ok: boolean) => void) | null>(null);
  const unsavedRef = useRef(unsavedKeys);
  useEffect(() => {
    unsavedRef.current = unsavedKeys;
  }, [unsavedKeys]);

  const reloadSeqRef = useRef(0);
  const leavePromiseRef = useRef<Promise<boolean> | null>(null);

  const handleLoadError = useCallback(
    (err: unknown) => {
      // Hết phiên đăng nhập: tải lại trang để hiện màn hình đăng nhập.
      if (err instanceof AdminApiError && err.status === 401) {
        router.refresh();
        return;
      }
      setError(err);
    },
    [router],
  );

  const reload = useCallback(async () => {
    const seq = ++reloadSeqRef.current;
    setLoading(true);
    setError(null);
    try {
      const payload = await adminFetch<AdminStatePayload>('/api/admin/state');
      if (seq === reloadSeqRef.current) setData(payload);
    } catch (err) {
      if (seq === reloadSeqRef.current) handleLoadError(err);
    } finally {
      if (seq === reloadSeqRef.current) setLoading(false);
    }
  }, [handleLoadError]);

  // Lần tải đầu: chỉ đặt state khi có kết quả, và bỏ qua nếu khung đã đóng.
  useEffect(() => {
    let active = true;
    const seq = reloadSeqRef.current;
    adminFetch<AdminStatePayload>('/api/admin/state')
      .then((payload) => {
        if (active && seq === reloadSeqRef.current) setData(payload);
      })
      .catch((err: unknown) => {
        if (active && seq === reloadSeqRef.current) handleLoadError(err);
      })
      .finally(() => {
        if (active && seq === reloadSeqRef.current) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [handleLoadError]);

  const patch = useCallback((partial: Partial<AdminStatePayload>) => {
    setData((prev) => (prev ? { ...prev, ...partial } : prev));
  }, []);

  const setUnsaved = useCallback((key: string, dirty: boolean) => {
    setUnsavedKeys((prev) => {
      if (prev.has(key) === dirty) return prev;
      const next = new Set(prev);
      if (dirty) next.add(key);
      else next.delete(key);
      return next;
    });
  }, []);

  const confirmLeave = useCallback(() => {
    if (unsavedRef.current.size === 0) return Promise.resolve(true);
    if (leavePromiseRef.current) return leavePromiseRef.current;
    setLeavePrompt(true);
    const pending = new Promise<boolean>((resolve) => {
      leaveResolver.current = resolve;
    });
    leavePromiseRef.current = pending;
    return pending;
  }, []);

  const answerLeave = (ok: boolean) => {
    setLeavePrompt(false);
    if (ok) {
      unsavedRef.current.clear();
      setUnsavedKeys(new Set());
    }
    leaveResolver.current?.(ok);
    leaveResolver.current = null;
    leavePromiseRef.current = null;
  };

  // Đóng tab hoặc tải lại trình duyệt khi còn thay đổi: trình duyệt tự hỏi lại.
  const hasUnsaved = unsavedKeys.size > 0;
  useEffect(() => {
    if (!hasUnsaved) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasUnsaved]);

  const value = useMemo<AdminWorkspaceValue>(
    () => ({ viewer, data, loading, error, reload, patch, setUnsaved, confirmLeave }),
    [viewer, data, loading, error, reload, patch, setUnsaved, confirmLeave],
  );

  return (
    <AdminWorkspaceContext.Provider value={value}>
      {children}
      <ConfirmDialog
        open={leavePrompt}
        title={t('title')}
        description={t('description')}
        confirmLabel={t('discard')}
        tone="danger"
        onConfirm={() => answerLeave(true)}
        onCancel={() => answerLeave(false)}
      />
    </AdminWorkspaceContext.Provider>
  );
}
