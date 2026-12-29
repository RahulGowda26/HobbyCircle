// Media payloads stored with chat messages. Storage paths stay private; clients
// resolve them to short-lived signed URLs when rendering.

export type MediaAttachmentKind = 'image' | 'video' | 'audio';

export interface MediaAttachment {
  path: string;
  kind: MediaAttachmentKind;
  mimeType: string;
  duration?: number;
  width?: number;
  height?: number;
}

export interface PendingMediaAttachment {
  uri: string;
  kind: Extract<MediaAttachmentKind, 'image' | 'video'>;
  mimeType?: string;
  fileSize?: number;
  duration?: number;
  width?: number;
  height?: number;
}

export interface MediaUploadInput {
  uri: string;
  kind: MediaAttachmentKind;
  duration?: number;
  width?: number;
  height?: number;
}
