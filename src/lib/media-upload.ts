import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { MAX_IMAGE_BYTES, type MediaFolder } from './media-constants';
import { getStorageBucket } from './firebase-admin';

export { MAX_IMAGE_BYTES, type MediaFolder } from './media-constants';

export interface ValidatedImageInfo {
  ext: 'jpg' | 'png' | 'webp' | 'gif';
  contentType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif';
}

export function sanitizeMediaFolder(raw: unknown): MediaFolder {
  if (raw === 'hero' || raw === 'rooms' || raw === 'posts' || raw === 'blocks') return raw;
  return 'posts';
}

export function validateImageBuffer(buf: Buffer): ValidatedImageInfo | null {
  if (!buf || buf.length < 12 || buf.length > MAX_IMAGE_BYTES) return null;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', contentType: 'image/jpeg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { ext: 'png', contentType: 'image/png' };
  }

  // GIF: GIF87a or GIF89a
  const header6 = buf.subarray(0, 6).toString('ascii');
  if (header6 === 'GIF87a' || header6 === 'GIF89a') {
    return { ext: 'gif', contentType: 'image/gif' };
  }

  // WebP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', contentType: 'image/webp' };
  }

  return null;
}

export async function storeCmsMediaBuffer(
  buffer: Buffer,
  folder: MediaFolder,
): Promise<{ url: string; backend: 'firebase_storage' | 'local_uploads' }> {
  const info = validateImageBuffer(buffer);
  if (!info) {
    throw new Error('invalid_image_file');
  }

  const fileName = `${crypto.randomUUID()}.${info.ext}`;
  const objectPath = `cms-media/${folder}/${fileName}`;
  const bucket = await getStorageBucket();

  if (bucket) {
    const downloadToken = crypto.randomUUID();
    const file = bucket.file(objectPath);
    await file.save(buffer, {
      resumable: false,
      metadata: {
        contentType: info.contentType,
        cacheControl: 'public, max-age=31536000, immutable',
        metadata: {
          firebaseStorageDownloadTokens: downloadToken,
        },
      },
    });
    const encodedPath = encodeURIComponent(objectPath);
    const url = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodedPath}?alt=media&token=${downloadToken}`;
    return { url, backend: 'firebase_storage' };
  }

  const targetDir = path.join(process.cwd(), 'public', 'uploads', folder);
  await fs.mkdir(targetDir, { recursive: true });
  await fs.writeFile(path.join(targetDir, fileName), buffer);
  return {
    url: `/uploads/${folder}/${fileName}`,
    backend: 'local_uploads',
  };
}
