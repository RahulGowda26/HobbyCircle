'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { MessageSquare, Heart, ShieldAlert, FileText } from 'lucide-react';
import { CommentModerationModal } from './CommentModerationModal';

interface CommentItem {
  id: string;
  post_id: string;
  user_id: string;
  text?: string;
  content?: string;
  likes_count: number;
  created_at: string;
  is_hidden: boolean;
  moderation_status: string;
  author?: {
    id: string;
    first_name: string | null;
    username: string | null;
    avatar_url: string | null;
  } | null;
  author_username?: string | null;
  author_name?: string | null;
  author_avatar?: string | null;
}

interface CommentsTableClientProps {
  comments: CommentItem[];
  totalCount: number;
}

export function CommentsTableClient({
  comments,
  totalCount,
}: CommentsTableClientProps) {
  const [selectedComment, setSelectedComment] = useState<CommentItem | null>(null);

  return (
    <div className="space-y-4">
      {comments.length === 0 ? (
        <div className="bg-[#141C25] border border-[#25313D] rounded-xl p-12 text-center">
          <div className="w-12 h-12 rounded-xl bg-[#25313D]/50 border border-[#25313D] flex items-center justify-center mx-auto mb-3 text-slate-400">
            <MessageSquare size={22} />
          </div>
          <h3 className="text-sm font-semibold text-white">No Comments Found</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto mt-1">
            No user comments match your search criteria.
          </p>
        </div>
      ) : (
        <div className="bg-[#141C25] border border-[#25313D] rounded-xl overflow-hidden divide-y divide-[#25313D]/60">
          {comments.map((comment) => {
            const authorUsername = comment.author?.username || comment.author_username || 'user';
            const authorName = comment.author?.first_name || comment.author_name;
            const commentBody = comment.text || comment.content || '';

            return (
              <div
                key={comment.id}
                className="p-4 hover:bg-[#18222d] transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/users/${comment.user_id}`}
                      className="text-xs font-bold text-white hover:text-[#D7A75C] transition-colors"
                    >
                      {authorName || `@${authorUsername}`}
                    </Link>
                    <span className="text-[11px] text-slate-400">
                      @{authorUsername}
                    </span>
                    <span className="text-[11px] text-slate-600">•</span>
                    <span className="text-[11px] text-slate-400">
                      {new Date(comment.created_at).toLocaleString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>

                    {/* Status */}
                    {comment.is_hidden ? (
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/30">
                        Hidden
                      </span>
                    ) : comment.moderation_status === 'removed' ? (
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-red-500/10 text-red-400 border border-red-500/30">
                        Removed
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                        Approved
                      </span>
                    )}

                    <span className="flex items-center gap-1 text-[11px] font-mono text-slate-400">
                      <Heart size={11} className="text-rose-400" />
                      {comment.likes_count}
                    </span>
                  </div>

                  <p className="text-xs text-slate-200">{commentBody}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                  <Link
                    href={`/content/posts/${comment.post_id}`}
                    className="px-2.5 py-1.5 bg-[#090D12] border border-[#25313D] hover:border-[#D7A75C]/50 text-slate-300 hover:text-white rounded-lg text-xs font-medium flex items-center gap-1 transition-colors"
                  >
                    <FileText size={13} />
                    <span>View Post</span>
                  </Link>

                  <button
                    onClick={() =>
                      setSelectedComment({
                        ...comment,
                        content: commentBody,
                        author_username: authorUsername,
                      })
                    }
                    className="px-2.5 py-1.5 bg-[#090D12] border border-[#25313D] hover:border-[#D7A75C]/50 text-slate-300 hover:text-white rounded-lg text-xs font-medium flex items-center gap-1 transition-colors"
                  >
                    <ShieldAlert size={13} className="text-[#D7A75C]" />
                    <span>Moderate</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedComment && (
        <CommentModerationModal
          comment={{
            id: selectedComment.id,
            content: selectedComment.text || selectedComment.content || '',
            author_username:
              selectedComment.author?.username || selectedComment.author_username || null,
            is_hidden: selectedComment.is_hidden,
            moderation_status: selectedComment.moderation_status,
          }}
          onClose={() => setSelectedComment(null)}
          onSuccess={() => {
            window.location.reload();
          }}
        />
      )}
    </div>
  );
}
