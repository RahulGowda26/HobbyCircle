/**
 * Client-side UGC image/media validation and safe filename utilities.
 * Server-side bucket RLS/MIME rules remain the authoritative boundary.
 */

const ALLOWED_IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif']);
const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

export const MAX_IMAGE_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB

export interface ValidatedImageMeta {
  ext: 'jpg' | 'png' | 'webp';
  contentType: string;
}

export function validateImageUploadUri(uri: string, mimeType?: string | null): ValidatedImageMeta {
  if (!uri || typeof uri !== 'string') {
    throw new Error('Invalid image selection.');
  }

  const normalizedMime = mimeType?.toLowerCase().trim();
  if (normalizedMime && !ALLOWED_IMAGE_MIME_TYPES.has(normalizedMime)) {
    throw new Error('Unsupported image format. Please choose a JPG, PNG, or WebP photo.');
  }

  // Strip query parameters/fragments before checking extension
  const cleanPath = uri.split('?')[0].split('#')[0];
  const rawExt = cleanPath.split('.').pop()?.toLowerCase() || '';

  if (rawExt && !rawExt.includes('/') && !ALLOWED_IMAGE_EXTENSIONS.has(rawExt)) {
    throw new Error('Unsupported file extension. Only JPG, PNG, and WebP images are allowed.');
  }

  if (rawExt === 'png' || normalizedMime === 'image/png') {
    return { ext: 'png', contentType: 'image/png' };
  }
  if (rawExt === 'webp' || normalizedMime === 'image/webp') {
    return { ext: 'webp', contentType: 'image/webp' };
  }
  return { ext: 'jpg', contentType: 'image/jpeg' };
}

export function assertUploadByteSize(byteLength: number, maxBytes = MAX_IMAGE_UPLOAD_BYTES): void {
  if (!Number.isFinite(byteLength) || byteLength <= 0) {
    throw new Error('Selected file is empty.');
  }
  if (byteLength > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    throw new Error(`File exceeds maximum allowed size (${maxMb} MB).`);
  }
}

export function createSafeUploadToken(): string {
  const bytes = new Uint8Array(8);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}
