import { NextResponse } from 'next/server';
import { editorRefOf } from '@/lib/admin-roles';
import { recordAudit } from '@/lib/admin-users-store';
import { handleGatewayError, jsonError, requireAdmin } from '@/lib/api-utils';
import { deleteCmsPost } from '@/lib/cms-store';
import { checkPostDelete, savePostFromRequest } from '@/lib/post-api';

const SAFE_POST_ID_RE = /^[a-zA-Z0-9_-]{1,100}$/;

export async function PUT(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const gate = await requireAdmin(req, 'posts');
  if (gate.denied) return gate.denied;

  const { id } = await context.params;
  if (!SAFE_POST_ID_RE.test(id)) {
    return jsonError('invalid_request', 400, 'Mã bài viết không hợp lệ.');
  }
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonError('invalid_request', 400, 'Dữ liệu bài viết không hợp lệ.');
  }

  try {
    const result = await savePostFromRequest(gate.principal, body, id);
    if ('denied' in result) return result.denied;
    return NextResponse.json({ post: result.post }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    return handleGatewayError(err);
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const gate = await requireAdmin(req, 'posts');
  if (gate.denied) return gate.denied;

  const { id } = await context.params;
  if (!SAFE_POST_ID_RE.test(id)) {
    return jsonError('invalid_request', 400, 'Mã bài viết không hợp lệ.');
  }
  try {
    const check = await checkPostDelete(gate.principal, id);
    if ('denied' in check) return check.denied;
    const deleted = await deleteCmsPost(id);
    if (!deleted) {
      return jsonError('not_found', 404, 'Không tìm thấy bài viết cần xóa.');
    }
    await recordAudit(editorRefOf(gate.principal), 'post.delete', check.post.title);
    return NextResponse.json({ deleted: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    return handleGatewayError(err);
  }
}
