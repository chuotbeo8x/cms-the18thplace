import { NextResponse } from 'next/server';
import { jsonError, requireAdmin } from '@/lib/api-utils';
import {
  MAX_IMAGE_BYTES,
  sanitizeMediaFolder,
  storeCmsMediaBuffer,
  validateImageBuffer,
} from '@/lib/media-upload';
import { createRateLimiter } from '@/lib/rate-limit';

const overUploadLimit = createRateLimiter(60_000, 30);

export async function POST(req: Request) {
  const gate = await requireAdmin(req);
  if (gate.denied) return gate.denied;

  if (overUploadLimit(gate.principal.id)) {
    return jsonError('too_many_attempts', 429, 'Bạn vừa tải lên quá nhiều ảnh. Vui lòng chờ một lát.');
  }

  const contentLength = Number(req.headers.get('content-length') ?? '');
  if (Number.isFinite(contentLength) && contentLength > MAX_IMAGE_BYTES + 256 * 1024) {
    return jsonError('file_too_large', 400, 'Dung lượng ảnh không được vượt quá 4 MB.');
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return jsonError('invalid_request', 400, 'Vui lòng gửi biểu mẫu multipart/form-data hợp lệ.');
  }

  const rawFile = formData.get('file');
  if (!rawFile || typeof rawFile === 'string' || typeof rawFile.arrayBuffer !== 'function') {
    return jsonError('missing_file', 400, 'Vui lòng chọn một tệp ảnh để tải lên.');
  }

  if (rawFile.size > MAX_IMAGE_BYTES) {
    return jsonError('file_too_large', 400, 'Dung lượng ảnh không được vượt quá 4 MB.');
  }

  const buffer = Buffer.from(await rawFile.arrayBuffer());
  if (!validateImageBuffer(buffer)) {
    return jsonError(
      'invalid_image_file',
      400,
      'Chỉ chấp nhận ảnh thật định dạng PNG, JPG, WebP hoặc GIF.',
    );
  }

  const folder = sanitizeMediaFolder(formData.get('folder'));
  try {
    const result = await storeCmsMediaBuffer(buffer, folder);
    return NextResponse.json(result, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return jsonError('upload_failed', 500, 'Không lưu được ảnh lên Firebase Storage.');
  }
}
