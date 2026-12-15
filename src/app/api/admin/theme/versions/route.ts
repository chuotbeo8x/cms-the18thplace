import { NextResponse } from 'next/server';
import { jsonError, requireAdmin } from '@/lib/api-utils';
import { buildDefaultHomeBlocks } from '@/lib/blocks/schema';
import {
  createThemeVersion,
  getCmsState,
  getThemeVersionsData,
} from '@/lib/cms-store';
import { DEFAULT_THEME_SETTINGS } from '@/lib/themes';
import {
  MAX_THEME_PACKAGE_BYTES,
  parseThemePackage,
  sanitizeThemeDesign,
} from '@/lib/theme-versions';
import { themeVersionErrorResponse } from '@/lib/theme-version-api';
import type { ThemeDesign } from '@/lib/types';
import { findBuiltinThemePackage } from '@/theme-packages';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function GET(req: Request) {
  const gate = await requireAdmin(req, 'theme');
  if (gate.denied) return gate.denied;

  try {
    return NextResponse.json(await getThemeVersionsData(), { headers: NO_STORE });
  } catch (err) {
    return themeVersionErrorResponse(err);
  }
}

type CreateSource = 'base' | 'version' | 'package' | 'file' | 'undo';
const CREATE_SOURCES = new Set<CreateSource>(['base', 'version', 'package', 'file', 'undo']);

/**
 * Tạo giao diện mới từ: theme gốc, một giao diện có sẵn, một gói trong repo,
 * tệp gói tải lên, hoặc hoàn tác một lần xoá.
 */
export async function POST(req: Request) {
  const gate = await requireAdmin(req, 'theme');
  if (gate.denied) return gate.denied;

  const contentLength = Number(req.headers.get('content-length') ?? '');
  if (Number.isFinite(contentLength) && contentLength > MAX_THEME_PACKAGE_BYTES * 2) {
    return jsonError('package_too_large', 413, 'package_too_large');
  }
  const text = await req.text();
  if (Buffer.byteLength(text, 'utf8') > MAX_THEME_PACKAGE_BYTES * 2) {
    return jsonError('package_too_large', 413, 'package_too_large');
  }

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return jsonError('invalid_request', 400, 'invalid_request');
  }

  const source = body.source as CreateSource;
  if (!CREATE_SOURCES.has(source)) {
    return jsonError('invalid_request', 400, 'invalid_request');
  }
  const requestedName = typeof body.name === 'string' ? body.name : '';
  const sourceId = typeof body.sourceId === 'string' ? body.sourceId : '';

  try {
    const site = (await getCmsState()).siteConfig;
    let design: ThemeDesign;
    let name = requestedName;
    let id: string | undefined;

    if (source === 'base') {
      design = { theme: { ...DEFAULT_THEME_SETTINGS, colors: {} }, blocks: buildDefaultHomeBlocks(site) };
      name ||= 'Giao diện mới';
    } else if (source === 'version') {
      const data = await getThemeVersionsData();
      const from = data.versions.find((v) => v.id === sourceId);
      if (!from) return jsonError('version_not_found', 404, 'version_not_found');
      design = from.design;
      name ||= `${from.name} (bản sao)`;
    } else if (source === 'package') {
      const builtin = findBuiltinThemePackage(sourceId);
      if (!builtin) return jsonError('package_not_found', 404, 'package_not_found');
      design = sanitizeThemeDesign(builtin.package.design, site);
      name ||= builtin.package.name;
    } else if (source === 'file') {
      const parsed = parseThemePackage(body.package, site);
      if (!parsed.ok) return jsonError(parsed.error, 400, parsed.error);
      design = parsed.package.design;
      name ||= parsed.package.name;
    } else {
      const raw = body.version && typeof body.version === 'object' ? (body.version as Record<string, unknown>) : {};
      design = sanitizeThemeDesign(raw.design, site);
      name ||= typeof raw.name === 'string' ? raw.name : '';
      id = typeof raw.id === 'string' ? raw.id : undefined;
    }

    const { data, version } = await createThemeVersion({ name, design, id });
    return NextResponse.json({ ...data, version }, { status: 201, headers: NO_STORE });
  } catch (err) {
    return themeVersionErrorResponse(err);
  }
}
