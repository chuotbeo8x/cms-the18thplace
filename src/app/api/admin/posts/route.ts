import { NextResponse } from 'next/server';
import { handleGatewayError, jsonError, requireAdmin } from '@/lib/api-utils';
import { savePostFromRequest } from '@/lib/post-api';

export async function POST(req: Request) {
  const gate = await requireAdmin(req, 'posts');
  if (gate.denied) return gate.denied;

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonError('invalid_request', 400, 'Dữ liệu bài viết không hợp lệ.');
  }

  try {
    const result = await savePostFromRequest(gate.principal, body);
    if ('denied' in result) return result.denied;
    return NextResponse.json({ post: result.post }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    return handleGatewayError(err);
  }
}
