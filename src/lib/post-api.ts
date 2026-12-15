import type { NextResponse } from 'next/server';
import { canDeletePost, decidePostWrite, editorRefOf } from './admin-roles';
import { jsonError } from './api-utils';
import type { AdminPrincipal } from './auth';
import { recordAudit } from './admin-users-store';
import { getCmsState, upsertCmsPost } from './cms-store';
import { fetchLomCatalog } from './lom-client';
import type { CmsPost } from './types';

/**
 * Lưu bài viết, dùng chung cho tạo mới (POST) và sửa (PUT):
 * kiểm tra dữ liệu, phòng và cơ sở trên LOM, quyền của người đang đăng nhập, rồi ghi nhật ký khi đăng hoặc gỡ.
 */
export async function savePostFromRequest(
  principal: AdminPrincipal,
  body: Record<string, unknown>,
  id?: string,
): Promise<{ post: CmsPost } | { denied: NextResponse }> {
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const bodyMarkdown = typeof body.bodyMarkdown === 'string' ? body.bodyMarkdown.trim() : '';
  if (!title || !bodyMarkdown) {
    return { denied: jsonError('invalid_post_input', 400, 'Vui lòng nhập đầy đủ tiêu đề và nội dung bài viết.') };
  }

  const status: CmsPost['status'] = body.status === 'published' ? 'published' : 'draft';
  const existing = id ? (await getCmsState()).posts.find((post) => post.id === id) ?? null : null;
  if (id && !existing) {
    return { denied: jsonError('not_found', 404, 'Không tìm thấy bài viết cần cập nhật.') };
  }
  const decision = decidePostWrite(principal, existing, status);
  if (decision !== 'ok') {
    return { denied: jsonError(decision, 403, 'Tài khoản này chưa có quyền lưu bài này.') };
  }

  const attachedSpaceIds = Array.isArray(body.attachedSpaceIds)
    ? body.attachedSpaceIds.filter((s): s is string => typeof s === 'string' && s.trim() !== '')
    : [];
  const locationCode = typeof body.locationCode === 'string' ? body.locationCode.trim().toUpperCase() : '';

  const catalog = await fetchLomCatalog();
  const activeSpaceIds = new Set(catalog.locations.flatMap((l) => l.spaces.map((s) => s.id)));
  const activeLocCodes = new Set(catalog.locations.map((l) => l.code.trim().toUpperCase()));
  if (attachedSpaceIds.some((spaceId) => !activeSpaceIds.has(spaceId))) {
    return {
      denied: jsonError('invalid_attached_space', 400, 'Chỉ được gắn bài viết vào phòng thật đang mở bán trên LOM.'),
    };
  }
  if (locationCode && !activeLocCodes.has(locationCode)) {
    return {
      denied: jsonError('invalid_location_code', 400, 'Mã cơ sở không tồn tại hoặc chưa mở đặt trực tuyến trên LOM.'),
    };
  }

  const actor = editorRefOf(principal);
  const post = await upsertCmsPost(
    {
      id,
      title,
      bodyMarkdown,
      slug: typeof body.slug === 'string' ? body.slug : undefined,
      excerpt: typeof body.excerpt === 'string' ? body.excerpt : undefined,
      category: typeof body.category === 'string' ? body.category : undefined,
      coverImageUrl: typeof body.coverImageUrl === 'string' ? body.coverImageUrl : undefined,
      status,
      locationCode,
      attachedSpaceIds,
      seoTitle: typeof body.seoTitle === 'string' ? body.seoTitle : undefined,
      seoDescription: typeof body.seoDescription === 'string' ? body.seoDescription : undefined,
    },
    actor,
  );

  const wasPublished = existing?.status === 'published';
  if (post.status === 'published' && !wasPublished) await recordAudit(actor, 'post.publish', post.title);
  if (post.status === 'draft' && wasPublished) await recordAudit(actor, 'post.unpublish', post.title);
  return { post };
}

/** Xoá bài: người viết bài chỉ xoá được bài nháp của mình. */
export async function checkPostDelete(
  principal: AdminPrincipal,
  id: string,
): Promise<{ post: CmsPost } | { denied: NextResponse }> {
  const post = (await getCmsState()).posts.find((item) => item.id === id);
  if (!post) return { denied: jsonError('not_found', 404, 'Không tìm thấy bài viết cần xóa.') };
  if (!canDeletePost(principal, post)) {
    return { denied: jsonError('not_your_post', 403, 'Tài khoản này chưa có quyền xoá bài này.') };
  }
  return { post };
}
