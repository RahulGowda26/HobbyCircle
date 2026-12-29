import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdminContext } from '../../../lib/auth/rbac';
import { createClient } from '../../../lib/supabase/server';
import { UserModerationModals } from '../components/UserModerationModals';
import { LiftRestrictionButton } from '../components/LiftRestrictionButton';
import { ReportResolutionActions } from '../components/ReportResolutionActions';
import { UserNoteInlineForm } from '../components/UserNoteInlineForm';
import {
  ArrowLeft,
  Calendar,
  Mail,
  Shield,
  Activity,
  Users,
  Compass,
  FileText,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Sparkles,
  MapPin,
  MessageSquare,
  Lock,
  Layers,
  HeartHandshake,
  UserCheck,
} from 'lucide-react';

interface UserDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function UserDetailPage({ params }: UserDetailPageProps) {
  await requireAdminContext();

  const { id: userId } = await params;
  const supabase = await createClient();

  const { data: dossier, error } = await supabase.rpc('foray_admin_get_user_360', {
    p_user_id: userId,
  });

  if (error || !dossier || !dossier.user) {
    console.error('[User360] Error loading user dossier:', error?.message);
    notFound();
  }

  const {
    user,
    hobbies = [],
    activities = [],
    communities = [],
    connections = [],
    posts = [],
    reports_against = [],
    reports_filed = [],
    moderation_history = [],
    admin_notes = [],
    restrictions = [],
  } = dossier as {
    user: {
      id: string;
      email: string;
      username: string | null;
      first_name: string | null;
      avatar_url: string | null;
      bio: string | null;
      college: string | null;
      occupation: string | null;
      languages: string | null;
      date_of_birth: string | null;
      discovery_radius_km: number | null;
      preferred_group_size: string | null;
      preferred_environment: string | null;
      open_to_new_people: boolean | null;
      onboarding_completed: boolean;
      onboarding_step: string | null;
      is_verified: boolean;
      is_suspended: boolean;
      suspended_until: string | null;
      suspension_reason: string | null;
      account_status: string;
      created_at: string;
      updated_at: string;
      last_sign_in_at: string | null;
      banned_until: string | null;
    };
    hobbies: Array<{
      id: string;
      name: string;
      category: string;
      skill_level: string;
      created_at: string;
    }>;
    activities: Array<{
      id: string;
      title: string;
      scheduled_at: string | null;
      location_name: string | null;
      status: string;
      role: 'creator' | 'participant';
      created_at: string;
    }>;
    communities: Array<{
      id: string;
      name: string;
      role: string;
      avatar_url: string | null;
      joined_at: string;
    }>;
    connections: Array<{
      id: string;
      friend_id: string;
      friend_name: string | null;
      friend_username: string | null;
      friend_avatar: string | null;
      direction: 'incoming' | 'outgoing';
      status: string;
      created_at: string;
    }>;
    posts: Array<{
      id: string;
      caption: string | null;
      media_url: string | null;
      media_type: string | null;
      created_at: string;
    }>;
    reports_against: Array<{
      id: string;
      reason: string;
      details: string | null;
      status: string;
      reporter_name: string | null;
      reporter_username: string | null;
      resolved_at: string | null;
      resolution_notes: string | null;
      action_taken: string | null;
      created_at: string;
    }>;
    reports_filed: Array<{
      id: string;
      reason: string;
      details: string | null;
      status: string;
      reported_name: string | null;
      reported_username: string | null;
      created_at: string;
    }>;
    moderation_history: Array<{
      id: string;
      action_type: string;
      reason: string;
      duration_days: number | null;
      expires_at: string | null;
      admin_name: string | null;
      created_at: string;
    }>;
    admin_notes: Array<{
      id: string;
      note: string;
      admin_name: string | null;
      created_at: string;
    }>;
    restrictions: Array<{
      id: string;
      restriction_type: string;
      reason: string;
      started_at: string;
      expires_at: string;
      is_active: boolean;
      revoked_at: string | null;
      revocation_reason: string | null;
    }>;
  };

  const statusColors = {
    active: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
    suspended: 'bg-red-500/10 text-red-400 border-red-500/30',
    restricted: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
  }[user.account_status] || 'bg-slate-500/10 text-slate-400 border-slate-500/30';

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Back button */}
      <div>
        <Link
          href="/users"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to User Directory
        </Link>
      </div>

      {/* Hero Header Card */}
      <div className="bg-[#141C25] border border-[#25313D] rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-5">
            {/* Avatar */}
            <div className="w-20 h-20 rounded-2xl bg-[#090D12] border-2 border-[#25313D] overflow-hidden flex items-center justify-center flex-shrink-0 text-2xl font-bold text-[#D7A75C]">
              {user.avatar_url ? (
                <img
                  src={user.avatar_url}
                  alt={user.username || 'User'}
                  className="w-full h-full object-cover"
                />
              ) : (
                (user.first_name?.[0] || user.username?.[0] || 'U').toUpperCase()
              )}
            </div>

            {/* Profile Identifiers */}
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-bold text-white tracking-tight">
                  {user.first_name || 'Anonymous User'}
                </h1>
                {user.is_verified && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-[#D7A75C]/15 text-[#D7A75C] border border-[#D7A75C]/30">
                    <CheckCircle2 className="w-3 h-3" />
                    Verified
                  </span>
                )}
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${statusColors} uppercase tracking-wider`}
                >
                  {user.account_status}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
                <span className="text-[#D7A75C] font-medium">
                  @{user.username || 'no-username'}
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5 text-slate-500" />
                  {user.email}
                </span>
                <span>•</span>
                <span className="font-mono text-[11px] text-slate-500">
                  UUID: {user.id}
                </span>
              </div>

              {user.is_suspended && user.suspension_reason && (
                <div className="mt-2 text-xs bg-red-950/40 border border-red-800/60 text-red-300 px-3 py-1.5 rounded-lg flex items-center gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 text-red-400" />
                  <span>
                    Suspended: {user.suspension_reason}{' '}
                    {user.suspended_until &&
                      `(Until ${new Date(user.suspended_until).toLocaleDateString()})`}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Moderation Actions Trigger */}
          <div className="flex items-center gap-3 border-t lg:border-t-0 pt-4 lg:pt-0 border-[#25313D]">
            <UserModerationModals
              userId={user.id}
              username={user.username || user.first_name || 'user'}
              accountStatus={user.account_status}
              activeRestrictions={restrictions.filter((r) => r.is_active)}
              reports={reports_against}
            />
          </div>
        </div>

        {/* Quick Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 mt-6 pt-6 border-t border-[#25313D]/60 text-xs">
          <div className="bg-[#090D12] p-3 rounded-xl border border-[#25313D]/60">
            <span className="text-slate-500 block">Registered</span>
            <span className="text-white font-semibold mt-0.5 block">
              {new Date(user.created_at).toLocaleDateString()}
            </span>
          </div>

          <div className="bg-[#090D12] p-3 rounded-xl border border-[#25313D]/60">
            <span className="text-slate-500 block">Last Active</span>
            <span className="text-white font-semibold mt-0.5 block">
              {user.last_sign_in_at
                ? new Date(user.last_sign_in_at).toLocaleDateString()
                : 'Never'}
            </span>
          </div>

          <div className="bg-[#090D12] p-3 rounded-xl border border-[#25313D]/60">
            <span className="text-slate-500 block">Hobbies</span>
            <span className="text-[#D7A75C] font-semibold mt-0.5 block">
              {hobbies.length} Selected
            </span>
          </div>

          <div className="bg-[#090D12] p-3 rounded-xl border border-[#25313D]/60">
            <span className="text-slate-500 block">Activities</span>
            <span className="text-blue-400 font-semibold mt-0.5 block">
              {activities.length} Participated
            </span>
          </div>

          <div className="bg-[#090D12] p-3 rounded-xl border border-[#25313D]/60">
            <span className="text-slate-500 block">Communities</span>
            <span className="text-purple-400 font-semibold mt-0.5 block">
              {communities.length} Joined
            </span>
          </div>

          <div className="bg-[#090D12] p-3 rounded-xl border border-[#25313D]/60">
            <span className="text-slate-500 block">Reports Against</span>
            <span
              className={`font-semibold mt-0.5 block ${
                reports_against.length > 0 ? 'text-red-400 font-bold' : 'text-slate-400'
              }`}
            >
              {reports_against.length} Incidents
            </span>
          </div>
        </div>
      </div>

      {/* Main Content Workspace Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Profile Dossier & Attributes */}
        <div className="space-y-6">
          {/* Profile Details Card */}
          <div className="bg-[#141C25] border border-[#25313D] rounded-xl p-5 shadow-sm space-y-4">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2 border-b border-[#25313D] pb-3">
              <UserCheck className="w-4 h-4 text-[#D7A75C]" />
              Profile & Demographics
            </h2>

            <div className="space-y-3 text-xs">
              <div>
                <span className="text-slate-500 block">Bio</span>
                <p className="text-slate-200 mt-1 italic">
                  {user.bio ? `"${user.bio}"` : 'No bio provided.'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <div>
                  <span className="text-slate-500 block">Date of Birth</span>
                  <span className="text-slate-200 font-medium">
                    {user.date_of_birth || 'Not recorded'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Discovery Radius</span>
                  <span className="text-slate-200 font-medium">
                    {user.discovery_radius_km ? `${user.discovery_radius_km} km` : '10 km'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <span className="text-slate-500 block">College / University</span>
                  <span className="text-slate-200 font-medium">
                    {user.college || 'Not recorded'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Occupation</span>
                  <span className="text-slate-200 font-medium">
                    {user.occupation || 'Not recorded'}
                  </span>
                </div>
              </div>

              <div>
                <span className="text-slate-500 block">Languages</span>
                <span className="text-slate-200 font-medium">
                  {user.languages || 'None listed'}
                </span>
              </div>
            </div>
          </div>

          {/* Social Preferences Card */}
          <div className="bg-[#141C25] border border-[#25313D] rounded-xl p-5 shadow-sm space-y-3 text-xs">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2 border-b border-[#25313D] pb-3">
              <Compass className="w-4 h-4 text-purple-400" />
              Onboarding & Preferences
            </h2>

            <div className="space-y-2">
              <div className="flex justify-between py-1 border-b border-[#25313D]/40">
                <span className="text-slate-400">Onboarding State</span>
                <span
                  className={
                    user.onboarding_completed ? 'text-emerald-400 font-semibold' : 'text-amber-400'
                  }
                >
                  {user.onboarding_completed
                    ? 'Completed'
                    : `Incomplete (${user.onboarding_step || 'start'})`}
                </span>
              </div>

              <div className="flex justify-between py-1 border-b border-[#25313D]/40">
                <span className="text-slate-400">Open to Meetups</span>
                <span className="text-slate-200">
                  {user.open_to_new_people ? 'Yes' : 'Private'}
                </span>
              </div>

              <div className="flex justify-between py-1 border-b border-[#25313D]/40">
                <span className="text-slate-400">Preferred Group Size</span>
                <span className="text-slate-200">
                  {user.preferred_group_size || 'Not specified'}
                </span>
              </div>

              <div className="flex justify-between py-1">
                <span className="text-slate-400">Environment</span>
                <span className="text-slate-200">
                  {user.preferred_environment || 'Not specified'}
                </span>
              </div>
            </div>
          </div>

          {/* Internal Administrative Notes */}
          <div className="bg-[#141C25] border border-[#25313D] rounded-xl p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between border-b border-[#25313D] pb-3">
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#D7A75C]" />
                Internal Team Notes
              </h2>
              <span className="text-xs text-slate-500">{admin_notes.length} Notes</span>
            </div>

            {admin_notes.length === 0 ? (
              <p className="text-xs text-slate-500 italic py-2">
                No administrative notes recorded yet. Use the "Add Internal Note" button above to record observations.
              </p>
            ) : (
              <div className="space-y-3 max-h-60 overflow-y-auto">
                {admin_notes.map((note) => (
                  <div
                    key={note.id}
                    className="p-3 bg-[#090D12] border border-[#25313D] rounded-lg text-xs space-y-1"
                  >
                    <p className="text-slate-200 whitespace-pre-wrap">{note.note}</p>
                    <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1">
                      <span>By: {note.admin_name || 'Admin'}</span>
                      <span>{new Date(note.created_at).toLocaleString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <UserNoteInlineForm userId={user.id} />
          </div>
        </div>

        {/* Center/Right Columns: Activities, Social Graph & Moderation */}
        <div className="lg:col-span-2 space-y-6">
          {/* Moderation History & Active Restrictions Card */}
          <div className="bg-[#141C25] border border-[#25313D] rounded-xl p-5 shadow-sm space-y-4">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2 border-b border-[#25313D] pb-3">
              <Shield className="w-4 h-4 text-amber-400" />
              Active Restrictions & Moderation Audit Timeline
            </h2>

            {/* Active Restrictions */}
            {restrictions.filter((r) => r.is_active).length > 0 && (
              <div className="space-y-2">
                <span className="text-xs font-semibold text-amber-400 block">
                  Active Feature Restrictions:
                </span>
                <div className="space-y-2">
                  {restrictions
                    .filter((r) => r.is_active)
                    .map((r) => (
                      <div
                        key={r.id}
                        className="p-3 bg-amber-950/20 border border-amber-800/40 rounded-lg flex items-center justify-between text-xs"
                      >
                        <div>
                          <span className="font-semibold text-amber-300 uppercase tracking-wider block">
                            {r.restriction_type}
                          </span>
                          <span className="text-slate-300">{r.reason}</span>
                          <span className="block text-[11px] text-slate-500 mt-0.5">
                            Expires: {new Date(r.expires_at).toLocaleString()}
                          </span>
                        </div>
                        <LiftRestrictionButton
                          restrictionId={r.id}
                          userId={user.id}
                          restrictionType={r.restriction_type}
                        />
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* Moderation Actions Timeline */}
            <div className="space-y-2 pt-2">
              <span className="text-xs text-slate-400 block font-medium">
                Historical Moderation Events ({moderation_history.length})
              </span>
              {moderation_history.length === 0 ? (
                <p className="text-xs text-slate-500 italic py-2">
                  Clean disciplinary record. No previous administrative warnings, restrictions or suspensions.
                </p>
              ) : (
                <div className="divide-y divide-[#25313D]/60 max-h-56 overflow-y-auto">
                  {moderation_history.map((m) => (
                    <div key={m.id} className="py-2.5 text-xs flex items-start justify-between">
                      <div className="space-y-0.5">
                        <span className="font-semibold uppercase tracking-wider text-[#D7A75C]">
                          {m.action_type}
                        </span>
                        <p className="text-slate-300">{m.reason}</p>
                        <span className="text-[10px] text-slate-500 block">
                          Moderator: {m.admin_name || 'Admin'} •{' '}
                          {new Date(m.created_at).toLocaleString()}
                        </span>
                      </div>
                      {m.duration_days && (
                        <span className="px-2 py-0.5 rounded bg-[#090D12] text-slate-400 text-[10px] border border-[#25313D]">
                          {m.duration_days} days
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* User Reports Card */}
          <div className="bg-[#141C25] border border-[#25313D] rounded-xl p-5 shadow-sm space-y-3">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2 border-b border-[#25313D] pb-3">
              <AlertTriangle className="w-4 h-4 text-red-400" />
              Safety Reports ({reports_against.length} Incidents Against User)
            </h2>

            {reports_against.length === 0 ? (
              <p className="text-xs text-slate-500 italic py-2">
                No user safety reports have been filed against this account.
              </p>
            ) : (
              <div className="space-y-3">
                {reports_against.map((rep) => (
                  <div
                    key={rep.id}
                    className="p-3 bg-[#090D12] border border-[#25313D] rounded-xl text-xs space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-red-400 uppercase tracking-wider">
                        {rep.reason}
                      </span>
                      <div className="flex items-center gap-2">
                        <ReportResolutionActions
                          reportId={rep.id}
                          userId={user.id}
                          currentStatus={rep.status}
                        />
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-slate-800 text-slate-300">
                          {rep.status}
                        </span>
                      </div>
                    </div>
                    {rep.details && <p className="text-slate-300">{rep.details}</p>}
                    <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-[#25313D]/40">
                      <span>
                        Reporter: @{rep.reporter_username || 'anonymous'} (
                        {rep.reporter_name || 'User'})
                      </span>
                      <span>{new Date(rep.created_at).toLocaleString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Hobbies & Interests */}
          <div className="bg-[#141C25] border border-[#25313D] rounded-xl p-5 shadow-sm space-y-3">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2 border-b border-[#25313D] pb-3">
              <Sparkles className="w-4 h-4 text-[#D7A75C]" />
              Selected Hobbies & Skill Levels ({hobbies.length})
            </h2>

            {hobbies.length === 0 ? (
              <p className="text-xs text-slate-500 italic py-2">
                No hobbies selected by user.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {hobbies.map((h) => (
                  <div
                    key={h.id}
                    className="p-2.5 bg-[#090D12] border border-[#25313D] rounded-lg text-xs space-y-1"
                  >
                    <div className="font-medium text-white">{h.name || 'Hobby'}</div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>{h.category}</span>
                      <span className="text-[#D7A75C] capitalize font-medium">
                        {h.skill_level}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Activities Created & Joined */}
          <div className="bg-[#141C25] border border-[#25313D] rounded-xl p-5 shadow-sm space-y-3">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2 border-b border-[#25313D] pb-3">
              <Activity className="w-4 h-4 text-blue-400" />
              Activity Participation & Hosting ({activities.length})
            </h2>

            {activities.length === 0 ? (
              <p className="text-xs text-slate-500 italic py-2">
                User has not created or joined any activities yet.
              </p>
            ) : (
              <div className="divide-y divide-[#25313D]/60 max-h-60 overflow-y-auto">
                {activities.map((a) => (
                  <div
                    key={a.id}
                    className="py-2.5 text-xs flex items-center justify-between"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-white">{a.title}</span>
                        <span
                          className={`text-[10px] font-semibold px-1.5 py-0.2 rounded uppercase ${
                            a.role === 'creator'
                              ? 'bg-[#D7A75C]/15 text-[#D7A75C]'
                              : 'bg-blue-500/15 text-blue-400'
                          }`}
                        >
                          {a.role}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-400">
                        {a.location_name && (
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-slate-500" />
                            {a.location_name}
                          </span>
                        )}
                        <span>•</span>
                        <span>
                          {a.scheduled_at
                            ? new Date(a.scheduled_at).toLocaleDateString()
                            : 'Unscheduled'}
                        </span>
                      </div>
                    </div>

                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-slate-800 text-slate-300">
                      {a.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Communities & Connections Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Communities */}
            <div className="bg-[#141C25] border border-[#25313D] rounded-xl p-4 shadow-sm space-y-3">
              <h3 className="text-xs font-semibold text-white flex items-center gap-2 border-b border-[#25313D] pb-2">
                <Layers className="w-3.5 h-3.5 text-purple-400" />
                Communities ({communities.length})
              </h3>
              {communities.length === 0 ? (
                <p className="text-xs text-slate-500 italic py-1">No community memberships.</p>
              ) : (
                <div className="space-y-2">
                  {communities.map((c) => (
                    <div
                      key={c.id}
                      className="p-2 bg-[#090D12] border border-[#25313D] rounded-lg text-xs flex items-center justify-between"
                    >
                      <span className="font-medium text-white">{c.name}</span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-purple-500/10 text-purple-300 uppercase">
                        {c.role}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Connections */}
            <div className="bg-[#141C25] border border-[#25313D] rounded-xl p-4 shadow-sm space-y-3">
              <h3 className="text-xs font-semibold text-white flex items-center gap-2 border-b border-[#25313D] pb-2">
                <HeartHandshake className="w-3.5 h-3.5 text-pink-400" />
                Friend Graph ({connections.length})
              </h3>
              {connections.length === 0 ? (
                <p className="text-xs text-slate-500 italic py-1">No connections recorded.</p>
              ) : (
                <div className="space-y-2">
                  {connections.map((conn) => (
                    <div
                      key={conn.id}
                      className="p-2 bg-[#090D12] border border-[#25313D] rounded-lg text-xs flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-white">
                          {conn.friend_name || `@${conn.friend_username}`}
                        </span>
                        <span className="text-[10px] text-slate-500">({conn.direction})</span>
                      </div>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300 uppercase">
                        {conn.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

