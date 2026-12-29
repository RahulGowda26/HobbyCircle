// Chat Media Service — Private Supabase Storage media management for chat images
// Handles binary magic-byte validation, secure scoped uploads, orphaned cleanup, and cached signed URLs

import { supabase } from '../lib/supabase';

const MAX_IMAGE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB
const MAX_VIDEO_SIZE_BYTES = 60 * 1024 * 1024; // 60 MB
const MAX_AUDIO_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB
const SIGNED_URL_TTL_SECONDS = 3600; // 1 hour
const CACHE_TTL_MS = 50 * 60 * 1000; // 50 minutes (refresh before token expires)

export interface MediaFormatInfo {
  mimeType: string;
  extension: string;
  category: 'image' | 'video' | 'audio';
}

export type ImageFormatInfo = MediaFormatInfo;

export class ChatMediaService {
  private static signedUrlCache = new Map<string, { url: string; expiresAt: number }>();
  private static pendingFetches = new Map<string, Promise<string>>();

  /**
   * Inspects binary magic bytes and URI hint to determine format,
   * supporting Images, Videos, and Audio/Voice Notes.
   */
  static detectMediaFormat(buffer: ArrayBuffer, fileUri?: string): MediaFormatInfo {
    const bytes = new Uint8Array(buffer.slice(0, 32));
    const uriLower = (fileUri || '').toLowerCase();

    // 1. Audio detection: MP3 (ID3 or sync frame)
    if (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) {
      return { mimeType: 'audio/mpeg', extension: 'mp3', category: 'audio' };
    }
    if (bytes[0] === 0xff && (bytes[1] === 0xfb || bytes[1] === 0xfa || bytes[1] === 0xf3 || bytes[1] === 0xf2)) {
      return { mimeType: 'audio/mpeg', extension: 'mp3', category: 'audio' };
    }

    // 2. Audio detection: WAV (RIFF....WAVE)
    if (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x41 &&
      bytes[10] === 0x56 &&
      bytes[11] === 0x45
    ) {
      return { mimeType: 'audio/wav', extension: 'wav', category: 'audio' };
    }

    // 3. Audio detection: OGG (OggS)
    if (bytes[0] === 0x4f && bytes[1] === 0x67 && bytes[2] === 0x67 && bytes[3] === 0x53) {
      return { mimeType: 'audio/ogg', extension: 'ogg', category: 'audio' };
    }

    // 4. ISO Base Media File Format (MP4, M4A, MOV, HEIC)
    const subString = String.fromCharCode(...bytes.slice(4, 16));
    if (subString.includes('ftyp') || subString.includes('moov')) {
      if (subString.includes('M4A ') || subString.includes('m4a') || uriLower.endsWith('.m4a') || uriLower.endsWith('.aac')) {
        return { mimeType: 'audio/m4a', extension: 'm4a', category: 'audio' };
      }
      if (subString.includes('heic') || subString.includes('mif1') || subString.includes('msf1')) {
        return { mimeType: 'image/heic', extension: 'heic', category: 'image' };
      }
      if (subString.includes('qt  ') || uriLower.endsWith('.mov')) {
        return { mimeType: 'video/quicktime', extension: 'mov', category: 'video' };
      }
      return { mimeType: 'video/mp4', extension: 'mp4', category: 'video' };
    }

    // 5. Image detection: JPEG
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      return { mimeType: 'image/jpeg', extension: 'jpg', category: 'image' };
    }

    // 6. Image detection: PNG
    if (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    ) {
      return { mimeType: 'image/png', extension: 'png', category: 'image' };
    }

    // 7. Image detection: GIF
    if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
      return { mimeType: 'image/gif', extension: 'gif', category: 'image' };
    }

    // 8. Image detection: WebP
    if (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    ) {
      return { mimeType: 'image/webp', extension: 'webp', category: 'image' };
    }

    // 9. Video: WebM
    if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
      return { mimeType: 'video/webm', extension: 'webm', category: 'video' };
    }

    // 10. URI Extension Fallbacks
    if (uriLower.endsWith('.mp4')) return { mimeType: 'video/mp4', extension: 'mp4', category: 'video' };
    if (uriLower.endsWith('.mov')) return { mimeType: 'video/quicktime', extension: 'mov', category: 'video' };
    if (uriLower.endsWith('.m4a')) return { mimeType: 'audio/m4a', extension: 'm4a', category: 'audio' };
    if (uriLower.endsWith('.aac')) return { mimeType: 'audio/aac', extension: 'aac', category: 'audio' };
    if (uriLower.endsWith('.mp3')) return { mimeType: 'audio/mpeg', extension: 'mp3', category: 'audio' };
    if (uriLower.endsWith('.wav')) return { mimeType: 'audio/wav', extension: 'wav', category: 'audio' };
    if (uriLower.endsWith('.caf')) return { mimeType: 'audio/x-caf', extension: 'caf', category: 'audio' };
    if (uriLower.endsWith('.jpg') || uriLower.endsWith('.jpeg')) return { mimeType: 'image/jpeg', extension: 'jpg', category: 'image' };
    if (uriLower.endsWith('.png')) return { mimeType: 'image/png', extension: 'png', category: 'image' };
    if (uriLower.endsWith('.webp')) return { mimeType: 'image/webp', extension: 'webp', category: 'image' };

    throw new Error('Unsupported media format. Please select a valid photo, video, or audio file.');
  }

  /**
   * Backwards-compatible image format detection
   */
  static detectImageFormat(buffer: ArrayBuffer): ImageFormatInfo {
    const format = this.detectMediaFormat(buffer);
    if (format.category !== 'image') {
      throw new Error('Unsupported image format. Please select a valid JPEG, PNG, WebP, or HEIC image.');
    }
    return format;
  }

  /**
   * Validates media file binary size and format before uploading
   */
  static validateMediaBinary(
    buffer: ArrayBuffer,
    fileUri?: string,
    expectedCategory?: 'image' | 'video' | 'audio'
  ): MediaFormatInfo {
    if (!buffer || buffer.byteLength === 0) {
      throw new Error('Media file is empty.');
    }

    const format = this.detectMediaFormat(buffer, fileUri);

    if (expectedCategory && format.category !== expectedCategory) {
      // Allow m4a or mp4 video/audio flexibly if system recorded
      if (!(expectedCategory === 'audio' && (format.category === 'audio' || format.extension === 'm4a'))) {
        throw new Error(`Expected ${expectedCategory} but selected file is ${format.category}.`);
      }
    }

    let maxSize = MAX_IMAGE_SIZE_BYTES;
    if (format.category === 'video') maxSize = MAX_VIDEO_SIZE_BYTES;
    if (format.category === 'audio') maxSize = MAX_AUDIO_SIZE_BYTES;

    if (buffer.byteLength > maxSize) {
      const sizeMb = (buffer.byteLength / (1024 * 1024)).toFixed(1);
      const limitMb = (maxSize / (1024 * 1024)).toFixed(0);
      throw new Error(`File is too large (${sizeMb} MB). Maximum size is ${limitMb} MB.`);
    }

    return format;
  }

  /**
   * Validates image binary (backwards compatibility)
   */
  static validateImageBinary(buffer: ArrayBuffer): ImageFormatInfo {
    return this.validateMediaBinary(buffer, undefined, 'image');
  }

  /**
   * Uploads any chat media (image, video, or voice audio) to Supabase Storage
   * using deterministic scoped path: `{conversationOrActivityId}/{userId}/{uniqueFileId}.{ext}`
   */
  static async uploadChatMedia(params: {
    conversationOrActivityId: string;
    userId: string;
    fileUri: string;
    expectedCategory?: 'image' | 'video' | 'audio';
  }): Promise<{ mediaPath: string; initialSignedUrl?: string; format: MediaFormatInfo }> {
    const { conversationOrActivityId, userId, fileUri, expectedCategory } = params;

    if (!conversationOrActivityId || !userId || !fileUri) {
      throw new Error('Missing parameters for chat media upload.');
    }

    // 1. Fetch binary data from local device filesystem URI
    const response = await fetch(fileUri);
    if (!response.ok) {
      throw new Error('Could not access local media file.');
    }
    const arrayBuffer = await response.arrayBuffer();

    // 2. Validate binary signature, MIME type, and file size
    const format = this.validateMediaBinary(arrayBuffer, fileUri, expectedCategory);

    // 3. Generate deterministic scoped path
    const randomSuffix = Math.random().toString(36).substring(2, 9);
    const fileName = `${Date.now()}_${randomSuffix}.${format.extension}`;
    const mediaPath = `${conversationOrActivityId}/${userId}/${fileName}`;

    // 4. Binary upload to private Supabase Storage
    const { error: uploadError } = await supabase.storage
      .from('chat-media')
      .upload(mediaPath, arrayBuffer, {
        contentType: format.mimeType,
        upsert: false,
      });

    if (uploadError) {
      console.warn('[ChatMediaService] Storage upload failed:', uploadError.message);
      throw new Error(`Failed to upload ${format.category}: ${uploadError.message}`);
    }

    // 5. Pre-warm signed URL in cache
    let initialSignedUrl: string | undefined;
    try {
      initialSignedUrl = await this.getSignedUrl(mediaPath);
    } catch {
      // Non-blocking: signed URL will be fetched on demand
    }

    return { mediaPath, initialSignedUrl, format };
  }

  /**
   * Uploads binary image data to the private 'chat-media' bucket (backwards compatible)
   */
  static async uploadChatImage(params: {
    conversationOrActivityId: string;
    userId: string;
    fileUri: string;
  }): Promise<{ mediaPath: string; initialSignedUrl?: string }> {
    const res = await this.uploadChatMedia({
      ...params,
      expectedCategory: 'image',
    });
    return { mediaPath: res.mediaPath, initialSignedUrl: res.initialSignedUrl };
  }

  /**
   * Removes an uploaded storage file if subsequent message creation fails,
   * avoiding uncontrolled orphaned objects in private storage.
   */
  static async removeChatMedia(mediaPath: string): Promise<void> {
    if (!mediaPath) return;
    try {
      await supabase.storage.from('chat-media').remove([mediaPath]);
      this.signedUrlCache.delete(mediaPath);
    } catch (err) {
      console.warn('[ChatMediaService] removeChatMedia cleanup warning:', err);
    }
  }

  /**
   * Resolves a secure time-limited signed URL for a private chat media path.
   * Leverages in-memory cache to prevent redundant network calls and N+1 waterfalls.
   */
  static async getSignedUrl(mediaPath: string): Promise<string> {
    if (!mediaPath) {
      throw new Error('Media path is required.');
    }

    const cached = this.signedUrlCache.get(mediaPath);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.url;
    }

    // Deduplicate in-flight requests for the same mediaPath
    const existingFetch = this.pendingFetches.get(mediaPath);
    if (existingFetch) {
      return existingFetch;
    }

    const fetchPromise = (async () => {
      try {
        const { data, error } = await supabase.storage
          .from('chat-media')
          .createSignedUrl(mediaPath, SIGNED_URL_TTL_SECONDS);

        if (error || !data?.signedUrl) {
          throw new Error(error?.message || 'Failed to generate signed URL');
        }

        this.signedUrlCache.set(mediaPath, {
          url: data.signedUrl,
          expiresAt: Date.now() + CACHE_TTL_MS,
        });

        return data.signedUrl;
      } finally {
        this.pendingFetches.delete(mediaPath);
      }
    })();

    this.pendingFetches.set(mediaPath, fetchPromise);
    return fetchPromise;
  }

  /** Forces a fresh signed URL after an expired URL or failed media retrieval. */
  static async refreshSignedUrl(mediaPath: string): Promise<string> {
    this.signedUrlCache.delete(mediaPath);
    this.pendingFetches.delete(mediaPath);
    return this.getSignedUrl(mediaPath);
  }

  /**
   * Synchronously retrieves a pre-cached signed URL if available in memory.
   */
  static getCachedSignedUrl(mediaPath: string): string | null {
    if (!mediaPath) return null;
    const cached = this.signedUrlCache.get(mediaPath);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.url;
    }
    return null;
  }

  /**
   * Pre-fetches signed URLs in a single batch request for an entire list of messages,
   * completely eliminating N+1 network requests during message loading.
   */
  static async primeSignedUrls(mediaPaths: (string | null | undefined)[]): Promise<void> {
    const validPaths = mediaPaths.filter((p): p is string => Boolean(p));
    const uncachedPaths = validPaths.filter((p) => {
      const cached = this.signedUrlCache.get(p);
      return !cached || cached.expiresAt <= Date.now();
    });

    if (uncachedPaths.length === 0) return;

    try {
      const { data, error } = await supabase.storage
        .from('chat-media')
        .createSignedUrls(uncachedPaths, SIGNED_URL_TTL_SECONDS);

      if (!error && data) {
        for (const item of data) {
          if (item.path && item.signedUrl && !item.error) {
            this.signedUrlCache.set(item.path, {
              url: item.signedUrl,
              expiresAt: Date.now() + CACHE_TTL_MS,
            });
          }
        }
      }
    } catch (err) {
      console.warn('[ChatMediaService] primeSignedUrls warning:', err);
    }
  }

  /**
   * Clears the in-memory signed URL cache on user logout or session termination.
   */
  static clearCache(): void {
    this.signedUrlCache.clear();
    this.pendingFetches.clear();
  }
}
