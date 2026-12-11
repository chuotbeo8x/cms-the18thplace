import { NextResponse } from 'next/server';
import { handleGatewayError, jsonError, requireAdmin } from '@/lib/api-utils';
import { editorRefOf } from '@/lib/admin-roles';
import { recordAudit } from '@/lib/admin-users-store';
import { upsertRoomEditorialProfile } from '@/lib/cms-store';
import { fetchLomCatalog } from '@/lib/lom-client';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PUT(
  req: Request,
  context: { params: Promise<{ lomSpaceId: string }> },
) {
  const gate = await requireAdmin(req, 'rooms');
  if (gate.denied) return gate.denied;

  const { lomSpaceId } = await context.params;
  if (!UUID_RE.test(lomSpaceId)) {
    return jsonError(
      'room_not_in_lom_catalog',
      403,
      'Mã phòng không hợp lệ. CMS tuyệt đối không được phép tự sáng tác phòng ngoài danh mục LOM.',
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonError('invalid_request', 400, 'Dữ liệu nội dung phòng không hợp lệ.');
  }

  try {
    const catalog = await fetchLomCatalog();
    const lomSpace = catalog.locations.flatMap((loc) => loc.spaces).find((sp) => sp.id === lomSpaceId);
    if (!lomSpace) {
      return jsonError(
        'room_not_in_lom_catalog',
        403,
        'Phòng không tồn tại hoặc chưa mở đặt trực tuyến trên LOM. CMS tuyệt đối không được phép tự sáng tác phòng.',
      );
    }

    const highlights = Array.isArray(body.highlights)
      ? body.highlights.filter((item): item is string => typeof item === 'string')
      : undefined;
    const galleryUrls = Array.isArray(body.galleryUrls)
      ? body.galleryUrls.filter((item): item is string => typeof item === 'string')
      : undefined;

    const saved = await upsertRoomEditorialProfile(lomSpaceId, {
      customTitle: typeof body.customTitle === 'string' ? body.customTitle : undefined,
      slug: typeof body.slug === 'string' ? body.slug : undefined,
      subtitle: typeof body.subtitle === 'string' ? body.subtitle : undefined,
      editorialMarkdown: typeof body.editorialMarkdown === 'string' ? body.editorialMarkdown : undefined,
      highlights,
      galleryUrls,
      videoUrl: typeof body.videoUrl === 'string' ? body.videoUrl : undefined,
      seoTitle: typeof body.seoTitle === 'string' ? body.seoTitle : undefined,
      seoDescription: typeof body.seoDescription === 'string' ? body.seoDescription : undefined,
      featured: typeof body.featured === 'boolean' ? body.featured : undefined,
      sortOrder: typeof body.sortOrder === 'number' ? body.sortOrder : undefined,
    }, editorRefOf(gate.principal));
    await recordAudit(editorRefOf(gate.principal), 'room.update', saved.customTitle || lomSpace.name);

    return NextResponse.json({ profile: saved }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    return handleGatewayError(err);
  }
}
