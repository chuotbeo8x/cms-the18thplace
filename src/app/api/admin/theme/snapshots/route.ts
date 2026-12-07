import { NextResponse } from 'next/server';
import { handleGatewayError, jsonError, requireAdminOr401 } from '@/lib/api-utils';
import { getStudioWorkspaceData, restoreStudioSnapshot } from '@/lib/cms-store';

export async function GET(req: Request) {
  const denied = requireAdminOr401(req);
  if (denied) return denied;

  try {
    const workspace = await getStudioWorkspaceData();
    return NextResponse.json(
      { snapshots: workspace.snapshots },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (err) {
    return handleGatewayError(err);
  }
}

export async function POST(req: Request) {
  const denied = requireAdminOr401(req);
  if (denied) return denied;

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonError('invalid_request', 400, 'Dữ liệu khôi phục bản lưu không hợp lệ.');
  }

  const snapshotId = typeof body.snapshotId === 'string' ? body.snapshotId.trim() : '';
  if (!snapshotId) {
    return jsonError('missing_snapshot_id', 400, 'Vui lòng chọn mã bản lưu (snapshotId) cần khôi phục.');
  }

  const mode = body.mode === 'publish' ? 'publish' : 'draft';

  try {
    const result = await restoreStudioSnapshot(snapshotId, mode);
    if (!result) {
      return jsonError('snapshot_not_found', 404, 'Không tìm thấy bản lưu giao diện này.');
    }

    if (result.mode === 'publish') {
      return NextResponse.json(
        {
          mode: 'publish',
          siteConfig: result.state.siteConfig,
          locationThemes: result.state.locationThemes,
          snapshot: result.snapshot,
          restoredFrom: result.restoredFrom,
          draft: null,
        },
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }

    return NextResponse.json(
      {
        mode: 'draft',
        draft: result.draft,
        siteConfig: result.draft.siteConfig,
        locationThemes: result.draft.locationThemes,
        snapshot: result.snapshot,
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (err) {
    return handleGatewayError(err);
  }
}
