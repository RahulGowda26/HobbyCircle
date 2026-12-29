'use client';

import React, { useState, useTransition } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Search, Filter, RotateCcw } from 'lucide-react';

interface ContentSearchToolbarProps {
  initialSearch?: string;
  initialStatus?: string;
  initialType?: string;
  initialSort?: string;
  tab: string;
}

export function ContentSearchToolbar({
  initialSearch = '',
  initialStatus = 'all',
  initialType = 'all',
  initialSort = 'created_at_desc',
  tab,
}: ContentSearchToolbarProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const [search, setSearch] = useState(initialSearch);
  const [status, setStatus] = useState(initialStatus);
  const [type, setType] = useState(initialType);
  const [sort, setSort] = useState(initialSort);

  function applyFilters(newOverrides: Partial<{
    search: string;
    status: string;
    type: string;
    sort: string;
  }> = {}) {
    startTransition(() => {
      const params = new URLSearchParams(searchParams.toString());
      params.set('tab', tab);

      const q = newOverrides.search !== undefined ? newOverrides.search : search;
      const s = newOverrides.status !== undefined ? newOverrides.status : status;
      const t = newOverrides.type !== undefined ? newOverrides.type : type;
      const o = newOverrides.sort !== undefined ? newOverrides.sort : sort;

      if (q && q.trim()) {
        params.set('q', q.trim());
      } else {
        params.delete('q');
      }

      if (s && s !== 'all') {
        params.set('status', s);
      } else {
        params.delete('status');
      }

      if (t && t !== 'all') {
        params.set('type', t);
      } else {
        params.delete('type');
      }

      if (o && o !== 'created_at_desc') {
        params.set('sort', o);
      } else {
        params.delete('sort');
      }

      params.delete('page'); // Reset to page 1 on filter change
      router.push(`/content?${params.toString()}`);
    });
  }

  function handleReset() {
    setSearch('');
    setStatus('all');
    setType('all');
    setSort('created_at_desc');
    startTransition(() => {
      router.push(`/content?tab=${tab}`);
    });
  }

  return (
    <div className="bg-[#141C25] border border-[#25313D] rounded-xl p-3.5 space-y-3">
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        {/* Search input */}
        <div className="relative flex-1">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            placeholder={
              tab === 'posts'
                ? 'Search post text, caption, or author username...'
                : tab === 'queue'
                ? 'Search reports by reporter, author, or reason...'
                : tab === 'comments'
                ? 'Search comments or author...'
                : 'Search...'
            }
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                applyFilters({ search });
              }
            }}
            className="w-full bg-[#090D12] border border-[#25313D] rounded-lg pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#D7A75C] transition-colors"
          />
        </div>

        {/* Filter controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Status selector */}
          {tab !== 'media' && tab !== 'announcements' && (
            <select
              value={status}
              aria-label="Filter by status"
              onChange={(e) => {
                const newStatus = e.target.value;
                setStatus(newStatus);
                applyFilters({ status: newStatus });
              }}
              className="bg-[#090D12] border border-[#25313D] rounded-lg px-2.5 py-2 text-xs text-slate-300 focus:outline-none focus:border-[#D7A75C]"
            >
              <option value="all">All Statuses</option>
              {tab === 'queue' ? (
                <>
                  <option value="pending">Pending</option>
                  <option value="investigating">Investigating</option>
                  <option value="resolved">Resolved</option>
                  <option value="dismissed">Dismissed</option>
                  <option value="escalated">Escalated</option>
                </>
              ) : tab === 'stories' ? (
                <>
                  <option value="active">Active</option>
                  <option value="expired">Expired</option>
                  <option value="hidden">Hidden</option>
                  <option value="removed">Removed</option>
                </>
              ) : (
                <>
                  <option value="approved">Approved</option>
                  <option value="flagged">Flagged</option>
                  <option value="hidden">Hidden</option>
                  <option value="removed">Removed</option>
                </>
              )}
            </select>
          )}

          {/* Type selector (for posts or queue) */}
          {tab === 'posts' && (
            <select
              value={type}
              aria-label="Filter by content format"
              onChange={(e) => {
                const newType = e.target.value;
                setType(newType);
                applyFilters({ type: newType });
              }}
              className="bg-[#090D12] border border-[#25313D] rounded-lg px-2.5 py-2 text-xs text-slate-300 focus:outline-none focus:border-[#D7A75C]"
            >
              <option value="all">All Formats</option>
              <option value="media">With Media / Photo</option>
              <option value="text">Text Only</option>
              <option value="featured">Featured / Pinned</option>
            </select>
          )}

          {tab === 'queue' && (
            <select
              value={type}
              aria-label="Filter by content type"
              onChange={(e) => {
                const newType = e.target.value;
                setType(newType);
                applyFilters({ type: newType });
              }}
              className="bg-[#090D12] border border-[#25313D] rounded-lg px-2.5 py-2 text-xs text-slate-300 focus:outline-none focus:border-[#D7A75C]"
            >
              <option value="all">All Content Types</option>
              <option value="post">Posts</option>
              <option value="comment">Comments</option>
              <option value="story">Stories</option>
              <option value="media">Storage Media</option>
            </select>
          )}

          {/* Sort selector */}
          {tab === 'posts' && (
            <select
              value={sort}
              aria-label="Sort by order"
              onChange={(e) => {
                const newSort = e.target.value;
                setSort(newSort);
                applyFilters({ sort: newSort });
              }}
              className="bg-[#090D12] border border-[#25313D] rounded-lg px-2.5 py-2 text-xs text-slate-300 focus:outline-none focus:border-[#D7A75C]"
            >
              <option value="created_at_desc">Newest First</option>
              <option value="created_at_asc">Oldest First</option>
              <option value="likes_desc">Most Liked</option>
              <option value="reports_desc">Most Reported</option>
            </select>
          )}

          {/* Action buttons */}
          <button
            onClick={() => applyFilters({ search })}
            disabled={isPending}
            className="px-3 py-2 bg-[#D7A75C] text-[#090D12] rounded-lg text-xs font-semibold hover:bg-[#e0b571] transition-colors disabled:opacity-50"
          >
            {isPending ? 'Filtering...' : 'Apply'}
          </button>

          <button
            onClick={handleReset}
            disabled={isPending}
            title="Reset filters"
            className="p-2 bg-[#090D12] border border-[#25313D] text-slate-400 hover:text-white rounded-lg transition-colors"
          >
            <RotateCcw size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}

