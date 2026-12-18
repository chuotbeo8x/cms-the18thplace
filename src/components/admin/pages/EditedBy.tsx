'use client';

import { useTranslations } from 'next-intl';
import { SHARED_ACTOR_ID } from '@/lib/admin-roles';
import type { EditorRef } from '@/lib/types';

/** Dòng nhỏ "Sửa lần cuối bởi …" dưới tiêu đề bài viết hoặc phòng. */
export function EditedBy({ by }: { by: EditorRef }) {
  const t = useTranslations('admin.users');
  const name = by.id === SHARED_ACTOR_ID ? t('sharedActor') : by.name;
  return <p className="text-sm text-stone-500 tabular-nums">{t('editedBy', { name })}</p>;
}
