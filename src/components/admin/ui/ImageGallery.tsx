'use client';

import { useState } from 'react';
import { ArrowLeft, ArrowRight, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { MediaFolder } from '@/lib/media-constants';
import { Button } from './Button';
import { cx } from './cx';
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
    <div className="aui-gallery">
      {value.length === 0 ? <p className="aui-gallery__empty">{t('galleryEmpty')}</p> : null}
      <ol className="aui-gallery__grid">
        {value.map((url, index) => (
          <li
            key={`${url}-${index}`}
            className={cx('aui-gallery__item', dragIndex === index && 'is-dragging')}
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
            <img src={url} alt="" />
            {index === 0 ? <span className="aui-gallery__cover">{t('coverImage')}</span> : null}
            <div className="aui-gallery__actions">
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
      <div className="aui-row aui-gallery__add">
        <UploadButton folder={folder} size="sm" label={t('addImage')} onUploaded={(url) => onChange([...value, url])} />
        <input
          className="aui-input aui-gallery__url"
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
