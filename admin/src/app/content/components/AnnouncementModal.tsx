'use client';

import React, { useState } from 'react';
import { Megaphone, X, AlertTriangle } from 'lucide-react';
import { saveAnnouncementAction } from '../actions';

interface AnnouncementModalProps {
  announcement?: {
    id: string;
    title: string;
    content: string;
    target_audience: string;
    pinned: boolean;
    is_active: boolean;
    sort_order: number;
  } | null;
  onClose: () => void;
  onSuccess?: () => void;
}

export function AnnouncementModal({
  announcement,
  onClose,
  onSuccess,
}: AnnouncementModalProps) {
  const [title, setTitle] = useState(announcement?.title || '');
  const [content, setContent] = useState(announcement?.content || '');
  const [targetAudience, setTargetAudience] = useState(
    announcement?.target_audience || 'all'
  );
  const [pinned, setPinned] = useState(announcement?.pinned || false);
  const [isActive, setIsActive] = useState(
    announcement?.is_active !== undefined ? announcement.is_active : true
  );
  const [sortOrder, setSortOrder] = useState<number>(
    announcement?.sort_order !== undefined ? announcement.sort_order : 0
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await saveAnnouncementAction({
        id: announcement?.id,
        title,
        content,
        targetAudience,
        pinned,
        isActive,
        sortOrder,
      });

      if (!res.success) {
        setError(res.error || 'Failed to save announcement.');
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
              <Megaphone size={18} />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">
                {announcement ? 'Edit Announcement' : 'New Platform Announcement'}
              </h2>
              <p className="text-xs text-slate-400">
                Broadcast system notifications & editorial updates to FORAY users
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

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg flex items-start gap-2.5 text-xs text-red-400">
              <AlertTriangle size={15} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Announcement Title
            </label>
            <input
              type="text"
              required
              placeholder="e.g., Scheduled Maintenance / Welcome to FORAY v2.0"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-[#090D12] border border-[#25313D] rounded-lg p-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#D7A75C]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Content Body (Markdown Supported)
            </label>
            <textarea
              required
              rows={4}
              placeholder="Detailed announcement message..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full bg-[#090D12] border border-[#25313D] rounded-lg p-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#D7A75C]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Target Audience
              </label>
              <select
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
                className="w-full bg-[#090D12] border border-[#25313D] rounded-lg px-2.5 py-2 text-xs text-slate-300 focus:outline-none focus:border-[#D7A75C]"
              >
                <option value="all">All Registered Users</option>
                <option value="verified">Verified Users Only</option>
                <option value="new_users">New Signups (&lt; 7 days)</option>
                <option value="organizers">Community Organizers</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Sort Order (Priority)
              </label>
              <input
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(parseInt(e.target.value, 10) || 0)}
                className="w-full bg-[#090D12] border border-[#25313D] rounded-lg p-2 text-xs text-white focus:outline-none focus:border-[#D7A75C]"
              />
            </div>
          </div>

          <div className="flex items-center gap-6 pt-1">
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={pinned}
                onChange={(e) => setPinned(e.target.checked)}
                className="rounded border-[#25313D] text-[#D7A75C] focus:ring-[#D7A75C]"
              />
              <span>Pin to Top of App Feed</span>
            </label>

            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="rounded border-[#25313D] text-[#D7A75C] focus:ring-[#D7A75C]"
              />
              <span>Publish Immediately (Active)</span>
            </label>
          </div>

          {/* Footer */}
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
              {loading ? 'Publishing...' : announcement ? 'Update Announcement' : 'Publish Announcement'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

