'use client';

import React, { useState } from 'react';
import {
  Megaphone,
  Plus,
  Pin,
  CheckCircle,
  XCircle,
  Edit2,
  Users,
} from 'lucide-react';
import { AnnouncementModal } from './AnnouncementModal';
import { saveAnnouncementAction } from '../actions';

interface AnnouncementItem {
  id: string;
  title: string;
  content: string;
  target_audience: string;
  pinned: boolean;
  is_active: boolean;
  sort_order: number;
  published_at: string;
  created_at: string;
  created_by: string | null;
  author_email: string | null;
}

interface AnnouncementsTableClientProps {
  announcements: AnnouncementItem[];
}

export function AnnouncementsTableClient({
  announcements,
}: AnnouncementsTableClientProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<AnnouncementItem | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  async function handleToggleActive(item: AnnouncementItem) {
    setTogglingId(item.id);
    try {
      await saveAnnouncementAction({
        id: item.id,
        title: item.title,
        content: item.content,
        targetAudience: item.target_audience,
        pinned: item.pinned,
        isActive: !item.is_active,
        sortOrder: item.sort_order,
      });
      window.location.reload();
    } catch (err) {
      console.error('Toggle error:', err);
    } finally {
      setTogglingId(null);
    }
  }

  return (
    <div className="space-y-4">
      {/* Top action row */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-white">Platform Broadcasts</h3>
          <p className="text-xs text-slate-400">
            Publish urgent bulletins, release highlights, and system announcements to the mobile client.
          </p>
        </div>

        <button
          onClick={() => {
            setEditingItem(null);
            setModalOpen(true);
          }}
          className="px-3.5 py-2 bg-[#D7A75C] hover:bg-[#e0b571] text-[#090D12] rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors"
        >
          <Plus size={14} />
          <span>New Announcement</span>
        </button>
      </div>

      {announcements.length === 0 ? (
        <div className="bg-[#141C25] border border-[#25313D] rounded-xl p-12 text-center">
          <div className="w-12 h-12 rounded-xl bg-[#25313D]/50 border border-[#25313D] flex items-center justify-center mx-auto mb-3 text-slate-400">
            <Megaphone size={22} />
          </div>
          <h3 className="text-sm font-semibold text-white">No Announcements</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto mt-1">
            No system announcements have been created yet. Click "New Announcement" to broadcast to users.
          </p>
        </div>
      ) : (
        <div className="bg-[#141C25] border border-[#25313D] rounded-xl overflow-hidden divide-y divide-[#25313D]/60">
          {announcements.map((ann) => {
            return (
              <div
                key={ann.id}
                className="p-4 hover:bg-[#18222d] transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-white">{ann.title}</span>

                    {ann.pinned && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#D7A75C]/10 text-[#D7A75C] border border-[#D7A75C]/30 flex items-center gap-1">
                        <Pin size={10} />
                        Pinned
                      </span>
                    )}

                    <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-[#25313D] text-slate-300 flex items-center gap-1">
                      <Users size={10} />
                      Audience: {ann.target_audience}
                    </span>

                    {ann.is_active ? (
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                        <CheckCircle size={10} />
                        Active
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-500/10 text-slate-400 border border-slate-500/30 flex items-center gap-1">
                        <XCircle size={10} />
                        Draft / Inactive
                      </span>
                    )}

                    <span className="text-[10px] font-mono text-slate-400">
                      Sort: {ann.sort_order}
                    </span>
                  </div>

                  <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed">
                    {ann.content}
                  </p>

                  <div className="text-[11px] text-slate-500">
                    Published: {new Date(ann.published_at || ann.created_at).toLocaleString()} • By {ann.author_email || 'System'}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                  <button
                    onClick={() => handleToggleActive(ann)}
                    disabled={togglingId === ann.id}
                    className="px-2.5 py-1.5 bg-[#090D12] border border-[#25313D] hover:border-[#D7A75C]/50 text-slate-300 hover:text-white rounded-lg text-xs font-medium transition-colors"
                  >
                    {togglingId === ann.id
                      ? 'Saving...'
                      : ann.is_active
                      ? 'Deactivate'
                      : 'Activate'}
                  </button>

                  <button
                    onClick={() => {
                      setEditingItem(ann);
                      setModalOpen(true);
                    }}
                    className="p-1.5 bg-[#090D12] border border-[#25313D] hover:border-[#D7A75C] text-slate-300 hover:text-white rounded-lg transition-colors"
                    title="Edit Announcement"
                  >
                    <Edit2 size={14} className="text-[#D7A75C]" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <AnnouncementModal
          announcement={editingItem}
          onClose={() => {
            setModalOpen(false);
            setEditingItem(null);
          }}
          onSuccess={() => {
            window.location.reload();
          }}
        />
      )}
    </div>
  );
}

