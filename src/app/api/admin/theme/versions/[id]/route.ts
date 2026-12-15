import { NextResponse } from 'next/server';
import { jsonError, requireAdmin } from '@/lib/api-utils';
import { editorRefOf } from '@/lib/admin-roles';
import { recordAudit } from '@/lib/admin-users-store';
import {
  activateThemeVersion,
  deleteThemeVersion,
  getCmsState,
  updateThemeVersion,
} from '@/lib/cms-store';
import { MAX_THEME_PACKAGE_BYTES, sanitizeThemeDesign } from '@/lib/theme-versions';
import { themeVersionErrorResponse } from '@/lib/theme-version-api';

const NO_STORE = { 'Cache-Control': 'no-store' };

type Params = { params: Promise<{ id: string }> };

/** Đổi tên, hoặc lưu phần giao diện của một giao diện chưa dùng. */
export async function PATCH(req: Request, { params }: Params) {
  const gate = await requireAdmin(req, 'theme');
  if (gate.denied) return gate.denied;
  const { id } = await params;

  const contentLength = Number(req.headers.get('content-length') ?? '');
  if (Number.isFinite(contentLength) && contentLength > MAX_THEME_PACKAGE_BYTES * 2) {
    return jsonError('payload_too_large', 413, 'payload_too_large');
  }

  let body: Record<string, unknown>;
  try {
    const text = await req.text();
    if (Buffer.byteLength(text, 'utf8') > MAX_THEME_PACKAGE_BYTES * 2) {
      return jsonError('payload_too_large', 413, 'payload_too_large');
    }
    body = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return jsonError('invalid_request', 400, 'invalid_request');
  }

  try {
    const site = (await getCmsState()).siteConfig;
    const data = await updateThemeVersion(id, {
      name: typeof body.name === 'string' ? body.name : undefined,
      design: body.design !== undefined ? sanitizeThemeDesign(body.design, site) : undefined,
    });
    return NextResponse.json(data, { headers: NO_STORE });
  } catch (err) {
    return themeVersionErrorResponse(err);
  }
}

/** Xoá một giao diện chưa dùng; trả lại bản đã xoá để hoàn tác. */
export async function DELETE(req: Request, { params }: Params) {
  const gate = await requireAdmin(req, 'theme');
  if (gate.denied) return gate.denied;
  const { id } = await params;

  try {
    const { data, deleted } = await deleteThemeVersion(id);
    return NextResponse.json({ ...data, deleted }, { headers: NO_STORE });
  } catch (err) {
    return themeVersionErrorResponse(err);
  }
}

/** Dùng giao diện này cho web. */
export async function POST(req: Request, { params }: Params) {
  const gate = await requireAdmin(req, 'theme');
  if (gate.denied) return gate.denied;
  const { id } = await params;

  try {
    const { data, state, snapshot } = await activateThemeVersion(id);
    await recordAudit(editorRefOf(gate.principal), 'theme.publish', snapshot.versionName || snapshot.label);
    return NextResponse.json(
      { ...data, siteConfig: state.siteConfig, snapshot, draft: null },
      { headers: NO_STORE },
    );
  } catch (err) {
    return themeVersionErrorResponse(err);
  }
}
