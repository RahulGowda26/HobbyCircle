'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  FileText,
  User,
  Heart,
  MessageCircle,
  AlertOctagon,
  Sparkles,
  ShieldAlert,
  Clock,
  History,
  CheckCircle,
  EyeOff,
  Trash2,
  RotateCcw,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';
import { PostModerationModal } from '../../components/PostModerationModal';
import { CommentModerationModal } from '../../components/CommentModerationModal';

interface PostDetailClientProps {
  post: {
    id: string;
    content: string;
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
    author_username: string | null;
    author_name: string | null;
    author_avatar: string | null;
    author_status: string | null;
    author_verified: boolean;
    likes_count: number;
    comments_count: number;
    reports_count: number;
  };
  moderator: {
    id: string;
    email: string;
    name: string;
    username: string;
  } | null;
  comments: Array<{
    id: string;
    user_id: string;
    content: string;
    created_at: string;
    likes_count: number;
    is_hidden: boolean;
    moderation_status: string;
    author_username: string | null;
    author_name: string | null;
    author_avatar: string | null;
  }>;
  reports: Array<{
    id: string;
    reporter_id: string;
    reporter_username: string | null;
    reason: string;
    details: string | null;
    status: string;
    created_at: string;
    action_taken: string | null;
  }>;
  history: Array<{
    id: string;
    action: string;
    admin_id: string;
    admin_email: string | null;
    notes: string | null;
    created_at: string;
  }>;
}

export function PostDetailClient({
  post,
  moderator,
  comments,
  reports,
  history,
}: PostDetailClientProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedComment, setSelectedComment] = useState<any | null>(null);

  return (
    <div className="space-y-6">
      {/* Top Dossier Card */}
      <div className="bg-[#141C25] border border-[#25313D] rounded-2xl p-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#25313D]">
          {/* Author info */}
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-full bg-[#090D12] border border-[#25313D] overflow-hidden flex items-center justify-center text-sm font-semibold text-slate-300">
              {post.author_avatar ? (
                <img
                  src={post.author_avatar}
                  alt={post.author_username || 'Avatar'}
                  className="w-full h-full object-cover"
                />
              ) : (
                (post.author_username || 'U').slice(0, 2).toUpperCase()
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <Link
                  href={`/users/${post.user_id}`}
                  className="text-sm font-bold text-white hover:text-[#D7A75C] transition-colors"
                >
                  {post.author_name || `@${post.author_username || 'user'}`}
                </Link>
                {post.author_verified && (
                  <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-blue-500/10 text-blue-400 border border-blue-500/30">
                    Verified
                  </span>
                )}
                <span className="text-xs text-slate-400">
                  @{post.author_username || 'unknown'}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Posted on {new Date(post.created_at).toLocaleString()}
              </p>
            </div>
          </div>

          {/* Quick Actions & Status */}
          <div className="flex flex-wrap items-center gap-2">
            {post.is_featured && (
              <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#D7A75C]/10 text-[#D7A75C] border border-[#D7A75C]/30 flex items-center gap-1">
                <Sparkles size={12} />
                Featured Editorial
              </span>
            )}

            {post.is_hidden ? (
              <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/30">
                Hidden from Feed
              </span>
            ) : post.moderation_status === 'removed' ? (
              <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-red-500/10 text-red-400 border border-red-500/30">
                Removed by Admin
              </span>
            ) : (
              <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                <CheckCircle size={12} />
                Approved
              </span>
            )}

            <button
              onClick={() => setModalOpen(true)}
              className="px-3.5 py-1.5 bg-[#D7A75C] hover:bg-[#e0b571] text-[#090D12] rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <ShieldAlert size={14} />
              <span>Moderate Post</span>
            </button>
          </div>
        </div>

        {/* Post Content & Media */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Post Text & Metrics */}
          <div className="space-y-4">
            <div>
              <h3 className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-1.5">
                Post Caption / Body
              </h3>
              <div className="p-4 rounded-xl bg-[#090D12] border border-[#25313D] text-sm text-slate-200 leading-relaxed min-h-[100px]">
                {post.content || (
                  <span className="text-slate-500 italic">
                    (No caption text provided; media-only post)
                  </span>
                )}
              </div>
            </div>

            {/* Engagement Metrics */}
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 rounded-xl bg-[#090D12] border border-[#25313D]">
                <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-1">
                  <Heart size={14} className="text-rose-400" />
                  <span>Likes</span>
                </div>
                <div className="text-lg font-mono font-bold text-white">
                  {post.likes_count}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#090D12] border border-[#25313D]">
                <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-1">
                  <MessageCircle size={14} className="text-blue-400" />
                  <span>Comments</span>
                </div>
                <div className="text-lg font-mono font-bold text-white">
                  {post.comments_count}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#090D12] border border-[#25313D]">
                <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-1">
                  <AlertOctagon size={14} className="text-red-400" />
                  <span>Reports</span>
                </div>
                <div className="text-lg font-mono font-bold text-white">
                  {post.reports_count}
                </div>
              </div>
            </div>

            {/* Moderation Details */}
            {post.moderated_at && (
              <div className="p-3 rounded-xl bg-[#090D12] border border-[#25313D] text-xs space-y-1">
                <p className="font-mono text-[10px] text-slate-400 uppercase tracking-wider">
                  Moderation Log
                </p>
                <p className="text-slate-300">
                  Moderated at {new Date(post.moderated_at).toLocaleString()} by{' '}
                  <span className="text-[#D7A75C] font-mono">
                    {moderator?.username || moderator?.email || 'admin'}
                  </span>
                </p>
                {post.moderation_reason && (
                  <p className="text-slate-400 italic">
                    Reason: "{post.moderation_reason}"
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Media Asset Preview */}
          <div>
            <h3 className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-1.5">
              Media Asset
            </h3>
            {post.media_url ? (
              <div className="rounded-xl overflow-hidden bg-[#090D12] border border-[#25313D] space-y-2 p-2">
                <a
                  href={post.media_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block relative group overflow-hidden rounded-lg max-h-80"
                >
                  <img
                    src={post.media_url}
                    alt="Post Asset"
                    className="w-full h-full object-contain mx-auto"
                  />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white gap-1.5 text-xs font-semibold">
                    <ExternalLink size={14} />
                    <span>Open Original Asset</span>
                  </div>
                </a>
                <div className="px-2 py-1 flex items-center justify-between text-[11px] font-mono text-slate-400">
                  <span className="truncate max-w-xs">{post.media_url}</span>
                  <span className="uppercase text-[10px] bg-[#25313D] px-1.5 py-0.2 rounded text-slate-300">
                    {post.media_type || 'image'}
                  </span>
                </div>
              </div>
            ) : (
              <div className="p-8 rounded-xl bg-[#090D12] border border-[#25313D] text-center text-xs text-slate-500">
                No storage media attached to this post.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Two Columns: Comments & Audit/Reports */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Comments Section */}
        <div className="bg-[#141C25] border border-[#25313D] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#25313D] pb-3">
            <div className="flex items-center gap-2">
              <MessageCircle size={16} className="text-[#D7A75C]" />
              <h2 className="text-sm font-bold text-white">Post Comments</h2>
              <span className="px-2 py-0.2 text-[10px] font-mono rounded bg-[#25313D] text-slate-300">
                {comments.length}
              </span>
            </div>
          </div>

          {comments.length === 0 ? (
            <p className="text-xs text-slate-500 italic py-4 text-center">
              No comments posted on this post.
            </p>
          ) : (
            <div className="divide-y divide-[#25313D]/60 max-h-96 overflow-y-auto pr-1">
              {comments.map((comm) => (
                <div key={comm.id} className="py-3 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/users/${comm.user_id}`}
                        className="font-semibold text-white hover:text-[#D7A75C]"
                      >
                        @{comm.author_username || 'user'}
                      </Link>
                      <span className="text-[11px] text-slate-400">
                        {new Date(comm.created_at).toLocaleDateString()}
                      </span>
                      {comm.is_hidden && (
                        <span className="px-1.5 py-0.2 text-[9px] font-semibold rounded bg-amber-500/10 text-amber-400 border border-amber-500/30">
                          Hidden
                        </span>
                      )}
                    </div>

                    <button
                      onClick={() => setSelectedComment(comm)}
                      className="text-[11px] text-slate-400 hover:text-white px-2 py-0.5 rounded bg-[#090D12] border border-[#25313D]"
                    >
                      Moderate
                    </button>
                  </div>
                  <p className="text-xs text-slate-300">{comm.content}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Reports & Audit History */}
        <div className="space-y-6">
          {/* Reports filed against this post */}
          <div className="bg-[#141C25] border border-[#25313D] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#25313D] pb-3">
              <div className="flex items-center gap-2">
                <AlertOctagon size={16} className="text-red-400" />
                <h2 className="text-sm font-bold text-white">Incident Reports</h2>
                <span className="px-2 py-0.2 text-[10px] font-mono rounded bg-[#25313D] text-slate-300">
                  {reports.length}
                </span>
              </div>
            </div>

            {reports.length === 0 ? (
              <p className="text-xs text-slate-500 italic py-2 text-center">
                No safety or policy violation reports filed against this post.
              </p>
            ) : (
              <div className="divide-y divide-[#25313D]/60 max-h-60 overflow-y-auto">
                {reports.map((rep) => (
                  <div key={rep.id} className="py-2.5 text-xs space-y-0.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-amber-400">{rep.reason}</span>
                      <span className="text-[10px] font-mono uppercase text-slate-400 px-1.5 py-0.2 rounded bg-[#090D12] border border-[#25313D]">
                        {rep.status}
                      </span>
                    </div>
                    {rep.details && (
                      <p className="text-slate-300 italic">"{rep.details}"</p>
                    )}
                    <p className="text-[10px] text-slate-500">
                      Reported by @{rep.reporter_username || 'anonymous'} on{' '}
                      {new Date(rep.created_at).toLocaleDateString()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Audit History */}
          <div className="bg-[#141C25] border border-[#25313D] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#25313D] pb-3">
              <div className="flex items-center gap-2">
                <History size={16} className="text-[#D7A75C]" />
                <h2 className="text-sm font-bold text-white">Administrative Audit Trail</h2>
                <span className="px-2 py-0.2 text-[10px] font-mono rounded bg-[#25313D] text-slate-300">
                  {history.length}
                </span>
              </div>
            </div>

            {history.length === 0 ? (
              <p className="text-xs text-slate-500 italic py-2 text-center">
                No administrative moderation actions recorded for this post yet.
              </p>
            ) : (
              <div className="divide-y divide-[#25313D]/60 max-h-60 overflow-y-auto">
                {history.map((log) => (
                  <div key={log.id} className="py-2.5 text-xs space-y-0.5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-semibold text-[#D7A75C]">
                        {log.action}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">
                        {new Date(log.created_at).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-slate-300">
                      Operator: {log.admin_email || log.admin_id}
                    </p>
                    {log.notes && (
                      <p className="text-slate-400 italic">Note: {log.notes}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Post Moderation Modal */}
      {modalOpen && (
        <PostModerationModal
          post={post}
          onClose={() => setModalOpen(false)}
          onSuccess={() => {
            window.location.reload();
          }}
        />
      )}

      {/* Comment Moderation Modal */}
      {selectedComment && (
        <CommentModerationModal
          comment={selectedComment}
          onClose={() => setSelectedComment(null)}
          onSuccess={() => {
            window.location.reload();
          }}
        />
      )}
    </div>
  );
}

