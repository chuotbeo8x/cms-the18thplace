import { NextResponse } from 'next/server';
import { handleGatewayError, jsonError, requireAdminOr401 } from '@/lib/api-utils';
import { deleteCmsPost, upsertCmsPost } from '@/lib/cms-store';
import { fetchLomCatalog } from '@/lib/lom-client';

export async function PUT(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const denied = requireAdminOr401(req);
  if (denied) return denied;

  const { id } = await context.params;
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonError('invalid_request', 400, 'Dữ liệu bài viết không hợp lệ.');
  }

  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const bodyMarkdown = typeof body.bodyMarkdown === 'string' ? body.bodyMarkdown.trim() : '';
  if (!title || !bodyMarkdown) {
    return jsonError('invalid_post_input', 400, 'Vui lòng nhập đầy đủ tiêu đề và nội dung bài viết.');
  }

  const attachedSpaceIds = Array.isArray(body.attachedSpaceIds)
    ? body.attachedSpaceIds.filter((s): s is string => typeof s === 'string' && s.trim() !== '')
    : [];
  const locationCode = typeof body.locationCode === 'string' ? body.locationCode.trim().toUpperCase() : '';

  try {
    const catalog = await fetchLomCatalog();
    const activeSpaceIds = new Set(catalog.locations.flatMap((l) => l.spaces.map((s) => s.id)));
    const activeLocCodes = new Set(catalog.locations.map((l) => l.code.trim().toUpperCase()));

    if (attachedSpaceIds.some((spaceId) => !activeSpaceIds.has(spaceId))) {
      return jsonError(
        'invalid_attached_space',
        400,
        'Chỉ được gắn bài viết vào phòng thật đang mở bán trên LOM.',
      );
    }
    if (locationCode && !activeLocCodes.has(locationCode)) {
      return jsonError(
        'invalid_location_code',
        400,
        'Mã cơ sở không tồn tại hoặc chưa mở đặt trực tuyến trên LOM.',
      );
    }

    const post = await upsertCmsPost({
      id,
      title,
      bodyMarkdown,
      slug: typeof body.slug === 'string' ? body.slug : undefined,
      excerpt: typeof body.excerpt === 'string' ? body.excerpt : undefined,
      category: typeof body.category === 'string' ? body.category : undefined,
      coverImageUrl: typeof body.coverImageUrl === 'string' ? body.coverImageUrl : undefined,
      status: body.status === 'published' ? 'published' : 'draft',
      locationCode,
      attachedSpaceIds,
      seoTitle: typeof body.seoTitle === 'string' ? body.seoTitle : undefined,
      seoDescription: typeof body.seoDescription === 'string' ? body.seoDescription : undefined,
    });

    return NextResponse.json({ post }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    return handleGatewayError(err);
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const denied = requireAdminOr401(req);
  if (denied) return denied;

  const { id } = await context.params;
  const deleted = await deleteCmsPost(id);
  if (!deleted) {
    return jsonError('not_found', 404, 'Không tìm thấy bài viết cần xóa.');
  }
  return NextResponse.json({ deleted: true }, { headers: { 'Cache-Control': 'no-store' } });
}
