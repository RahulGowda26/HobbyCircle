'use client';

import React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  FileText,
  AlertOctagon,
  MessageSquare,
  Sparkles,
  HardDrive,
  Megaphone,
} from 'lucide-react';

interface ContentTabsNavProps {
  pendingReportsCount?: number;
  totalPostsCount?: number;
  totalAnnouncementsCount?: number;
}

export function ContentTabsNav({
  pendingReportsCount = 0,
  totalPostsCount,
  totalAnnouncementsCount,
}: ContentTabsNavProps) {
  const searchParams = useSearchParams();
  const currentTab = searchParams.get('tab') || 'posts';

  const tabs = [
    {
      id: 'posts',
      name: 'Posts Directory',
      icon: FileText,
      badge: totalPostsCount !== undefined ? `${totalPostsCount}` : undefined,
    },
    {
      id: 'queue',
      name: 'Moderation Queue',
      icon: AlertOctagon,
      badge: pendingReportsCount > 0 ? `${pendingReportsCount} new` : undefined,
      badgeVariant: pendingReportsCount > 0 ? 'alert' : 'neutral',
    },
    {
      id: 'comments',
      name: 'Comments',
      icon: MessageSquare,
    },
    {
      id: 'stories',
      name: 'Stories',
      icon: Sparkles,
    },
    {
      id: 'media',
      name: 'Media Storage',
      icon: HardDrive,
    },
    {
      id: 'announcements',
      name: 'Announcements',
      icon: Megaphone,
      badge: totalAnnouncementsCount !== undefined ? `${totalAnnouncementsCount}` : undefined,
    },
  ];

  return (
    <div className="border-b border-[#25313D] flex items-center gap-1 overflow-x-auto pb-px">
      {tabs.map((tab) => {
        const isActive = currentTab === tab.id;
        const Icon = tab.icon;

        return (
          <Link
            key={tab.id}
            href={`/content?tab=${tab.id}`}
            className={`flex items-center gap-2 px-4 py-3 text-xs font-medium border-b-2 transition-all whitespace-nowrap ${
              isActive
                ? 'border-[#D7A75C] text-[#D7A75C] bg-[#D7A75C]/5'
                : 'border-transparent text-slate-400 hover:text-slate-200 hover:border-slate-700'
            }`}
          >
            <Icon size={15} className={isActive ? 'text-[#D7A75C]' : 'text-slate-400'} />
            <span>{tab.name}</span>
            {tab.badge && (
              <span
                className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full font-semibold ${
                  tab.badgeVariant === 'alert'
                    ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                    : 'bg-[#25313D] text-slate-300'
                }`}
              >
                {tab.badge}
              </span>
            )}
          </Link>
        );
      })}
    </div>
  );
}

