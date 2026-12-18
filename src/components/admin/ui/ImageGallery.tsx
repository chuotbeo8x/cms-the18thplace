'use client';

import { useState } from 'react';
import { ArrowLeft, ArrowRight, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { MediaFolder } from '@/lib/media-constants';
import { Button } from './Button';
import { cx } from './cx';
import { controlClass, rowClass } from './styles';
import { UploadButton } from './ImageInput';

/** Chuyển phần tử ở vị trí from sang vị trí to, trả về mảng mới. */
export function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return items;
  const next = [...items];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

export interface ImageGalleryProps {
  value: string[];
  onChange: (urls: string[]) => void;
  folder: MediaFolder;
}

/** Album ảnh: kéo để đổi thứ tự (hoặc dùng nút mũi tên), thêm, xoá. Ảnh đầu là ảnh chính. */
export function ImageGallery({ value, onChange, folder }: ImageGalleryProps) {
  const t = useTranslations('admin.ui');
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [newUrl, setNewUrl] = useState('');

  function addUrl() {
    const url = newUrl.trim();
    if (!url) return;
    onChange([...value, url]);
    setNewUrl('');
  }

  return (
    <div className="flex flex-col gap-3">
      {value.length === 0 ? <p className="text-sm text-stone-500">{t('galleryEmpty')}</p> : null}
      <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
        {value.map((url, index) => (
          <li
            key={`${url}-${index}`}
            className={cx(
              'relative flex cursor-grab flex-col overflow-hidden rounded-lg border border-stone-200 bg-white',
              dragIndex === index && 'opacity-50',
            )}
            draggable
            onDragStart={() => setDragIndex(index)}
            onDragEnd={() => setDragIndex(null)}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              if (dragIndex !== null) onChange(moveItem(value, dragIndex, index));
              setDragIndex(null);
            }}
          >
            <img src={url} alt="" className="aspect-4/3 w-full bg-stone-100 object-cover" />
            {index === 0 ? <span className="absolute top-2 left-2 rounded-full bg-emerald-800 px-2 py-0.5 text-xs font-medium text-white">{t('coverImage')}</span> : null}
            <div className="flex justify-end gap-1 p-1">
              <Button
                size="sm"
                variant="ghost"
                iconOnly
                icon={<ArrowLeft size={16} aria-hidden="true" />}
                disabled={index === 0}
                onClick={() => onChange(moveItem(value, index, index - 1))}
              >
                {t('moveEarlier', { position: index + 1 })}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                iconOnly
                icon={<ArrowRight size={16} aria-hidden="true" />}
                disabled={index === value.length - 1}
                onClick={() => onChange(moveItem(value, index, index + 1))}
              >
                {t('moveLater', { position: index + 1 })}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                iconOnly
                icon={<Trash2 size={16} aria-hidden="true" />}
                onClick={() => onChange(value.filter((_, i) => i !== index))}
              >
                {t('removeImageAt', { position: index + 1 })}
              </Button>
            </div>
          </li>
        ))}
      </ol>
      <div className={rowClass}>
        <UploadButton folder={folder} size="sm" label={t('addImage')} onUploaded={(url) => onChange([...value, url])} />
        <input
          className={cx(controlClass, 'w-auto flex-1 basis-48')}
          value={newUrl}
          placeholder={t('imageUrlPlaceholder')}
          aria-label={t('addImageByUrl')}
          onChange={(event) => setNewUrl(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              addUrl();
            }
          }}
        />
        <Button size="sm" onClick={addUrl} disabled={!newUrl.trim()}>
          {t('addByUrl')}
        </Button>
      </div>
    </div>
  );
}
