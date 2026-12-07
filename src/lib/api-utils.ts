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

export function extractVisitorIp(req: Request): string | null {
  const candidates = [
    req.headers.get('cf-connecting-ip'),
    req.headers.get('x-vercel-forwarded-for')?.split(',')[0],
    req.headers.get('x-forwarded-for')?.split(',')[0],
    req.headers.get('x-real-ip'),
  ];

  for (const candidate of candidates) {
    if (candidate && isValidIpAddress(candidate)) {
      return candidate.trim();
    }
  }
  return null;
}

