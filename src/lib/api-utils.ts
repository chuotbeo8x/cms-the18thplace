import { NextResponse } from 'next/server';
import { isAdminRequest } from './auth';
import { LomGatewayError } from './lom-client';

export function jsonError(error: string, status: number, message: string) {
  return NextResponse.json({ error, message }, { status, headers: { 'Cache-Control': 'no-store' } });
}

export function handleGatewayError(err: unknown) {
  if (err instanceof LomGatewayError) {
    return jsonError(err.code, err.status, err.message);
  }
  return jsonError(
    'internal_error',
    500,
    'Hệ thống CMS tạm thời gặp sự cố. Vui lòng thử lại sau.',
  );
}

export function requireAdminOr401(req: Request): NextResponse | null {
  if (!isAdminRequest(req)) {
    return jsonError('unauthorized', 401, 'Bạn cần đăng nhập quản trị CMS để thực hiện thao tác này.');
  }
  return null;
}
