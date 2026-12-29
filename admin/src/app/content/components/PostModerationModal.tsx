'use client';

import React, { useState } from 'react';
import {
  ShieldAlert,
  EyeOff,
  Trash2,
  RotateCcw,
  Sparkles,
  CheckCircle,
  X,
  AlertTriangle,
} from 'lucide-react';
import { moderatePostAction } from '../actions';

interface PostModerationModalProps {
  post: {
    id: string;
    caption?: string | null;
    content?: string | null;
    author?: { username: string | null } | null;
    author_username?: string | null;
    is_hidden: boolean;
    is_featured: boolean;
    moderation_status: string;
  };
  onClose: () => void;
  onSuccess?: () => void;
}

export function PostModerationModal({
  post,
  onClose,
  onSuccess,
}: PostModerationModalProps) {
  const [action, setAction] = useState<
    'approve' | 'hide' | 'remove' | 'restore' | 'feature' | 'unfeature'
  >(post.is_hidden ? 'restore' : 'hide');
  const [reason, setReason] = useState('');
  const [linkPenalty, setLinkPenalty] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const authorName = post.author?.username || post.author_username || 'user';
  const postSnippet = post.caption || post.content || '';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await moderatePostAction(post.id, action, reason, linkPenalty);
      if (!res.success) {
        setError(res.error || 'Failed to moderate post.');
        setLoading(false);
        return;
      }

      if (onSuccess) {
        onSuccess();
      }
      onClose();
    } catch (err: any) {
      setError(err.message || 'An unexpected error occurred.');
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-[#141C25] border border-[#25313D] rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#25313D] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-[#D7A75C]/10 text-[#D7A75C] border border-[#D7A75C]/20">
              <ShieldAlert size={18} />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">Moderate Post</h2>
              <p className="text-xs text-slate-400">
                Author: @{authorName} • ID: {post.id.slice(0, 8)}...
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content Snippet */}
        <div className="px-6 py-3 bg-[#090D12] border-b border-[#25313D]/60 text-xs text-slate-300">
          <p className="font-mono text-[10px] text-slate-400 uppercase tracking-wider mb-1">
            Post Snippet
          </p>
          <p className="line-clamp-2 italic">
            "{postSnippet || '(Media-only post without caption)'}"
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg flex items-start gap-2.5 text-xs text-red-400">
              <AlertTriangle size={15} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Action Choice */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-2">
              Select Action
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setAction('approve')}
                className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs font-medium transition-all ${
                  action === 'approve'
                    ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300'
                    : 'border-[#25313D] bg-[#090D12] text-slate-400 hover:text-slate-200'
                }`}
              >
                <CheckCircle size={14} />
                <span>Approve</span>
              </button>

              <button
                type="button"
                onClick={() => setAction('hide')}
                className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs font-medium transition-all ${
                  action === 'hide'
                    ? 'border-amber-500/50 bg-amber-500/10 text-amber-300'
                    : 'border-[#25313D] bg-[#090D12] text-slate-400 hover:text-slate-200'
                }`}
              >
                <EyeOff size={14} />
                <span>Hide</span>
              </button>

              <button
                type="button"
                onClick={() => setAction('remove')}
                className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs font-medium transition-all ${
                  action === 'remove'
                    ? 'border-red-500/50 bg-red-500/10 text-red-300'
                    : 'border-[#25313D] bg-[#090D12] text-slate-400 hover:text-slate-200'
                }`}
              >
                <Trash2 size={14} />
                <span>Remove</span>
              </button>

              <button
                type="button"
                onClick={() => setAction('restore')}
                className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs font-medium transition-all ${
                  action === 'restore'
                    ? 'border-blue-500/50 bg-blue-500/10 text-blue-300'
                    : 'border-[#25313D] bg-[#090D12] text-slate-400 hover:text-slate-200'
                }`}
              >
                <RotateCcw size={14} />
                <span>Restore</span>
              </button>

              <button
                type="button"
                onClick={() => setAction(post.is_featured ? 'unfeature' : 'feature')}
                className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs font-medium transition-all ${
                  action === 'feature' || action === 'unfeature'
                    ? 'border-[#D7A75C]/50 bg-[#D7A75C]/10 text-[#D7A75C]'
                    : 'border-[#25313D] bg-[#090D12] text-slate-400 hover:text-slate-200'
                }`}
              >
                <Sparkles size={14} />
                <span>{post.is_featured ? 'Unfeature' : 'Feature'}</span>
              </button>
            </div>
          </div>

          {/* Reason Code / Note */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Reason / Reviewer Note
            </label>
            <textarea
              rows={3}
              placeholder="Provide a mandatory reason or policy reference for the audit log..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full bg-[#090D12] border border-[#25313D] rounded-lg p-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#D7A75C] transition-colors"
            />
          </div>

          {/* Disciplinary Penalty Option */}
          {action === 'remove' && (
            <div className="p-3 bg-red-950/20 border border-red-500/30 rounded-xl space-y-1">
              <label className="flex items-center gap-2 text-xs font-medium text-red-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={linkPenalty}
                  onChange={(e) => setLinkPenalty(e.target.checked)}
                  className="rounded border-[#25313D] text-[#D7A75C] focus:ring-[#D7A75C]"
                />
                <span>Issue Disciplinary Warning to Author Dossier</span>
              </label>
              <p className="text-[11px] text-slate-400 pl-5">
                Automatically logs an official policy violation on the author's User 360 profile
                and tracks repetitive offender statistics.
              </p>
            </div>
          )}

          {/* Footer buttons */}
          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-[#25313D]">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 bg-[#090D12] border border-[#25313D] rounded-lg text-xs font-medium text-slate-300 hover:text-white transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-[#D7A75C] text-[#090D12] rounded-lg text-xs font-semibold hover:bg-[#e0b571] transition-colors disabled:opacity-50"
            >
              {loading ? 'Executing...' : 'Apply Moderation'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
