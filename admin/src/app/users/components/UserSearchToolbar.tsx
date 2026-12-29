'use client';

import React, { useState, useTransition } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Search, Filter, ArrowUpDown, X } from 'lucide-react';

interface UserSearchToolbarProps {
  initialSearch?: string;
  initialStatus?: string;
  initialSort?: string;
}

export function UserSearchToolbar({
  initialSearch = '',
  initialStatus = 'all',
  initialSort = 'created_at_desc',
}: UserSearchToolbarProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const [search, setSearch] = useState(initialSearch);

  function updateQuery(updates: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    params.set('page', '1'); // Reset to page 1 on search/filter changes

    Object.entries(updates).forEach(([key, val]) => {
      if (!val || val === 'all' || (key === 'sort' && val === 'created_at_desc')) {
        params.delete(key);
      } else {
        params.set(key, val);
      }
    });

    startTransition(() => {
      router.push(`/users?${params.toString()}`);
    });
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    updateQuery({ q: search.trim() || null });
  }

  function handleClearSearch() {
    setSearch('');
    updateQuery({ q: null });
  }

  const currentStatus = searchParams.get('status') || initialStatus;
  const currentSort = searchParams.get('sort') || initialSort;

  const statuses = [
    { key: 'all', label: 'All Accounts' },
    { key: 'active', label: 'Active' },
    { key: 'restricted', label: 'Restricted' },
    { key: 'suspended', label: 'Suspended' },
  ];

  const sortOptions = [
    { value: 'created_at_desc', label: 'Newest Registered' },
    { value: 'created_at_asc', label: 'Oldest Registered' },
    { value: 'last_active_desc', label: 'Recently Active' },
    { value: 'username_asc', label: 'Username (A-Z)' },
    { value: 'username_desc', label: 'Username (Z-A)' },
  ];

  return (
    <div className="flex flex-col gap-4 bg-[#141C25] border border-[#25313D] rounded-xl p-4 shadow-sm">
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        {/* Search input */}
        <form onSubmit={handleSearchSubmit} className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by display name, @username, or email address..."
            className="w-full bg-[#090D12] border border-[#25313D] focus:border-[#D7A75C] focus:ring-1 focus:ring-[#D7A75C] rounded-lg pl-10 pr-10 py-2.5 text-sm text-white placeholder-slate-500 transition-colors"
          />
          {search && (
            <button
              type="button"
              onClick={handleClearSearch}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </form>

        {/* Sort selector */}
        <div className="flex items-center gap-2">
          <div className="relative flex items-center">
            <ArrowUpDown className="absolute left-3 w-4 h-4 text-slate-400 pointer-events-none" />
            <select
              value={currentSort}
              onChange={(e) => updateQuery({ sort: e.target.value })}
              className="bg-[#090D12] border border-[#25313D] focus:border-[#D7A75C] text-sm text-slate-300 rounded-lg pl-9 pr-8 py-2.5 appearance-none cursor-pointer"
            >
              {sortOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Status filter tabs */}
      <div className="flex items-center gap-2 pt-2 border-t border-[#25313D]/60 overflow-x-auto">
        <div className="flex items-center text-xs text-slate-400 mr-2 font-medium">
          <Filter className="w-3.5 h-3.5 mr-1" />
          Status:
        </div>
        {statuses.map((st) => {
          const isActive = currentStatus === st.key;
          return (
            <button
              key={st.key}
              type="button"
              onClick={() => updateQuery({ status: st.key })}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                isActive
                  ? 'bg-[#D7A75C]/15 text-[#D7A75C] border border-[#D7A75C]/30'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-[#25313D]/40 border border-transparent'
              }`}
            >
              {st.label}
            </button>
          );
        })}

        {isPending && (
          <span className="ml-auto text-xs text-slate-500 animate-pulse">
            Updating results...
          </span>
        )}
      </div>
    </div>
  );
}

