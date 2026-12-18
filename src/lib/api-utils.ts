import { NextResponse } from 'next/server';
import { can, type AdminPermission } from './admin-roles';
import { getAdminPrincipal, type AdminPrincipal } from './auth';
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

export type AdminGate = { principal: AdminPrincipal; denied?: undefined } | { principal?: undefined; denied: NextResponse };

/**
 * Chặn mọi API quản trị: chưa đăng nhập trả 401, thiếu quyền trả 403 (mã `forbidden`).
 * Dùng: `const gate = await requireAdmin(req, 'rooms'); if (gate.denied) return gate.denied;`
 */
export async function requireAdmin(req: Request, permission?: AdminPermission): Promise<AdminGate> {
  const principal = await getAdminPrincipal(req);
  if (!principal) {
    return { denied: jsonError('unauthorized', 401, 'Bạn cần đăng nhập quản trị CMS để thực hiện thao tác này.') };
  }
  if (permission && !can(principal.role, permission)) {
    return { denied: jsonError('forbidden', 403, 'Tài khoản này chưa có quyền dùng mục này.') };
  }
  return { principal };
}

const IPV4_PART_RE = /^(0|[1-9]\d{0,2})$/;

export function isValidIpAddress(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const value = raw.trim();
  if (!value || value.length > 45 || /[^0-9a-fA-F:.]/.test(value)) {
    return false;
  }

  if (!value.includes(':')) {
    const parts = value.split('.');
    if (parts.length !== 4) return false;
    return parts.every((part) => IPV4_PART_RE.test(part) && Number(part) <= 255);
  }

  const doubleColonParts = value.split('::');
  if (doubleColonParts.length > 2) return false;

  const hasCompression = doubleColonParts.length === 2;
  const leftSegments = doubleColonParts[0] ? doubleColonParts[0].split(':') : [];
  const rightSegments = hasCompression && doubleColonParts[1] ? doubleColonParts[1].split(':') : [];

  let ipv4Hextets = 0;
  const tailSegments = hasCompression ? rightSegments : leftSegments;
  if (tailSegments.length > 0 && tailSegments[tailSegments.length - 1].includes('.')) {
    const maybeIpv4 = tailSegments.pop()!;
    const v4Parts = maybeIpv4.split('.');
    if (v4Parts.length !== 4 || !v4Parts.every((p) => IPV4_PART_RE.test(p) && Number(p) <= 255)) {
      return false;
    }
    ipv4Hextets = 2;
  }

  const allHex = [...leftSegments, ...(hasCompression ? rightSegments : [])];
  if (!allHex.every((seg) => /^[0-9a-fA-F]{1,4}$/.test(seg))) {
    return false;
  }

  const totalHextets = allHex.length + ipv4Hextets;
  return hasCompression ? totalHextets < 8 : totalHextets === 8;
}

/** Đọc IP khách từ một yêu cầu, hoặc từ bộ header của lượt mở trang (`headers()` của Next). */
export function extractVisitorIp(req: { headers: Pick<Headers, 'get'> }): string | null {
  const candidates: Array<string | undefined | null> = [];

  if (process.env.TRUST_CLOUDFLARE_IP?.trim() === 'true') {
    candidates.push(req.headers.get('cf-connecting-ip'));
  }

  const forwardedList = (req.headers.get('x-forwarded-for') ?? '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);

  if (process.env.VERCEL) {
    candidates.push(
      req.headers.get('x-vercel-forwarded-for')?.split(',')[0],
      req.headers.get('x-real-ip'),
      forwardedList[0],
    );
  } else if (process.env.K_SERVICE) {
    for (let i = forwardedList.length - 1; i >= 0; i--) {
      candidates.push(forwardedList[i]);
    }
    candidates.push(req.headers.get('x-real-ip'));
  } else {
    candidates.push(
      req.headers.get('x-vercel-forwarded-for')?.split(',')[0],
      req.headers.get('x-real-ip'),
      forwardedList[0],
    );
  }

  for (const candidate of candidates) {
    if (candidate && isValidIpAddress(candidate)) {
      return candidate.trim();
    }
  }
  return null;
}


/** Đổi lỗi có mã (ví dụ AdminAccountError) thành câu trả lời API; lỗi lạ thì báo lỗi chung. */
export function codedErrorResponse(err: unknown) {
  if (err && typeof err === 'object' && 'code' in err && 'status' in err) {
    const { code, status } = err as { code: unknown; status: unknown };
    if (typeof code === 'string' && typeof status === 'number') return jsonError(code, status, code);
  }
  console.error('[cms] admin account error', err);
  return jsonError('internal_error', 500, 'Hệ thống CMS tạm thời gặp sự cố. Vui lòng thử lại sau.');
}

/** Đọc thân yêu cầu dạng JSON; không đọc được thì trả object rỗng. */
export async function readJsonBody(req: Request): Promise<Record<string, unknown>> {
  try {
    const body = (await req.json()) as unknown;
    return body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}
