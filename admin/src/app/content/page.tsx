import React from 'react';
import { requireAdminPermission } from '../../lib/auth/guards';
import { createClient } from '../../lib/supabase/server';
import { ContentTabsNav } from './components/ContentTabsNav';
import { ContentSearchToolbar } from './components/ContentSearchToolbar';
import { PostsTableClient } from './components/PostsTableClient';
import { ReportsTableClient } from './components/ReportsTableClient';
import { CommentsTableClient } from './components/CommentsTableClient';
import { StoriesGridClient } from './components/StoriesGridClient';
import { StorageMediaTableClient } from './components/StorageMediaTableClient';
import { AnnouncementsTableClient } from './components/AnnouncementsTableClient';
import {
  FileText,
  AlertOctagon,
  EyeOff,
  HardDrive,
  Megaphone,
} from 'lucide-react';

interface ContentPageProps {
  searchParams: Promise<{
    tab?: string;
    q?: string;
    status?: string;
    type?: string;
    sort?: string;
    page?: string;
    bucket?: string;
  }>;
}

export default async function ContentPage({ searchParams }: ContentPageProps) {
  await requireAdminPermission('content.read');

  const resolvedParams = await searchParams;
  const tab = resolvedParams.tab || 'posts';
  const search = resolvedParams.q || '';
  const status = resolvedParams.status || 'all';
  const type = resolvedParams.type || 'all';
  const sort = resolvedParams.sort || 'created_at_desc';
  const page = Math.max(1, parseInt(resolvedParams.page || '1', 10));
  const bucket = resolvedParams.bucket || 'posts';
  const limit = 25;
  const offset = (page - 1) * limit;

  const supabase = await createClient();

  // Fetch KPI counters
  const [
    { data: postsCountRes },
    { data: pendingReportsRes },
    { data: announcementsRes },
  ] = await Promise.all([
    supabase.rpc('foray_admin_list_posts', {
      p_search: null,
      p_status: 'all',
      p_type: 'all',
      p_sort: 'created_at_desc',
      p_limit: 1,
      p_offset: 0,
    }),
    supabase.rpc('foray_admin_list_content_reports', {
      p_content_type: 'all',
      p_status: 'pending',
      p_limit: 1,
      p_offset: 0,
    }),
    supabase.rpc('foray_admin_list_announcements'),
  ]);

  const totalPostsCount = (postsCountRes as any)?.total_count || 0;
  const pendingReportsCount = (pendingReportsRes as any)?.total_count || 0;
  const allAnnouncements = Array.isArray(announcementsRes) ? announcementsRes : [];

  // Tab-specific authoritative data fetching
  let postsData: any = null;
  let reportsData: any = null;
  let commentsData: any = null;
  let storiesData: any = null;
  let mediaData: any = null;

  if (tab === 'posts') {
    const { data } = await supabase.rpc('foray_admin_list_posts', {
      p_search: search || null,
      p_status: status,
      p_type: type,
      p_sort: sort,
      p_limit: limit,
      p_offset: offset,
    });
    postsData = data;
  } else if (tab === 'queue') {
    const { data } = await supabase.rpc('foray_admin_list_content_reports', {
      p_content_type: type,
      p_status: status === 'all' ? 'pending' : status,
      p_limit: limit,
      p_offset: offset,
    });
    reportsData = data;
  } else if (tab === 'comments') {
    const { data } = await supabase.rpc('foray_admin_list_comments', {
      p_post_id: null,
      p_search: search || null,
      p_status: status,
      p_limit: limit,
      p_offset: offset,
    });
    commentsData = data;
  } else if (tab === 'stories') {
    const { data } = await supabase.rpc('foray_admin_list_stories', {
      p_status: status,
      p_limit: limit,
      p_offset: offset,
    });
    storiesData = data;
  } else if (tab === 'media') {
    const { data } = await supabase.rpc('foray_admin_list_storage_media', {
      p_bucket: bucket,
      p_limit: 50,
      p_offset: 0,
    });
    mediaData = data;
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-white tracking-tight">
              Content Management & Moderation
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#D7A75C]/10 text-[#D7A75C] border border-[#D7A75C]/20">
              Domain 3
            </span>
          </div>
          <p className="text-sm text-slate-400 mt-1">
            Authoritative moderation workstation for posts, user comments, stories, media assets, and platform announcements.
          </p>
        </div>
      </div>

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <div className="bg-[#141C25] border border-[#25313D] rounded-xl p-4">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">Total Feed Posts</span>
            <FileText size={16} className="text-[#D7A75C]" />
          </div>
          <div className="text-2xl font-bold font-mono text-white">
            {totalPostsCount}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">Application feed items</p>
        </div>

        <div className="bg-[#141C25] border border-[#25313D] rounded-xl p-4">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">Reports Pending</span>
            <AlertOctagon size={16} className={pendingReportsCount > 0 ? 'text-red-400' : 'text-emerald-400'} />
          </div>
          <div className="text-2xl font-bold font-mono text-white">
            {pendingReportsCount}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {pendingReportsCount > 0 ? 'Action required' : 'Queue clear'}
          </p>
        </div>

        <div className="bg-[#141C25] border border-[#25313D] rounded-xl p-4">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">Active Announcements</span>
            <Megaphone size={16} className="text-[#D7A75C]" />
          </div>
          <div className="text-2xl font-bold font-mono text-white">
            {allAnnouncements.filter((a: any) => a.is_active).length}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {allAnnouncements.length} total published
          </p>
        </div>

        <div className="bg-[#141C25] border border-[#25313D] rounded-xl p-4">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">Storage Buckets</span>
            <HardDrive size={16} className="text-[#D7A75C]" />
          </div>
          <div className="text-2xl font-bold font-mono text-white">4</div>
          <p className="text-[11px] text-slate-500 mt-1">posts, stories, avatars, chat</p>
        </div>
      </div>

      {/* Tabs Navigation */}
      <ContentTabsNav
        pendingReportsCount={pendingReportsCount}
        totalPostsCount={totalPostsCount}
        totalAnnouncementsCount={allAnnouncements.length}
      />

      {/* Search Toolbar (for tabs that support search/filters) */}
      {tab !== 'media' && tab !== 'announcements' && (
        <ContentSearchToolbar
          initialSearch={search}
          initialStatus={status}
          initialType={type}
          initialSort={sort}
          tab={tab}
        />
      )}

      {/* Tab Contents */}
      {tab === 'posts' && (
        <PostsTableClient
          posts={postsData?.posts || []}
          totalCount={postsData?.total_count || 0}
          currentPage={page}
          limit={limit}
        />
      )}

      {tab === 'queue' && (
        <ReportsTableClient
          reports={reportsData?.reports || []}
          totalCount={reportsData?.total_count || 0}
        />
      )}

      {tab === 'comments' && (
        <CommentsTableClient
          comments={commentsData?.comments || []}
          totalCount={commentsData?.total_count || 0}
        />
      )}

      {tab === 'stories' && (
        <StoriesGridClient
          stories={storiesData?.stories || []}
          totalCount={storiesData?.total_count || 0}
        />
      )}

      {tab === 'media' && (
        <StorageMediaTableClient
          media={mediaData?.media || []}
          totalCount={mediaData?.total_count || 0}
          currentBucket={bucket}
        />
      )}

      {tab === 'announcements' && (
        <AnnouncementsTableClient announcements={allAnnouncements} />
      )}
    </div>
  );
}
