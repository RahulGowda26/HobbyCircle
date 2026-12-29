'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  FileText,
  Heart,
  MessageCircle,
  AlertOctagon,
  Sparkles,
  Eye,
  ShieldAlert,
  ChevronRight,
  ChevronLeft,
  Image as ImageIcon,
} from 'lucide-react';
import { PostModerationModal } from './PostModerationModal';

interface PostItem {
  id: string;
  caption?: string | null;
  content?: string | null;
  media_url: string | null;
  media_type: string;
  user_id: string;
  created_at: string;
  updated_at: string;
  is_hidden: boolean;
  is_featured: boolean;
  moderation_status: string;
  moderated_at: string | null;
  moderation_reason: string | null;
  author?: {
    id: string;
    first_name: string | null;
    username: string | null;
    avatar_url: string | null;
    is_verified?: boolean;
  } | null;
  author_username?: string | null;
  author_name?: string | null;
  author_avatar?: string | null;
  likes_count: number;
  comments_count: number;
  reports_count: number;
}

interface PostsTableClientProps {
  posts: PostItem[];
  totalCount: number;
  currentPage: number;
  limit: number;
}

export function PostsTableClient({
  posts,
  totalCount,
  currentPage,
  limit,
}: PostsTableClientProps) {
  const [selectedPost, setSelectedPost] = useState<PostItem | null>(null);
  const totalPages = Math.ceil(totalCount / limit) || 1;

  return (
    <div className="space-y-4">
      {posts.length === 0 ? (
        <div className="bg-[#141C25] border border-[#25313D] rounded-xl p-12 text-center">
          <div className="w-12 h-12 rounded-xl bg-[#25313D]/50 border border-[#25313D] flex items-center justify-center mx-auto mb-3 text-slate-400">
            <FileText size={22} />
          </div>
          <h3 className="text-sm font-semibold text-white">No Posts Found</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto mt-1">
            No application posts match the selected search criteria or filter status.
          </p>
        </div>
      ) : (
        <div className="bg-[#141C25] border border-[#25313D] rounded-xl overflow-hidden divide-y divide-[#25313D]/60">
          {posts.map((post) => {
            const hasMedia = Boolean(post.media_url);
            const authorUsername = post.author?.username || post.author_username || 'user';
            const authorName = post.author?.first_name || post.author_name;
            const authorAvatar = post.author?.avatar_url || post.author_avatar;
            const textContent = post.caption || post.content;

            return (
              <div
                key={post.id}
                className="p-4 hover:bg-[#18222d] transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                {/* Left: Author & Content */}
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  {/* Author avatar */}
                  <div className="w-10 h-10 rounded-full bg-[#090D12] border border-[#25313D] shrink-0 overflow-hidden flex items-center justify-center text-xs font-semibold text-slate-300">
                    {authorAvatar ? (
                      <img
                        src={authorAvatar}
                        alt={authorUsername}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      authorUsername.slice(0, 2).toUpperCase()
                    )}
                  </div>

                  {/* Body */}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/users/${post.user_id}`}
                        className="text-xs font-bold text-white hover:text-[#D7A75C] transition-colors"
                      >
                        {authorName || `@${authorUsername}`}
                      </Link>
                      <span className="text-[11px] text-slate-400">
                        @{authorUsername}
                      </span>
                      <span className="text-[11px] text-slate-600">•</span>
                      <span className="text-[11px] text-slate-400">
                        {new Date(post.created_at).toLocaleString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>

                      {/* Status Badges */}
                      {post.is_featured && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#D7A75C]/10 text-[#D7A75C] border border-[#D7A75C]/30 flex items-center gap-1">
                          <Sparkles size={10} />
                          Featured
                        </span>
                      )}

                      {post.is_hidden ? (
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/30">
                          Hidden
                        </span>
                      ) : post.moderation_status === 'removed' ? (
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-red-500/10 text-red-400 border border-red-500/30">
                          Removed
                        </span>
                      ) : post.moderation_status === 'flagged' ? (
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-orange-500/10 text-orange-400 border border-orange-500/30">
                          Flagged
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                          Approved
                        </span>
                      )}

                      {post.reports_count > 0 && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-red-500/20 text-red-400 border border-red-500/40 flex items-center gap-1">
                          <AlertOctagon size={10} />
                          {post.reports_count} {post.reports_count === 1 ? 'Report' : 'Reports'}
                        </span>
                      )}
                    </div>

                    {/* Content snippet */}
                    <p className="text-xs text-slate-200 line-clamp-2 leading-relaxed">
                      {textContent || (
                        <span className="text-slate-500 italic">
                          (Media upload without caption text)
                        </span>
                      )}
                    </p>

                    {/* Engagement Counts */}
                    <div className="flex items-center gap-4 pt-1 text-[11px] text-slate-400 font-mono">
                      <span className="flex items-center gap-1">
                        <Heart size={12} className="text-rose-400" />
                        {post.likes_count}
                      </span>
                      <span className="flex items-center gap-1">
                        <MessageCircle size={12} className="text-blue-400" />
                        {post.comments_count}
                      </span>
                      {hasMedia && (
                        <span className="flex items-center gap-1 text-slate-400">
                          <ImageIcon size={12} />
                          Media Asset
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right: Media Thumbnail & Action Buttons */}
                <div className="flex items-center gap-3 shrink-0 self-end md:self-center">
                  {hasMedia && (
                    <a
                      href={post.media_url!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-14 h-14 rounded-lg bg-[#090D12] border border-[#25313D] overflow-hidden shrink-0 group relative hover:border-[#D7A75C] transition-colors"
                    >
                      <img
                        src={post.media_url!}
                        alt="Media Preview"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                        <Eye size={14} />
                      </div>
                    </a>
                  )}

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setSelectedPost(post)}
                      className="px-2.5 py-1.5 bg-[#090D12] border border-[#25313D] hover:border-[#D7A75C]/50 text-slate-300 hover:text-white rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors"
                    >
                      <ShieldAlert size={13} className="text-[#D7A75C]" />
                      <span>Moderate</span>
                    </button>

                    <Link
                      href={`/content/posts/${post.id}`}
                      className="p-1.5 bg-[#090D12] border border-[#25313D] hover:border-[#D7A75C]/50 text-slate-400 hover:text-white rounded-lg transition-colors"
                      title="Inspect full post dossier"
                    >
                      <ChevronRight size={16} />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between px-2 pt-2 text-xs text-slate-400">
          <span>
            Showing {(currentPage - 1) * limit + 1} to{' '}
            {Math.min(currentPage * limit, totalCount)} of {totalCount} posts
          </span>
          <div className="flex items-center gap-1">
            <Link
              href={`/content?tab=posts&page=${Math.max(1, currentPage - 1)}`}
              className={`p-1.5 rounded-lg border border-[#25313D] bg-[#141C25] hover:text-white transition-colors ${
                currentPage <= 1 ? 'opacity-40 pointer-events-none' : ''
              }`}
            >
              <ChevronLeft size={16} />
            </Link>
            <span className="px-3 py-1 font-mono text-white">
              {currentPage} / {totalPages}
            </span>
            <Link
              href={`/content?tab=posts&page=${Math.min(totalPages, currentPage + 1)}`}
              className={`p-1.5 rounded-lg border border-[#25313D] bg-[#141C25] hover:text-white transition-colors ${
                currentPage >= totalPages ? 'opacity-40 pointer-events-none' : ''
              }`}
            >
              <ChevronRight size={16} />
            </Link>
          </div>
        </div>
      )}

      {/* Post Moderation Modal */}
      {selectedPost && (
        <PostModerationModal
          post={selectedPost}
          onClose={() => setSelectedPost(null)}
          onSuccess={() => {
            window.location.reload();
          }}
        />
      )}
    </div>
  );
}
