import { NextResponse } from 'next/server';
import { handleGatewayError, jsonError, requireAdminOr401 } from '@/lib/api-utils';
import {
  getStudioWorkspaceData,
  sanitizeSavedThemePresets,
  saveThemePresets,
} from '@/lib/cms-store';

export async function GET(req: Request) {
  const denied = requireAdminOr401(req);
  if (denied) return denied;

  try {
    const workspace = await getStudioWorkspaceData();
    return NextResponse.json(
      { presets: workspace.savedThemes },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (err) {
    return handleGatewayError(err);
  }
}

export async function PUT(req: Request) {
  const denied = requireAdminOr401(req);
  if (denied) return denied;

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonError('invalid_request', 400, 'Dữ liệu bộ theme không hợp lệ.');
  }

  if (!Array.isArray(body.presets)) {
    return jsonError('invalid_request', 400, 'Thiếu danh sách presets hợp lệ.');
  }

  try {
    const sanitized = sanitizeSavedThemePresets(body.presets);
    const saved = await saveThemePresets(sanitized);
    return NextResponse.json(
      { presets: saved },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (err) {
    return handleGatewayError(err);
  }
}
