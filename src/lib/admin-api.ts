import type { MediaFolder } from './media-upload';

/**
 * Cách duy nhất để màn hình admin gọi API của CMS.
 * Lỗi luôn trả về dạng AdminApiError có mã (code); màn hình đổi mã thành câu dễ hiểu
 * bằng useAdminErrorMessage(), không hiện nguyên văn câu báo lỗi từ máy chủ.
 */
export class AdminApiError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
  ) {
    super(code);
    this.name = 'AdminApiError';
  }
}

export const NETWORK_ERROR_CODE = 'network_error';

export async function adminFetch<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { cache: 'no-store', ...init });
  } catch {
    throw new AdminApiError(NETWORK_ERROR_CODE, 0);
  }
  const data = (await res.json().catch(() => null)) as (T & { error?: unknown }) | null;
  if (!res.ok) {
    const code = data && typeof data.error === 'string' ? data.error : `http_${res.status}`;
    throw new AdminApiError(code, res.status);
  }
  return data as T;
}

/** Gửi JSON (POST, PUT, DELETE...) và nhận JSON. */
export function adminSend<T>(url: string, method: string, body?: unknown): Promise<T> {
  return adminFetch<T>(url, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export interface UploadedImage {
  url: string;
  backend: 'firebase_storage' | 'local_uploads';
}

export function uploadAdminImage(file: File, folder: MediaFolder): Promise<UploadedImage> {
  const form = new FormData();
  form.set('file', file);
  form.set('folder', folder);
  return adminFetch<UploadedImage>('/api/admin/upload', { method: 'POST', body: form });
}
