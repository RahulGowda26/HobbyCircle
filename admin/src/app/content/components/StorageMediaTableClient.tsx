'use client';

import React, { useTransition } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  HardDrive,
  ExternalLink,
  ShieldAlert,
  Info,
  CheckCircle,
  FileQuestion,
  Image as ImageIcon,
} from 'lucide-react';

interface StorageMediaItem {
  id: string;
  bucket_id: string;
  name: string;
  owner: string | null;
  created_at: string;
  updated_at: string;
  last_accessed_at: string | null;
  metadata: any;
  is_orphaned: boolean;
  reference_count: number;
  preview_url: string;
  content_type: string;
  size_bytes: number;
}

interface StorageMediaTableClientProps {
  media: StorageMediaItem[];
  totalCount: number;
  currentBucket: string;
}

export function StorageMediaTableClient({
  media,
  totalCount,
  currentBucket,
}: StorageMediaTableClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const buckets = [
    { id: 'posts', label: 'Posts Bucket' },
    { id: 'stories', label: 'Stories Bucket' },
    { id: 'avatars', label: 'Avatars Bucket' },
    { id: 'chat-media', label: 'Chat Media (Private)' },
    { id: 'all', label: 'All Buckets' },
  ];

  function handleBucketChange(bucket: string) {
    startTransition(() => {
      const params = new URLSearchParams(searchParams.toString());
      params.set('tab', 'media');
      params.set('bucket', bucket);
      router.push(`/content?${params.toString()}`);
    });
  }

  function formatBytes(bytes: number) {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
  }

  return (
    <div className="space-y-4">
      {/* Policy Banner: Safe Media Management */}
      <div className="bg-[#141C25] border border-[#25313D] rounded-xl p-4 flex items-start gap-3 text-xs text-slate-300">
        <Info size={18} className="text-[#D7A75C] shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold text-white">Storage Governance & Non-Destructive Media Policy</p>
          <p className="text-slate-400 leading-relaxed">
            FORAY Control enforces strict audit compliance. Never permanently delete storage objects
            solely because they appear unlinked. Reference counts cross-verify database schemas,
            ephemeral drafts, and cached CDN objects to prevent accidental data loss.
          </p>
        </div>
      </div>

      {/* Bucket Selector Filter */}
      <div className="flex flex-wrap items-center gap-2">
        {buckets.map((b) => {
          const isActive = currentBucket === b.id;
          return (
            <button
              key={b.id}
              onClick={() => handleBucketChange(b.id)}
              disabled={isPending}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                isActive
                  ? 'bg-[#D7A75C] text-[#090D12] font-semibold'
                  : 'bg-[#141C25] border border-[#25313D] text-slate-400 hover:text-white'
              }`}
            >
              {b.label}
            </button>
          );
        })}
      </div>

      {/* Asset List */}
      {media.length === 0 ? (
        <div className="bg-[#141C25] border border-[#25313D] rounded-xl p-12 text-center">
          <div className="w-12 h-12 rounded-xl bg-[#25313D]/50 border border-[#25313D] flex items-center justify-center mx-auto mb-3 text-slate-400">
            <HardDrive size={22} />
          </div>
          <h3 className="text-sm font-semibold text-white">No Storage Objects Found</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto mt-1">
            No assets found in bucket "{currentBucket}". Assets uploaded by mobile app users will appear here.
          </p>
        </div>
      ) : (
        <div className="bg-[#141C25] border border-[#25313D] rounded-xl overflow-hidden divide-y divide-[#25313D]/60">
          {media.map((item) => {
            return (
              <div
                key={item.id}
                className="p-4 hover:bg-[#18222d] transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  {/* Thumbnail */}
                  <div className="w-12 h-12 rounded-lg bg-[#090D12] border border-[#25313D] overflow-hidden shrink-0 flex items-center justify-center text-slate-500">
                    {item.preview_url && item.content_type?.startsWith('image/') ? (
                      <img
                        src={item.preview_url}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ImageIcon size={20} />
                    )}
                  </div>

                  {/* Metadata */}
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono font-medium text-white truncate max-w-xs md:max-w-md">
                        {item.name}
                      </span>

                      <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-[#25313D] text-slate-300">
                        {item.bucket_id}
                      </span>

                      {item.is_orphaned ? (
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/30 flex items-center gap-1">
                          <FileQuestion size={10} />
                          Orphan Candidate (0 refs)
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                          <CheckCircle size={10} />
                          Referenced ({item.reference_count})
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 font-mono">
                      <span>Size: {formatBytes(item.size_bytes)}</span>
                      <span>•</span>
                      <span>MIME: {item.content_type || 'unknown'}</span>
                      <span>•</span>
                      <span>Uploaded: {new Date(item.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                  {item.preview_url && (
                    <a
                      href={item.preview_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1.5 bg-[#090D12] border border-[#25313D] hover:border-[#D7A75C]/50 text-slate-300 hover:text-white rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors"
                    >
                      <ExternalLink size={13} className="text-[#D7A75C]" />
                      <span>Preview URL</span>
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

