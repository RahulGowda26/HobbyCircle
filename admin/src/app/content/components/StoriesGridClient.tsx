'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Sparkles, Eye, ShieldAlert, Clock, Image as ImageIcon } from 'lucide-react';
import { StoryModerationModal } from './StoryModerationModal';

interface StoryItem {
  id: string;
  user_id: string;
  media_url: string;
  media_type: string;
  created_at: string;
  expires_at: string;
  views_count: number;
  is_hidden: boolean;
  moderation_status: string;
  author_username: string | null;
  author_name: string | null;
  author_avatar: string | null;
}

interface StoriesGridClientProps {
  stories: StoryItem[];
  totalCount: number;
}

export function StoriesGridClient({
  stories,
  totalCount,
}: StoriesGridClientProps) {
  const [selectedStory, setSelectedStory] = useState<StoryItem | null>(null);

  return (
    <div className="space-y-4">
      {stories.length === 0 ? (
        <div className="bg-[#141C25] border border-[#25313D] rounded-xl p-12 text-center">
          <div className="w-12 h-12 rounded-xl bg-[#25313D]/50 border border-[#25313D] flex items-center justify-center mx-auto mb-3 text-slate-400">
            <Sparkles size={22} />
          </div>
          <h3 className="text-sm font-semibold text-white">No Stories Found</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto mt-1">
            There are no active or historical ephemeral stories matching the criteria.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {stories.map((story) => {
            const isExpired = new Date(story.expires_at) < new Date();

            return (
              <div
                key={story.id}
                className="bg-[#141C25] border border-[#25313D] rounded-xl overflow-hidden flex flex-col group hover:border-[#D7A75C]/40 transition-colors"
              >
                {/* Media Container */}
                <div className="h-48 bg-[#090D12] relative overflow-hidden flex items-center justify-center">
                  {story.media_url ? (
                    <img
                      src={story.media_url}
                      alt="Story"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <ImageIcon size={32} className="text-slate-600" />
                  )}

                  {/* Overlaid Badges */}
                  <div className="absolute top-2 left-2 flex flex-col gap-1">
                    {isExpired ? (
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-900/80 text-slate-300 border border-slate-700 backdrop-blur-sm">
                        Expired
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-900/80 text-emerald-300 border border-emerald-700 backdrop-blur-sm flex items-center gap-1">
                        <Clock size={10} />
                        Active
                      </span>
                    )}

                    {story.is_hidden && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-900/80 text-amber-300 border border-amber-700 backdrop-blur-sm">
                        Hidden
                      </span>
                    )}
                  </div>

                  <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded text-[10px] font-mono bg-black/70 text-slate-200 backdrop-blur-sm flex items-center gap-1">
                    <Eye size={10} />
                    {story.views_count} views
                  </div>
                </div>

                {/* Details Footer */}
                <div className="p-3 flex items-center justify-between gap-2 border-t border-[#25313D]">
                  <div className="min-w-0">
                    <Link
                      href={`/users/${story.user_id}`}
                      className="text-xs font-semibold text-white hover:text-[#D7A75C] transition-colors truncate block"
                    >
                      @{story.author_username || 'user'}
                    </Link>
                    <p className="text-[10px] text-slate-400 font-mono">
                      Exp: {new Date(story.expires_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>

                  <button
                    onClick={() => setSelectedStory(story)}
                    className="p-1.5 bg-[#090D12] border border-[#25313D] hover:border-[#D7A75C] text-slate-300 hover:text-white rounded-lg transition-colors"
                    title="Moderate Story"
                  >
                    <ShieldAlert size={14} className="text-[#D7A75C]" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedStory && (
        <StoryModerationModal
          story={selectedStory}
          onClose={() => setSelectedStory(null)}
          onSuccess={() => {
            window.location.reload();
          }}
        />
      )}
    </div>
  );
}

