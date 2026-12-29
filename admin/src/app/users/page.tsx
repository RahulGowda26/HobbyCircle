import React from 'react';
import Link from 'next/link';
import { requireAdminPermission } from '../../lib/auth/guards';
import { createClient } from '../../lib/supabase/server';
import { UserSearchToolbar } from './components/UserSearchToolbar';
import {
  Users,
  Shield,
  Activity,
  Layers,
  ChevronRight,
  ChevronLeft,
  AlertTriangle,
  CheckCircle,
  Clock,
  Sparkles,
} from 'lucide-react';

interface UsersPageProps {
  searchParams: Promise<{
    q?: string;
    status?: string;
    sort?: string;
    page?: string;
  }>;
}

export default async function UsersPage({ searchParams }: UsersPageProps) {
  await requireAdminPermission('users.read');

  const resolvedParams = await searchParams;
  const search = resolvedParams.q || '';
  const status = resolvedParams.status || 'all';
  const sort = resolvedParams.sort || 'created_at_desc';
  const page = Math.max(1, parseInt(resolvedParams.page || '1', 10));
  const limit = 20;
  const offset = (page - 1) * limit;

  const supabase = await createClient();
  const { data: rawData, error } = await supabase.rpc('foray_admin_list_users', {
    p_search: search || null,
    p_status: status,
    p_sort: sort,
    p_limit: limit,
    p_offset: offset,
  });

  const response = rawData as {
    total_count: number;
    limit: number;
    offset: number;
    users: Array<{
      id: string;
      email: string;
      username: string;
      first_name: string;
      avatar_url: string | null;
      account_status: string;
      is_suspended: boolean;
      suspended_until: string | null;
      suspension_reason: string | null;
      is_verified: boolean;
      onboarding_completed: boolean;
      created_at: string;
      last_sign_in_at: string | null;
      hobbies_count: number;
      activities_count: number;
      communities_count: number;
      reports_count: number;
    }>;
  } | null;

  const users = response?.users || [];
  const totalCount = response?.total_count || 0;
  const totalPages = Math.ceil(totalCount / limit) || 1;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-white tracking-tight">
              User Directory
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#D7A75C]/10 text-[#D7A75C] border border-[#D7A75C]/20">
              {totalCount} Total
            </span>
          </div>
          <p className="text-sm text-slate-400 mt-1">
            Authoritative directory of registered FORAY users, identity profiles, and moderation controls.
          </p>
        </div>
      </div>

      {/* Search and Filters Toolbar */}
      <UserSearchToolbar
        initialSearch={search}
        initialStatus={status}
        initialSort={sort}
      />

      {/* Error notification if RPC failed */}
      {error && (
        <div className="p-4 bg-red-950/40 border border-red-800/60 rounded-xl text-sm text-red-300 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 flex-shrink-0 text-red-400" />
          <span>Unable to retrieve user directory. Please try again.</span>
        </div>
      )}

      {/* Users Table */}
      <div className="bg-[#141C25] border border-[#25313D] rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#25313D] bg-[#090D12]/60 text-slate-400 uppercase tracking-wider text-[11px]">
                <th className="py-3.5 px-4 font-semibold">User / Profile</th>
                <th className="py-3.5 px-4 font-semibold">Email & Account</th>
                <th className="py-3.5 px-4 font-semibold">Status</th>
                <th className="py-3.5 px-4 font-semibold">Engagement</th>
                <th className="py-3.5 px-4 font-semibold">Activity</th>
                <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#25313D]/60">
              {users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <Users className="w-8 h-8 mx-auto mb-2 text-slate-600" />
                    <p className="text-sm font-medium text-slate-300">No users found</p>
                    <p className="text-xs text-slate-500 mt-1">
                      Try adjusting your search query or status filter.
                    </p>
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const statusColors = {
                    active: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
                    suspended: 'bg-red-500/10 text-red-400 border-red-500/30',
                    restricted: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
                  }[u.account_status] || 'bg-slate-500/10 text-slate-400 border-slate-500/30';

                  return (
                    <tr
                      key={u.id}
                      className="hover:bg-[#1A2430]/60 transition-colors group"
                    >
                      {/* User Info */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-[#25313D] overflow-hidden flex items-center justify-center flex-shrink-0 text-[#D7A75C] font-semibold border border-[#25313D]">
                            {u.avatar_url ? (
                              <img
                                src={u.avatar_url}
                                alt={u.username || 'User'}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              (u.first_name?.[0] || u.username?.[0] || 'U').toUpperCase()
                            )}
                          </div>
                          <div className="flex flex-col">
                            <div className="flex items-center gap-1.5 font-medium text-white group-hover:text-[#D7A75C] transition-colors">
                              <span>{u.first_name || 'Anonymous User'}</span>
                              {u.is_verified && (
                                <CheckCircle className="w-3.5 h-3.5 text-[#D7A75C]" />
                              )}
                            </div>
                            <span className="text-[11px] text-slate-400">
                              @{u.username || 'no-username'}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Email & ID */}
                      <td className="py-3.5 px-4">
                        <div className="flex flex-col">
                          <span className="text-slate-200">{u.email}</span>
                          <span className="text-[10px] text-slate-500 font-mono">
                            {u.id.slice(0, 8)}...{u.id.slice(-4)}
                          </span>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${statusColors} uppercase tracking-wider`}
                        >
                          {u.account_status}
                        </span>
                        {u.is_suspended && u.suspended_until && (
                          <span className="block text-[10px] text-red-400/80 mt-0.5">
                            Until {new Date(u.suspended_until).toLocaleDateString()}
                          </span>
                        )}
                      </td>

                      {/* Engagement Counts */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <span
                            title="Hobbies"
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#090D12] text-slate-300 text-[10px] border border-[#25313D]"
                          >
                            <Sparkles className="w-2.5 h-2.5 text-[#D7A75C]" />
                            {u.hobbies_count}
                          </span>
                          <span
                            title="Activities"
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#090D12] text-slate-300 text-[10px] border border-[#25313D]"
                          >
                            <Activity className="w-2.5 h-2.5 text-blue-400" />
                            {u.activities_count}
                          </span>
                          <span
                            title="Communities"
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#090D12] text-slate-300 text-[10px] border border-[#25313D]"
                          >
                            <Layers className="w-2.5 h-2.5 text-purple-400" />
                            {u.communities_count}
                          </span>
                          {u.reports_count > 0 && (
                            <span
                              title="Reports"
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-950/60 text-red-300 text-[10px] border border-red-800/60 font-semibold"
                            >
                              <AlertTriangle className="w-2.5 h-2.5 text-red-400" />
                              {u.reports_count}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Activity Timestamps */}
                      <td className="py-3.5 px-4 text-slate-400">
                        <div className="flex flex-col text-[11px]">
                          <span>
                            Reg:{' '}
                            <span className="text-slate-300">
                              {new Date(u.created_at).toLocaleDateString()}
                            </span>
                          </span>
                          <span className="text-[10px] text-slate-500">
                            {u.last_sign_in_at
                              ? `Active: ${new Date(u.last_sign_in_at).toLocaleDateString()}`
                              : 'No sign in'}
                          </span>
                        </div>
                      </td>

                      {/* Action */}
                      <td className="py-3.5 px-4 text-right">
                        <Link
                          href={`/users/${u.id}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#090D12] hover:bg-[#D7A75C] text-slate-300 hover:text-slate-950 font-medium border border-[#25313D] hover:border-[#D7A75C] transition-colors"
                        >
                          <span>User 360</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination controls */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-[#25313D] bg-[#090D12]/40 text-xs">
            <span className="text-slate-400">
              Showing <span className="text-white font-medium">{offset + 1}</span> to{' '}
              <span className="text-white font-medium">
                {Math.min(offset + limit, totalCount)}
              </span>{' '}
              of <span className="text-white font-medium">{totalCount}</span> results
            </span>

            <div className="flex items-center gap-2">
              <Link
                href={`/users?q=${encodeURIComponent(search)}&status=${status}&sort=${sort}&page=${Math.max(
                  1,
                  page - 1
                )}`}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                  page <= 1
                    ? 'pointer-events-none opacity-40 border-[#25313D] text-slate-500'
                    : 'border-[#25313D] text-slate-300 hover:bg-[#25313D]'
                }`}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Previous
              </Link>
              <span className="px-2 text-slate-400">
                Page <span className="text-white font-semibold">{page}</span> of{' '}
                <span className="text-white font-semibold">{totalPages}</span>
              </span>
              <Link
                href={`/users?q=${encodeURIComponent(search)}&status=${status}&sort=${sort}&page=${Math.min(
                  totalPages,
                  page + 1
                )}`}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                  page >= totalPages
                    ? 'pointer-events-none opacity-40 border-[#25313D] text-slate-500'
                    : 'border-[#25313D] text-slate-300 hover:bg-[#25313D]'
                }`}
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
