'use client';

import { useRef, useState } from 'react';
import { ImagePlus, Trash2, Upload } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { AdminApiError, uploadAdminImage } from '@/lib/admin-api';
import { MAX_IMAGE_BYTES, type MediaFolder } from '@/lib/media-constants';
import { Button } from './Button';
import { controlClass, rowClass } from './styles';
import { useToast } from './Toast';
import { useAdminErrorMessage } from './use-admin-error';

export const IMAGE_ACCEPT = 'image/png,image/jpeg,image/webp,image/gif';

/** Tải một ảnh lên rồi trả về đường link; báo lỗi bằng thông báo chung. */
export function useImageUpload(folder: MediaFolder) {
  const [uploading, setUploading] = useState(false);
  const toast = useToast();
  const errorMessage = useAdminErrorMessage();
  const t = useTranslations('admin.ui');

  async function upload(file: File | undefined): Promise<string | null> {
    if (!file) return null;
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error(errorMessage(new AdminApiError('file_too_large', 400)));
      return null;
    }
    setUploading(true);
    try {
      const result = await uploadAdminImage(file, folder);
      toast.success(t('imageUploaded'));
      return result.url;
    } catch (error) {
      toast.error(errorMessage(error));
      return null;
    } finally {
      setUploading(false);
    }
  }
  return { upload, uploading };
}

/** Nút mở hộp chọn tệp ảnh. */
export function UploadButton({
  folder,
  onUploaded,
  label,
  size = 'md',
  disabled = false,
}: {
  folder: MediaFolder;
  onUploaded: (url: string) => void;
  label?: string;
  size?: 'sm' | 'md';
  disabled?: boolean;
}) {
  const t = useTranslations('admin.ui');
  const inputRef = useRef<HTMLInputElement>(null);
  const { upload, uploading } = useImageUpload(folder);
  return (
    <>
      <Button
        size={size}
        icon={<Upload size={16} aria-hidden="true" />}
        loading={uploading}
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
      >
        {label ?? t('uploadImage')}
      </Button>
      <input
        ref={inputRef}
        type="file"
        accept={IMAGE_ACCEPT}
        disabled={disabled}
        hidden
        onChange={async (event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          const url = await upload(file);
          if (url) onUploaded(url);
        }}
      />
    </>
  );
}

export interface ImageInputProps {
  id?: string;
  value: string;
  onChange: (url: string) => void;
  folder: MediaFolder;
  describedBy?: string;
  disabled?: boolean;
}

/** Một ảnh: xem ảnh, tải ảnh khác, dán đường link, hoặc xoá. */
export function ImageInput({ id, value, onChange, folder, describedBy, disabled = false }: ImageInputProps) {
  const t = useTranslations('admin.ui');
  return (
    <div className="flex flex-wrap items-start gap-3">
      <div className="flex aspect-4/3 w-32 flex-none items-center justify-center overflow-hidden rounded-lg border border-stone-200 bg-stone-100">
        {value ? (
          <img src={value} alt="" className="size-full object-cover" />
        ) : (
          <span className="flex flex-col items-center gap-1 px-2 text-center text-xs text-stone-500">
            <ImagePlus size={24} aria-hidden="true" />
            {t('noImage')}
          </span>
        )}
      </div>
      <div className="flex min-w-48 flex-1 flex-col gap-2">
        <input
          id={id}
          className={controlClass}
          value={value}
          disabled={disabled}
          placeholder={t('imageUrlPlaceholder')}
          aria-describedby={describedBy}
          onChange={(event) => onChange(event.target.value.trim())}
        />
        <div className={rowClass}>
          <UploadButton folder={folder} onUploaded={onChange} size="sm" disabled={disabled} />
          {value ? (
            <Button
              size="sm"
              variant="ghost"
              icon={<Trash2 size={16} aria-hidden="true" />}
              disabled={disabled}
              onClick={() => onChange('')}
            >
              {t('removeImage')}
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
