'use client';

import React, { useState } from 'react';
import { Sparkles, EyeOff, Trash2, RotateCcw, X, AlertTriangle } from 'lucide-react';
import { moderateStoryAction } from '../actions';

interface StoryModerationModalProps {
  story: {
    id: string;
    media_url: string;
    author_username: string | null;
    is_hidden: boolean;
    moderation_status: string;
  };
  onClose: () => void;
  onSuccess?: () => void;
}

export function StoryModerationModal({
  story,
  onClose,
  onSuccess,
}: StoryModerationModalProps) {
  const [action, setAction] = useState<'hide' | 'restore' | 'remove'>(
    story.is_hidden ? 'restore' : 'hide'
  );
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await moderateStoryAction(story.id, action, reason);
      if (!res.success) {
        setError(res.error || 'Failed to moderate story.');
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
      <div className="bg-[#141C25] border border-[#25313D] rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#25313D] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-[#D7A75C]/10 text-[#D7A75C] border border-[#D7A75C]/20">
              <Sparkles size={18} />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">Moderate Story</h2>
              <p className="text-xs text-slate-400">
                Author: @{story.author_username || 'unknown'}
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

        {/* Media Preview */}
        {story.media_url && (
          <div className="p-4 bg-[#090D12] border-b border-[#25313D]/60 flex justify-center">
            <img
              src={story.media_url}
              alt="Story Preview"
              className="max-h-48 rounded-lg object-contain border border-[#25313D]"
            />
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg flex items-start gap-2.5 text-xs text-red-400">
              <AlertTriangle size={15} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-2">
              Action
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setAction('hide')}
                className={`flex items-center justify-center gap-1.5 p-2 rounded-lg border text-xs font-medium transition-all ${
                  action === 'hide'
                    ? 'border-amber-500/50 bg-amber-500/10 text-amber-300'
                    : 'border-[#25313D] bg-[#090D12] text-slate-400 hover:text-slate-200'
                }`}
              >
                <EyeOff size={13} />
                <span>Hide</span>
              </button>

              <button
                type="button"
                onClick={() => setAction('restore')}
                className={`flex items-center justify-center gap-1.5 p-2 rounded-lg border text-xs font-medium transition-all ${
                  action === 'restore'
                    ? 'border-blue-500/50 bg-blue-500/10 text-blue-300'
                    : 'border-[#25313D] bg-[#090D12] text-slate-400 hover:text-slate-200'
                }`}
              >
                <RotateCcw size={13} />
                <span>Restore</span>
              </button>

              <button
                type="button"
                onClick={() => setAction('remove')}
                className={`flex items-center justify-center gap-1.5 p-2 rounded-lg border text-xs font-medium transition-all ${
                  action === 'remove'
                    ? 'border-red-500/50 bg-red-500/10 text-red-300'
                    : 'border-[#25313D] bg-[#090D12] text-slate-400 hover:text-slate-200'
                }`}
              >
                <Trash2 size={13} />
                <span>Remove</span>
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Reason / Reviewer Note
            </label>
            <textarea
              rows={2}
              placeholder="Reason for moderation..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full bg-[#090D12] border border-[#25313D] rounded-lg p-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#D7A75C]"
            />
          </div>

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

